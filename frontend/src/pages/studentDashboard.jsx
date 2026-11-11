import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { supabase } from '../supabaseClient';
import EventCard from '../components/EventCard';
import EventDetailsModal from '../components/EventDetailsModal';
import NotificationBanner from '../components/NotificationBanner';

function StudentDashboard({ notifications, addNotification, dismissNotification }){
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const stateData = location.state || {};
    const activeTab = searchParams.get('tab') === 'events' ? 'events' : 'dashboard';

    const [userId, setUserId] = useState(stateData.userId || "");
    const [email, setEmail] = useState(stateData.username || "");
    const [name, setName] = useState("");
    const [events, setEvents] = useState([]);
    const [registeredEventIds, setRegisteredEventIds] = useState([]);
    const [registrations, setRegistrations] = useState([]);
    const [search, setSearch] = useState("");
    const [pricingFilter, setPricingFilter] = useState('all');
    const [formatFilter, setFormatFilter] = useState('all');
    const [certificateFilter, setCertificateFilter] = useState('all');
    const [loading, setLoading] = useState(true);
    const [activeEvent, setActiveEvent] = useState(null);
    const notificationsInitialized = useRef(false);

    const fetchEvents = useCallback(async () => {
        const { data, error } = await supabase
            .from('events')
            .select('*')
            .order('date', { ascending: true });
        if (!error && data) {
            setEvents(data);
        }
    }, []);

    const fetchRegistrations = useCallback(async (studentId) => {
        const { data: registrationData, error: registrationError } = await supabase
            .from('registrations')
            .select('*')
            .eq('student_id', studentId);
        if (registrationError) {
            console.error('Failed to load student registrations:', registrationError.message);
            return;
        }

        const activeRegistrations = (registrationData || []).filter(
            (registration) => registration.status !== 'cancelled'
        );
        const eventIds = [...new Set(activeRegistrations.map((registration) => registration.event_id).filter(Boolean))];
        let eventsById = new Map();

        if (eventIds.length > 0) {
            const { data: eventData, error: eventError } = await supabase
                .from('events')
                .select('*')
                .in('id', eventIds);
            if (eventError) {
                console.error('Failed to load events for student registrations:', eventError.message);
                return;
            }
            eventsById = new Map((eventData || []).map((event) => [event.id, event]));
        }

        setRegistrations(activeRegistrations.map((registration) => ({
            ...registration,
            events: eventsById.get(registration.event_id) || null
        })));
        setRegisteredEventIds(eventIds);
    }, []);

    const refreshStudentData = async (studentId) => {
        await Promise.all([fetchEvents(), fetchRegistrations(studentId)]);
    };

    const getEventRegistrationCount = (event) => {
        if (!event) return 0;
        return typeof event.current_registrations === 'number' ? event.current_registrations : 0;
    };

    const isEventFull = (event) => {
        if (!event) return false;
        return getEventRegistrationCount(event) >= event.max_participants;
    };

    const getRegistrationBlockReason = (event) => {
        if (!event) return null;
        if (isDeadlinePassed(event)) return 'DEADLINE';
        if (isEventFull(event)) return 'CAPACITY';
        return null;
    };

    useEffect(() => {
        const fetchUserData = async () => {
            let activeId = userId;
            let activeEmail = email;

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
                    activeEmail = user.email;
                    setUserId(user.id);
                    setEmail(user.email);
                } else {
                    alert("Please log in to view dashboard");
                    navigate('/login');
                    return;
                }
            }

            // Fetch profile name
            const { data: profile } = await supabase
                .from('profiles')
                .select('name')
                .eq('id', activeId)
                .single();
            if (profile) {
                setName(profile.name);
            }

            // Check if student profile is completed
            const { data: studentProfile } = await supabase
                .from('student_profiles')
                .select('profile_id')
                .eq('profile_id', activeId)
                .maybeSingle();

            if (!studentProfile) {
                alert("Please complete your student profile registration to access the dashboard.");
                navigate('/studentform', {
                    state: {
                        userId: activeId,
                        email: activeEmail,
                        name: profile?.name || ""
                    }
                });
                return;
            }

            await Promise.all([fetchEvents(), fetchRegistrations(activeId)]);
            setLoading(false);
        };
        fetchUserData();
    }, [userId, email, navigate, fetchEvents, fetchRegistrations]);

    const logRegistrationAudit = async ({ eventId, action, details = {} }) => {
        if (!userId || !eventId) {
            return;
        }

        try {
            const { error } = await supabase
                .from('registration_audit')
                .insert([
                    {
                        event_id: eventId,
                        student_id: userId,
                        action,
                        details
                    }
                ]);

            if (error) {
                console.error('Failed to write registration audit record:', error.message);
            }
        } catch (err) {
            console.error('Unexpected audit logging failure:', err);
        }
    };

    const isDeadlinePassed = (event) => {
        if (!event?.registration_deadline) return false;
        return new Date() > new Date(event.registration_deadline);
    };

    useEffect(() => {
        if (loading || notificationsInitialized.current) return;
        notificationsInitialized.current = true;

        addNotification({
            key: `student-dashboard-welcome-${userId}`,
            type: 'success',
            title: 'Welcome to your dashboard',
            message: 'Explore campus events and keep track of your registrations here.'
        });
        if (events.some((event) => getEventRegistrationCount(event) >= event.max_participants && Number(event.max_participants) > 0)) {
            addNotification({
                key: `student-capacity-${userId}`,
                type: 'warning',
                title: 'Events at capacity',
                message: 'One or more campus events have reached their seat limit.'
            });
        }
        if (events.some((event) => {
            if (!event.registration_deadline) return false;
            const timeRemaining = new Date(event.registration_deadline).getTime() - Date.now();
            return timeRemaining > 0 && timeRemaining <= 3 * 24 * 60 * 60 * 1000;
        })) {
            addNotification({
                key: `student-deadline-${userId}`,
                type: 'warning',
                title: 'Registration deadlines approaching',
                message: 'Some event registrations close within the next three days.'
            });
        }
        registrations
            .filter((registration) => registration.events?.date && registration.status !== 'cancelled')
            .forEach((registration) => {
                const event = registration.events;
                const startsAt = new Date(`${event.date}T${event.start_time || '00:00:00'}`);
                if (startsAt >= new Date()) {
                    addNotification({
                        key: `student-upcoming-${userId}-${registration.id}`,
                        type: 'success',
                        title: `Coming up: ${event.title}`,
                        message: `${startsAt.toLocaleDateString(undefined, {
                            weekday: 'long',
                            month: 'long',
                            day: 'numeric'
                        })}${event.start_time ? ` at ${event.start_time}` : ''}`
                    });
                }
            });
    }, [loading, events, registrations, userId, addNotification]);

    const logRegistrationBlock = async (event, reason) => {
        const action = reason === 'DEADLINE'
            ? 'REGISTRATION_BLOCKED_DEADLINE'
            : 'REGISTRATION_BLOCKED_CAPACITY';

        await logRegistrationAudit({
            eventId: event.id,
            action,
            details: {
                blocked_reason: reason,
                max_participants: event.max_participants,
                current_registrations: getEventRegistrationCount(event)
            }
        });
    };

    const loadRazorpayScript = () => {
        return new Promise((resolve) => {
            if (window.Razorpay) {
                resolve(true);
                return;
            }
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const handleRegister = async (event) => {
        const reason = getRegistrationBlockReason(event);
        if (reason) {
            await logRegistrationBlock(event, reason);
            if (reason === 'DEADLINE') {
                alert('Registration deadline has passed.');
            } else {
                alert('Event is full.');
            }
            return;
        }

        if (event.type === 'paid') {
            const res = await loadRazorpayScript();
            if (!res) {
                alert("Failed to load Razorpay checkout script. Please try again.");
                return;
            }

            await logRegistrationAudit({
                eventId: event.id,
                action: 'PAYMENT_INITIATED',
                details: {
                    amount: event.price,
                    currency: 'INR',
                    type: event.type
                }
            });

            const options = {
                key: import.meta.env.VITE_RAZORPAY_KEY_ID || "rzp_test_dummykeyid",
                amount: parseFloat(event.price) * 100, // paise
                currency: "INR",
                name: "Campus Event Hub",
                description: `Register for ${event.title}`,
                handler: async function (response) {
                    const { error } = await supabase
                        .from('registrations')
                        .insert([
                            {
                                event_id: event.id,
                                student_id: userId,
                                payment_id: response.razorpay_payment_id,
                                payment_status: 'completed'
                            }
                        ]);
                    if (error) {
                        await logRegistrationAudit({
                            eventId: event.id,
                            action: 'PAYMENT_FAILED',
                            details: {
                                error: error.message,
                                payment_id: response.razorpay_payment_id,
                                amount: event.price
                            }
                        });
                        alert("Failed to save registration: " + error.message);
                    } else {
                        await logRegistrationAudit({
                            eventId: event.id,
                            action: 'PAYMENT_COMPLETED',
                            details: {
                                payment_id: response.razorpay_payment_id,
                                amount: event.price
                            }
                        });
                        alert(`Registered successfully! Payment ID: ${response.razorpay_payment_id}`);
                        addNotification({
                            type: 'success',
                            title: 'Registration confirmed',
                            message: `Your registration for ${event.title} was successful.`
                        });
                        await refreshStudentData(userId);
                    }
                },
                prefill: {
                    name: name,
                    email: email
                },
                theme: {
                    color: "#6c63ff"
                }
            };
            const rzp = new window.Razorpay(options);
            rzp.open();
        } else {
            // Free event registration
            console.log("DEBUG handleRegister: userId state:", userId);
            const { data: { user } } = await supabase.auth.getUser();
            console.log("DEBUG handleRegister: authenticated user ID:", user ? user.id : 'null');
            console.log("DEBUG handleRegister: authenticated user email:", user ? user.email : 'null');

            const { error } = await supabase
                .from('registrations')
                .insert([
                    {
                        event_id: event.id,
                        student_id: userId,
                        payment_status: 'completed'
                    }
                ]);
            if (error) {
                await logRegistrationAudit({
                    eventId: event.id,
                    action: 'REGISTRATION_FAILED',
                    details: {
                        error: error.message,
                        type: event.type
                    }
                });
                alert("Failed to register: " + error.message);
            } else {
                await logRegistrationAudit({
                    eventId: event.id,
                    action: 'REGISTERED',
                    details: {
                        payment_status: 'completed'
                    }
                });
                alert(`Registered successfully for ${event.title}!`);
                addNotification({
                    type: 'success',
                    title: 'Registration confirmed',
                    message: `Your registration for ${event.title} was successful.`
                });
                await refreshStudentData(userId);
            }
        }
    };

    const handleWithdraw = async (eventId) => {
        if (window.confirm("Are you sure you want to withdraw registration from this event?")) {
            const { error } = await supabase
                .from('registrations')
                .delete()
                .eq('event_id', eventId)
                .eq('student_id', userId);
            if (error) {
                alert("Failed to withdraw: " + error.message);
            } else {
                await logRegistrationAudit({
                    eventId,
                    action: 'WITHDRAWN',
                    details: {}
                });
                alert("Withdrawn successfully!");
                await refreshStudentData(userId);
                setActiveEvent(null);
            }
        }
    };

    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const activeAvailableEvents = events.filter((event) => (
        String(event.status || 'published').toLowerCase() === 'published'
        && event.date >= today
        && !isDeadlinePassed(event)
    ));
    const registeredEventsCount = new Set(
        registrations.map((registration) => registration.event_id)
    ).size;
    const deadlineNearingCount = activeAvailableEvents.filter((event) => {
        if (!event.registration_deadline) return false;
        const timeRemaining = new Date(event.registration_deadline).getTime() - now.getTime();
        return timeRemaining > 0 && timeRemaining <= 48 * 60 * 60 * 1000;
    }).length;

    const filteredEvents = events.filter((event) => {
        const searchTerm = search.trim().toLowerCase();
        const matchesSearch = (event.title || '').toLowerCase().includes(searchTerm)
            || (event.category || '').toLowerCase().includes(searchTerm);
        const isPaid = event.type === 'paid' && Number(event.price) > 0;
        const matchesPricing = pricingFilter === 'all'
            || (pricingFilter === 'paid' && isPaid)
            || (pricingFilter === 'free' && !isPaid);
        const mode = String(event.mode || '').toLowerCase();
        const matchesFormat = formatFilter === 'all'
            || mode === formatFilter
            || (mode === 'hybrid' && formatFilter === 'online')
            || (mode === 'hybrid' && formatFilter === 'offline');
        const hasCertificate = Boolean(event.certificate_available);
        const matchesCertificate = certificateFilter === 'all'
            || (certificateFilter === 'provided' && hasCertificate)
            || (certificateFilter === 'none' && !hasCertificate);

        return String(event.status || 'published').toLowerCase() === 'published'
            && event.date >= today
            && !isDeadlinePassed(event)
            && matchesSearch
            && matchesPricing
            && matchesFormat
            && matchesCertificate;
    });

    return(
        <>
        <NotificationBanner notifications={notifications} onDismiss={dismissNotification} />
        <h2 className="dashboard-welcome">Welcome back, {name || 'User'}!</h2>
        {activeTab === 'events' ? (
            <>
        <div className="search-bar">
            <Search aria-hidden="true" />
            <input 
                type="text" 
                aria-label="Search events by title or category"
                placeholder="Search events by title or category..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
            />
        </div>
        <div className="event-filters" aria-label="Filter events">
            <label>
                Pricing
                <select value={pricingFilter} onChange={(event) => setPricingFilter(event.target.value)}>
                    <option value="all">All pricing</option>
                    <option value="free">Free</option>
                    <option value="paid">Paid</option>
                </select>
            </label>
            <label>
                Format
                <select value={formatFilter} onChange={(event) => setFormatFilter(event.target.value)}>
                    <option value="all">All formats</option>
                    <option value="online">Online</option>
                    <option value="offline">Offline</option>
                </select>
            </label>
            <label>
                Certificate
                <select value={certificateFilter} onChange={(event) => setCertificateFilter(event.target.value)}>
                    <option value="all">All certificates</option>
                    <option value="provided">Certificate provided</option>
                    <option value="none">No certificate</option>
                </select>
            </label>
        </div>
        <div className="info">
            <p>Available Events: {filteredEvents.length}</p>
        </div>

        <h2 className="dashboard-section-title">Explore Events</h2>
        {loading ? (
            <p>Loading events...</p>
        ) : filteredEvents.length === 0 ? (
            <p>No new events available to explore.</p>
        ) : (
            <div className="event-grid">
                {filteredEvents.map(event => (
                    <EventCard
                        key={event.id}
                        event={event}
                        isRegistered={registeredEventIds.includes(event.id)}
                        onView={() => setActiveEvent(event)}
                    />
                ))}
            </div>
        )}
            </>
        ) : (
            <>
        <section className="organiser-stats" aria-label="Event summary">
            <article className="organiser-stat organiser-stat--events">
                <span>Registered Events</span>
                <strong>{registeredEventsCount}</strong>
            </article>
            <article className="organiser-stat organiser-stat--participants">
                <span>Upcoming Events</span>
                <strong>{activeAvailableEvents.length}</strong>
            </article>
            <article className="organiser-stat organiser-stat--deadline">
                <span>Deadline Nearing</span>
                <strong>{deadlineNearingCount}</strong>
            </article>
        </section>
        <h2 className="dashboard-section-title">Registered Events</h2>
        {registrations.length === 0 ? (
            <p>You have not registered for any events yet.</p>
        ) : (
            <div className="event-grid">
                {registrations.map(reg => (
                    reg.events
                        ? <EventCard key={reg.id} event={reg.events} isRegistered onView={() => setActiveEvent(reg.events)} />
                        : <article key={reg.id} className="event-card"><h3>Event unavailable</h3></article>
                ))}
            </div>
        )}
            </>
        )}
        <EventDetailsModal
            event={activeEvent}
            onClose={() => setActiveEvent(null)}
            onRegister={handleRegister}
            onWithdraw={handleWithdraw}
            isRegistered={activeEvent ? registeredEventIds.includes(activeEvent.id) : false}
            registrationBlocked={activeEvent ? Boolean(getRegistrationBlockReason(activeEvent)) : false}
        />
        </>
    )
}
export default StudentDashboard;