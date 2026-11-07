import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../supabaseClient';

const calculateEventRevenue = (event) => {
    const registrationFee = Number(event.price) || 0;
    if (String(event.type).toLowerCase() === 'free' || registrationFee <= 0) return null;

    const participantsCount = parseInt(event.current_registrations, 10) || 0;
    return participantsCount * registrationFee;
};

function OrganiserDashboard(){
    const navigate = useNavigate();
    const location = useLocation();
    const stateData = location.state || {};

    const [userId, setUserId] = useState(stateData.userId || "");
    const [events, setEvents] = useState([]);
    const [stats, setStats] = useState({ totalEvents: 0, totalParticipants: 0, totalRevenue: 0 });
    const [loading, setLoading] = useState(true);
    const notesStorageKey = `organiser-notes-${userId}`;
    
    // Participant view state
    const [activeEventParticipants, setActiveEventParticipants] = useState(null);
    const [activeEventTitle, setActiveEventTitle] = useState("");

    const fetchEventsAndStats = useCallback(async (organiserId) => {
        try {
            const { data: eventData, error: eventError } = await supabase
                .from('events')
                .select('*')
                .eq('organiser_id', organiserId)
                .order('created_at', { ascending: false });

            if (eventError) throw eventError;

            if (eventData) {
                setEvents(eventData);

                const totalParticipants = eventData.reduce((sum, event) => {
                    return sum + (parseInt(event.current_registrations, 10) || 0);
                }, 0);

                const totalRevenue = eventData.reduce((sum, event) => {
                    return sum + (calculateEventRevenue(event) || 0);
                }, 0);

                setStats({
                    totalEvents: eventData.length,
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
        <h3>Welcome to Organiser Dashboard</h3>
        <button onClick={()=>navigate("/createEvent")} style={{padding: "10px 15px", margin: "10px 0", cursor: "pointer"}}>Create an Event</button>
        
        <div className="info" style={{border: "1px solid #ccc", padding: "15px", borderRadius: "5px", margin: "15px 0", backgroundColor: "#fcfcfc"}}>
            <p><strong>Event Summary Stats:</strong></p>
            <p>Total Events : {stats.totalEvents}</p>
            <p>Total Participants : {stats.totalParticipants}</p>
            <p>Total Revenue : Rs. {stats.totalRevenue}</p>
        </div>

        <section className="organiser-notes">
            <label htmlFor="organiser-notes">Organizer Notes</label>
            <textarea
                id="organiser-notes"
                key={userId}
                rows="4"
                defaultValue={userId ? window.localStorage.getItem(notesStorageKey) || '' : ''}
                onChange={(event) => {
                    if (userId) {
                        window.localStorage.setItem(notesStorageKey, event.target.value);
                    }
                }}
                placeholder="Keep private planning notes for yourself..."
            />
            <small>Notes are saved in this browser for your account.</small>
        </section>

        <h1>My Events</h1>
        {loading ? (
            <p>Loading events...</p>
        ) : events.length === 0 ? (
            <p>You have not created any events yet. Click "Create an Event" to start!</p>
        ) : (
            <section className="notification-list" aria-label="Event capacity updates">
                {events.map((event) => {
                    const capacity = parseInt(event.max_participants, 10) || 0;
                    const participants = parseInt(event.current_registrations, 10) || 0;
                    const seatsAvailable = Math.max(0, capacity - participants);
                    const isFull = capacity > 0 && seatsAvailable === 0;
                    const isLow = capacity > 0 && seatsAvailable > 0
                        && seatsAvailable <= Math.max(1, Math.ceil(capacity * 0.1));
                    const tone = isFull ? 'success' : isLow || capacity === 0 ? 'critical' : 'warning';
                    const message = isFull
                        ? 'All seats are filled.'
                        : capacity === 0
                            ? 'Set an event capacity to track remaining seats.'
                            : `${seatsAvailable} of ${capacity} seats remain unfilled.`;

                    return (
                        <div className={`notification-banner notification-banner--${tone}`} role="status" key={`capacity-${event.id}`}>
                            <p><strong>{event.title}</strong></p>
                            <p>{message}</p>
                        </div>
                    );
                })}
            </section>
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

        {events.length > 0 && !loading && (
            <div className="event-grid">
                {events.map(event => {
                    const eventRevenue = calculateEventRevenue(event);
                    return (
                <div key={event.id} className="myevents event-card">
                    <h3>{event.title}</h3>
                    <img 
                        src={event.banner_url || "https://static.vecteezy.com/system/resources/previews/066/726/161/non_2x/generic-image-placeholder-icon-mountains-sun-vector.jpg"} 
                        alt="event banner" 
                        height="200" 
                        width="200"
                        style={{objectFit: "cover"}}
                    />
                    <p>{event.description}</p>
                    <p><strong>Category:</strong> {event.category} | <strong>Mode:</strong> {event.mode}</p>
                    <p><strong>Entry Type:</strong> {event.type === 'paid' ? `Paid (Rs. ${event.price})` : 'Free'}</p>
                    <p>
                        <strong>Revenue:</strong>{' '}
                        {eventRevenue === null
                            ? 'Free Event (No revenue generated)'
                            : `Rs. ${eventRevenue}`}
                    </p>
                    <button onClick={() => handleViewParticipants(event)} style={{marginRight: "10px"}}>View Participants</button>
                    <button onClick={() => navigate(`/eventDetailsfororganiser?id=${event.id}`)}>View Details</button>
                </div>
                    );
                })}
            </div>
        )}
        </>
    )
}

export default OrganiserDashboard;