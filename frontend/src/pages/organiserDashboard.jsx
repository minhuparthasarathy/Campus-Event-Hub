import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import EventCard from '../components/EventCard';
import EventDetailsModal from '../components/EventDetailsModal';
import NotificationBanner from '../components/NotificationBanner';
import { calculateEventRevenue } from '../utils/eventRevenue';

function OrganiserDashboard({ notifications, addNotification, dismissNotification }){
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const stateData = location.state || {};
    const activeTab = searchParams.get('tab') === 'events' ? 'events' : 'dashboard';

    const [userId, setUserId] = useState(stateData.userId || "");
    const [events, setEvents] = useState([]);
    const [allEvents, setAllEvents] = useState([]);
    const [stats, setStats] = useState({ totalEvents: 0, totalParticipants: 0, totalRevenue: 0 });
    const [loading, setLoading] = useState(true);
    const [activeEvent, setActiveEvent] = useState(null);
    const notificationsInitialized = useRef(false);
    
    // Participant view state
    const [activeEventParticipants, setActiveEventParticipants] = useState(null);
    const [activeEventTitle, setActiveEventTitle] = useState("");
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const availableEvents = allEvents.filter((event) => (
        String(event.status || 'published').toLowerCase() === 'published'
        && event.date >= today
    ));

    const fetchEventsAndStats = useCallback(async (organiserId) => {
        try {
            const { data: eventData, error: eventError } = await supabase
                .from('events')
                .select('*')
                .order('created_at', { ascending: false });

            if (eventError) throw eventError;

            if (eventData) {
                setAllEvents(eventData);
                const organiserEvents = eventData.filter((event) => event.organiser_id === organiserId);
                setEvents(organiserEvents);

                const totalParticipants = organiserEvents.reduce((sum, event) => {
                    return sum + (parseInt(event.current_registrations, 10) || 0);
                }, 0);

                const totalRevenue = organiserEvents.reduce((sum, event) => {
                    return sum + (calculateEventRevenue(event) || 0);
                }, 0);

                setStats({
                    totalEvents: organiserEvents.length,
                    totalParticipants,
                    totalRevenue
                });
            }
        } catch (err) {
            console.error("Error loading dashboard statistics:", err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const fetchOrganiserData = async () => {
            let activeId = userId;
            let activeEmail = "";
            let activeName = "";

            if (!activeId) {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    // Check if email is verified
                    if (!user.email_confirmed_at) {
                        alert("Please verify your email before accessing your dashboard. Check your inbox for the verification link.");
                        navigate('/login');
                        return;
                    }

                    activeId = user.id;
                    setUserId(user.id);
                    activeEmail = user.email || "";
                    activeName = user.user_metadata?.name || "";
                } else {
                    alert("Please log in to access the dashboard");
                    navigate('/login');
                    return;
                }
            } else {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    // Check if email is verified when accessing via state
                    if (!user.email_confirmed_at) {
                        alert("Please verify your email before accessing your dashboard. Check your inbox for the verification link.");
                        navigate('/login');
                        return;
                    }

                    activeEmail = user.email || "";
                    activeName = user.user_metadata?.name || "";
                }
            }

            // Check if organiser profile is completed
            const { data: organiserProfile } = await supabase
                .from('organiser_profiles')
                .select('profile_id')
                .eq('profile_id', activeId)
                .maybeSingle();

            if (!organiserProfile) {
                alert("Please complete your organiser profile registration to access the dashboard.");
                navigate('/organiserform', {
                    state: {
                        userId: activeId,
                        email: activeEmail,
                        name: activeName
                    }
                });
                return;
            }

            fetchEventsAndStats(activeId);
        };
        fetchOrganiserData();
    }, [userId, navigate, fetchEventsAndStats]);

    useEffect(() => {
        if (loading || notificationsInitialized.current) return;
        notificationsInitialized.current = true;

        addNotification({
            key: `organiser-dashboard-welcome-${userId}`,
            type: 'success',
            title: 'Welcome to your dashboard',
            message: 'Manage your campus events and keep track of attendee activity here.'
        });

        events.forEach((event) => {
            if (event.venue) {
                addNotification({
                    key: `organiser-venue-${userId}-${event.id}`,
                    type: 'success',
                    title: 'Venue confirmed',
                    message: `${event.title} is scheduled at ${event.venue}.`
                });
            }

            const capacity = Number(event.max_participants) || 0;
            const participants = Number(event.current_registrations) || 0;
            const seatsAvailable = Math.max(0, capacity - participants);
            if (capacity > 0 && seatsAvailable <= Math.max(1, Math.ceil(capacity * 0.1))) {
                addNotification({
                    key: `organiser-capacity-${userId}-${event.id}`,
                    type: 'warning',
                    title: 'Low seat capacity',
                    message: `${event.title} has ${seatsAvailable} seats remaining.`
                });
            }

            if (event.registration_deadline) {
                const timeRemaining = new Date(event.registration_deadline).getTime() - Date.now();
                if (timeRemaining > 0 && timeRemaining <= 3 * 24 * 60 * 60 * 1000) {
                    addNotification({
                        key: `organiser-deadline-${userId}-${event.id}`,
                        type: 'warning',
                        title: 'Registration deadline approaching',
                        message: `Registration for ${event.title} closes within three days.`
                    });
                }
            }
        });
    }, [loading, events, userId, addNotification]);

    const handleViewParticipants = async (event) => {
        try {
            // Fetch participant profile details
            const { data, error } = await supabase
                .from('registrations')
                .select(`
                    payment_status,
                    payment_id,
                    profiles (
                        name,
                        email,
                        phone,
                        student_profiles (
                            department,
                            year,
                            register_number
                        )
                    )
                `)
                .eq('event_id', event.id);

            if (error) throw error;

            if (data) {
                const formatted = data.map(r => ({
                    name: r.profiles?.name || "N/A",
                    email: r.profiles?.email || "N/A",
                    phone: r.profiles?.phone || "N/A",
                    department: r.profiles?.student_profiles?.department || "N/A",
                    year: r.profiles?.student_profiles?.year || "N/A",
                    register_number: r.profiles?.student_profiles?.register_number || "N/A",
                    payment_status: r.payment_status || "completed", // free events default to completed
                    payment_id: r.payment_id || "N/A"
                }));
                setActiveEventParticipants(formatted);
                setActiveEventTitle(event.title);
            }
        } catch (err) {
            alert("Failed to fetch participant details: " + err.message);
        }
    };

    const downloadCSV = () => {
        if (!activeEventParticipants || activeEventParticipants.length === 0) {
            alert("No participants to download.");
            return;
        }

        const headers = ["Name", "Email", "Phone", "Department", "Year", "Register Number", "Payment Status", "Payment ID"];
        const rows = activeEventParticipants.map(p => [
            `"${p.name}"`,
            `"${p.email}"`,
            `"${p.phone}"`,
            `"${p.department}"`,
            `"${p.year}"`,
            `"${p.register_number}"`,
            `"${p.payment_status}"`,
            `"${p.payment_id}"`
        ]);

        const csvContent = "data:text/csv;charset=utf-8," 
            + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `${activeEventTitle.replace(/\s+/g, '_')}_participants.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return(
        <>
        <NotificationBanner notifications={notifications} onDismiss={dismissNotification} />
        <h2 className="dashboard-welcome">Welcome back</h2>
        {activeTab === 'dashboard' ? (
            <>
                <section className="organiser-stats" aria-label="Event summary">
                    <article className="organiser-stat organiser-stat--events">
                        <span>Total events</span>
                        <strong>{stats.totalEvents}</strong>
                    </article>
                    <article className="organiser-stat organiser-stat--participants">
                        <span>Total participants</span>
                        <strong>{stats.totalParticipants}</strong>
                    </article>
                    <article className="organiser-stat organiser-stat--revenue">
                        <span>Total revenue</span>
                        <strong>Rs. {stats.totalRevenue.toLocaleString('en-IN')}</strong>
                    </article>
                </section>
                <h2 className="dashboard-section-title">Your events</h2>
                {loading ? (
                    <p>Loading events...</p>
                ) : events.length === 0 ? (
                    <p>You have not created any events yet.</p>
                ) : (
                    <div className="event-grid">
                        {events.map((event) => (
                            <EventCard
                                key={event.id}
                                event={event}
                                organizerView
                                onView={() => setActiveEvent(event)}
                            />
                        ))}
                    </div>
                )}
            </>
        ) : (
            <>
        <div className="dashboard-section-heading">
            <h2>Campus events</h2>
            <button className="button button-primary" onClick={() => navigate("/createEvent")}>Create an Event</button>
        </div>
        {loading ? (
            <p>Loading events...</p>
        ) : availableEvents.length === 0 ? (
            <p>No campus events are available yet.</p>
        ) : (
            <div className="event-grid">
                {availableEvents.map((event) => (
                    <EventCard
                        key={event.id}
                        event={event}
                        organizerView={event.organiser_id === userId}
                        onView={() => setActiveEvent(event)}
                    />
                ))}
            </div>
        )}

        {activeEventParticipants && (
            <div style={{border: "2px solid #6c63ff", padding: "20px", borderRadius: "8px", margin: "20px 0", backgroundColor: "#f5f6ff"}}>
                <h3>Participants for: {activeEventTitle}</h3>
                <button onClick={downloadCSV} style={{marginRight: "10px"}}>Download CSV List</button>
                <button onClick={() => setActiveEventParticipants(null)}>Close Participant List</button>
                <br/><br/>
                {activeEventParticipants.length === 0 ? (
                    <p>No student has registered for this event yet.</p>
                ) : (
                    <table border="1" cellPadding="5" style={{width: "100%", borderCollapse: "collapse", textAlign: "left"}}>
                        <thead>
                            <tr style={{backgroundColor: "#eee"}}>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Phone</th>
                                <th>Department</th>
                                <th>Year</th>
                                <th>Reg No</th>
                                <th>Payment</th>
                                <th>Payment ID</th>
                            </tr>
                        </thead>
                        <tbody>
                            {activeEventParticipants.map((p, idx) => (
                                <tr key={idx}>
                                    <td>{p.name}</td>
                                    <td>{p.email}</td>
                                    <td>{p.phone}</td>
                                    <td>{p.department}</td>
                                    <td>{p.year}</td>
                                    <td>{p.register_number}</td>
                                    <td>{p.payment_status}</td>
                                    <td>{p.payment_id}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        )}

            </>
        )}
        <EventDetailsModal
            event={activeEvent}
            onClose={() => setActiveEvent(null)}
            onEdit={activeEvent?.organiser_id === userId
                ? (event) => navigate(`/editEvent?id=${encodeURIComponent(event.id)}`)
                : undefined}
            onViewParticipants={activeEvent?.organiser_id === userId
                ? (event) => {
                    setActiveEvent(null);
                    handleViewParticipants(event);
                }
                : undefined}
        />
        </>
    )
}

export default OrganiserDashboard;