import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../supabaseClient';

function StudentDashboard(){
    const navigate = useNavigate();
    const location = useLocation();
    const stateData = location.state || {};

    const [userId, setUserId] = useState(stateData.userId || "");
    const [email, setEmail] = useState(stateData.username || "");
    const [name, setName] = useState("");
    const [events, setEvents] = useState([]);
    const [registeredEventIds, setRegisteredEventIds] = useState([]);
    const [registrations, setRegistrations] = useState([]);
    const [search, setSearch] = useState("");
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchEvents = useCallback(async () => {
        const { data, error } = await supabase
            .from('events')
            .select('*')
            .order('date', { ascending: true });
        if (!error && data) {
            setEvents(data);
        }
        setLoading(false);
    }, []);

    useEffect(() => {
        if (selectedEvent) {
            const updatedSelected = events.find((event) => event.id === selectedEvent.id);
            if (updatedSelected && updatedSelected !== selectedEvent) {
                setSelectedEvent(updatedSelected);
            }
        }
    }, [events, selectedEvent]);

    const fetchRegistrations = useCallback(async (studentId) => {
        const { data, error } = await supabase
            .from('registrations')
            .select('*, events(*)')
            .eq('student_id', studentId);
        if (!error && data) {
            setRegistrations(data);
            setRegisteredEventIds(data.map(r => r.event_id));
        }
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

    const seatsRemaining = (event) => {
        if (!event) return 0;
        return Math.max(0, (event.max_participants || 0) - getEventRegistrationCount(event));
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

            fetchEvents();
            fetchRegistrations(activeId);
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
            }
        }
    };

    const filteredEvents = events.filter(event => 
        (event.title.toLowerCase().includes(search.toLowerCase()) || 
         event.category.toLowerCase().includes(search.toLowerCase())) &&
        !registeredEventIds.includes(event.id)
    );

    return(
        <>
        <h3>Welcome back, {name || 'User'}!</h3>
        <div className="search-bar">
            <input 
                type="text" 
                placeholder="Search events by title or category..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
            />
        </div>
        <div className="info">
            <p>Events Registered : {registrations.length}</p>
            <p>Available Events : {filteredEvents.length}</p>
        </div>

        {selectedEvent && (
            <div style={{
                border: "2px solid #ccc",
                padding: "20px",
                margin: "20px 0",
                backgroundColor: "#f9f9f9",
                borderRadius: "8px"
            }}>
                <h2>Event Details</h2>
                <h3>{selectedEvent.title}</h3>
                {selectedEvent.banner_url && (
                    <img src={selectedEvent.banner_url} alt="event banner" style={{maxWidth: "300px", height: "auto"}}/>
                )}
                <p><strong>Description:</strong> {selectedEvent.description}</p>
                <p><strong>Category:</strong> {selectedEvent.category}</p>
                <p><strong>Organiser:</strong> {selectedEvent.organiser_name}</p>
                <p><strong>Date:</strong> {selectedEvent.date}</p>
                <p><strong>Time:</strong> {selectedEvent.start_time} - {selectedEvent.end_time}</p>
                <p><strong>Mode:</strong> {selectedEvent.mode}</p>
                <p><strong>Venue:</strong> {selectedEvent.venue}</p>
                <p><strong>Entry Type:</strong> {selectedEvent.type === 'paid' ? `Paid (Rs. ${selectedEvent.price})` : 'Free'}</p>
                <p><strong>Seats remaining:</strong> {seatsRemaining(selectedEvent)}</p>
                {isDeadlinePassed(selectedEvent) && <p style={{ color: 'red' }}><strong>Registration Closed</strong></p>}
                {isEventFull(selectedEvent) && <p style={{ color: 'red' }}><strong>Event Full</strong></p>}
                <p><strong>Certificate Available:</strong> {selectedEvent.certificate_available ? "Yes" : "No"}</p>
                <p><strong>Clubs:</strong> {selectedEvent.clubs || "N/A"}</p>
                <p><strong>Contact Email:</strong> {selectedEvent.contact_email}</p>
                <button onClick={() => setSelectedEvent(null)}>Close Details</button>
            </div>
        )}

        <h1>Explore Events</h1>
        {loading ? (
            <p>Loading events...</p>
        ) : filteredEvents.length === 0 ? (
            <p>No new events available to explore.</p>
        ) : (
            filteredEvents.map(event => (
                <div key={event.id} className="Events" style={{border: "1px solid #ddd", padding: "15px", margin: "10px 0", borderRadius: "5px"}}>
                    <h3>{event.title}</h3>
                    <img 
                        src={event.banner_url || "https://static.vecteezy.com/system/resources/previews/066/726/161/non_2x/generic-image-placeholder-icon-mountains-sun-vector.jpg"} 
                        alt="event banner" 
                        height="200" 
                        width="200"
                        style={{objectFit: "cover"}}
                    />
                    <p>{event.description}</p>
                    <p><strong>Type:</strong> {event.type === 'paid' ? `Paid - Rs. ${event.price}` : 'Free'}</p>
                    <p><strong>Seats remaining:</strong> {seatsRemaining(event)}</p>
                    {isDeadlinePassed(event) && <p style={{ color: 'red' }}><strong>Registration Closed</strong></p>}
                    {isEventFull(event) && <p style={{ color: 'red' }}><strong>Event Full</strong></p>}
                    <button
                        onClick={() => handleRegister(event)}
                        disabled={Boolean(getRegistrationBlockReason(event))}
                    >
                        Register now!
                    </button>
                    <button onClick={() => setSelectedEvent(event)}>View Details</button>
                </div>
            ))
        )}

        <h1>Registered Events</h1>
        {registrations.length === 0 ? (
            <p>You have not registered for any events yet.</p>
        ) : (
            registrations.map(reg => (
                <div key={reg.id} className="Events" style={{border: "1px solid #ddd", padding: "15px", margin: "10px 0", borderRadius: "5px"}}>
                    <h3>{reg.events?.title}</h3>
                    <img 
                        src={reg.events?.banner_url || "https://static.vecteezy.com/system/resources/previews/066/726/161/non_2x/generic-image-placeholder-icon-mountains-sun-vector.jpg"} 
                        alt="event banner" 
                        height="200" 
                        width="200"
                        style={{objectFit: "cover"}}
                    />
                    <p>{reg.events?.description}</p>
                    <button onClick={() => handleWithdraw(reg.event_id)}>Withdraw</button>
                    <button onClick={() => setSelectedEvent(reg.events)}>View Details</button>
                </div>
            ))
        )}
        </>
    )
}
export default StudentDashboard;