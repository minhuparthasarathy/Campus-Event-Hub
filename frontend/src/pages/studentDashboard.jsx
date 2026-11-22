import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Search, Calendar, CheckCircle2 } from 'lucide-react';
import { supabase } from '../supabaseClient';
import EventCard from '../components/EventCard';
import EventDetailsModal from '../components/EventDetailsModal';
import { isCertificateProvided } from '../utils/eventCertificates';

function StudentDashboard({ addNotification }) {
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
    const [registrationFilter, setRegistrationFilter] = useState('all');
    const [loading, setLoading] = useState(true);
    const [eventLoadError, setEventLoadError] = useState("");
    const [registrationLoadError, setRegistrationLoadError] = useState("");
    const [activeEvent, setActiveEvent] = useState(null);
    const dashboardInitialized = useRef(false);
    const now = new Date();

    const fetchEvents = useCallback(async () => {
        const { data, error } = await supabase
            .from('events')
            .select('*')
            .order('date', { ascending: true });
        if (error) {
            console.error('Failed to load student events:', error.message);
            return { data: [], error: error.message };
        }
        return { data: data || [], error: "" };
    }, []);

    const fetchRegistrations = useCallback(async (studentId) => {
        const { data: registrationData, error: registrationError } = await supabase
            .from('registrations')
            .select('*')
            .eq('student_id', studentId);
        if (registrationError) {
            console.error('Failed to load student registrations:', registrationError.message);
            return { activeRegistrations: [], eventIds: [], error: registrationError.message };
        }

        const activeRegistrations = (registrationData || []).filter(
            (registration) => (
                String(registration.status || 'active').toLowerCase() !== 'cancelled'
                && String(registration.payment_status || 'completed').toLowerCase() !== 'failed'
                && String(registration.payment_status || 'completed').toLowerCase() !== 'pending'
            )
        );
        const eventIds = [...new Set(
            activeRegistrations
                .map((registration) => registration.event_id)
                .filter(Boolean)
                .map((eventId) => String(eventId))
        )];
        return { activeRegistrations, eventIds, error: "" };
    }, []);

    const refreshStudentData = useCallback(async (studentId) => {
        const [eventResult, registrationData] = await Promise.all([
            fetchEvents(),
            fetchRegistrations(studentId)
        ]);
        const eventData = eventResult.data;
        const eventsById = new Map((eventData || []).map((event) => [String(event.id), event]));
        setEvents(eventData);
        setEventLoadError(eventResult.error);
        setRegistrationLoadError(registrationData.error);
        setRegistrations(registrationData.activeRegistrations.map((registration) => ({
            ...registration,
            events: eventsById.get(String(registration.event_id)) || null
        })));
        setRegisteredEventIds(registrationData.eventIds);
    }, [fetchEvents, fetchRegistrations]);

    const getEventRegistrationCount = (event) => {
        if (!event) return 0;
        const directCount = Number(event.current_registrations);
        if (Number.isFinite(directCount)) return directCount;
        return 0;
    };

    const isDeadlinePassed = (event) => {
        if (!event?.registration_deadline) return false;
        return new Date(event.registration_deadline).getTime() < now.getTime();
    };

    const isCapacityFull = (event) => {
        const maxParticipants = Number(event?.max_participants);
        if (!Number.isFinite(maxParticipants) || maxParticipants <= 0) return false;
        return getEventRegistrationCount(event) >= maxParticipants;
    };

    const isRegistrationClosed = (event) => (
        isDeadlinePassed(event)
        || isCapacityFull(event)
    );

    const getRegistrationBlockReason = (event) => {
        if (isDeadlinePassed(event)) return 'DEADLINE';
        if (isCapacityFull(event)) return 'CAPACITY';
        return null;
    };

    const logRegistrationAudit = async ({ eventId, action, details }) => {
        try {
            await supabase
                .from('registration_audits')
                .insert([
                    {
                        event_id: eventId,
                        student_id: userId,
                        action,
                        details: details || {}
                    }
                ]);
        } catch (auditError) {
            console.warn('Registration audit could not be recorded:', auditError);
        }
    };

    const logRegistrationBlock = async (event, reason) => {
        await logRegistrationAudit({
            eventId: event.id,
            action: 'REGISTRATION_BLOCKED',
            details: {
                reason,
                current_registrations: getEventRegistrationCount(event),
                max_participants: event.max_participants,
                registration_deadline: event.registration_deadline
            }
        });
    };

    const loadRazorpayScript = () => {
        return new Promise((resolve) => {
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    useEffect(() => {
        if (dashboardInitialized.current) return;
        dashboardInitialized.current = true;

        const initStudent = async () => {
            let activeId = userId;
            let activeEmail = email;

            if (!activeId) {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    if (!user.email_confirmed_at) {
                        alert("Please verify your email before accessing your dashboard.");
                        navigate('/login');
                        return;
                    }
                    activeId = user.id;
                    setUserId(user.id);
                    activeEmail = user.email || "";
                    setEmail(user.email || "");
                } else {
                    alert("Please log in to access the dashboard");
                    navigate('/login');
                    return;
                }
            }

            const { data: profile } = await supabase
                .from('profiles')
                .select('name, role')
                .eq('id', activeId)
                .single();

            if (profile) {
                setName(profile.name || "");
            }

            // Verify onboarding completion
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

            await refreshStudentData(activeId);
            setLoading(false);
        };

        initStudent();
    }, [userId, email, navigate, refreshStudentData]);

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
                        if (addNotification) {
                            addNotification({
                                type: 'success',
                                title: 'Registration confirmed',
                                message: `Your registration for ${event.title} was successful.`
                            });
                        }
                        await refreshStudentData(userId);
                        setActiveEvent(null);
                    }
                },
                prefill: {
                    name: name,
                    email: email
                },
                theme: {
                    color: "#8B5CF6"
                }
            };
            const rzp = new window.Razorpay(options);
            rzp.open();
        } else {
            // Free event registration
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
                if (addNotification) {
                    addNotification({
                        type: 'success',
                        title: 'Registration confirmed',
                        message: `Your registration for ${event.title} was successful.`
                    });
                }
                await refreshStudentData(userId);
                setActiveEvent(null);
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

    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const normalizedRegisteredEventIds = new Set(
        registeredEventIds.map((eventId) => String(eventId))
    );
    const activeAvailableEvents = events.filter((event) => (
        String(event.status || 'published').toLowerCase() === 'published'
        && event.date >= today
        && !isRegistrationClosed(event)
        && !normalizedRegisteredEventIds.has(String(event.id))
    ));
    const registeredEventsCount = new Set(
        registrations.map((registration) => String(registration.event_id))
    ).size;
    const deadlineNearingCount = activeAvailableEvents.filter((event) => {
        if (!event.registration_deadline) return false;
        const timeRemaining = new Date(event.registration_deadline).getTime() - now.getTime();
        return timeRemaining > 0 && timeRemaining <= 48 * 60 * 60 * 1000;
    }).length;

    const matchesEventFilters = (event) => {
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
        const hasCertificate = isCertificateProvided(event);
        const matchesCertificate = certificateFilter === 'all'
            || (certificateFilter === 'provided' && hasCertificate)
            || (certificateFilter === 'none' && !hasCertificate);

        return matchesSearch
            && matchesPricing
            && matchesFormat
            && matchesCertificate;
    };

    const filteredRegisteredEvents = events.filter((event) => (
        normalizedRegisteredEventIds.has(String(event.id))
        && matchesEventFilters(event)
    ));

    const filteredGeneralEvents = events.filter((event) => (
        String(event.status || 'published').toLowerCase() === 'published'
        && event.date >= today
        && !isRegistrationClosed(event)
        && !normalizedRegisteredEventIds.has(String(event.id))
        && matchesEventFilters(event)
    ));

    const hasActiveFilters = search.trim() !== ""
        || pricingFilter !== 'all'
        || formatFilter !== 'all'
        || certificateFilter !== 'all'
        || registrationFilter !== 'all';

    const visibleRegisteredEvents = registrationFilter === 'not_registered'
        ? []
        : filteredRegisteredEvents;
    const visibleGeneralEvents = registrationFilter === 'registered'
        ? []
        : filteredGeneralEvents;
    const visibleFilteredEventCount = visibleRegisteredEvents.length + visibleGeneralEvents.length;

    const clearFilters = () => {
        setSearch("");
        setPricingFilter("all");
        setFormatFilter("all");
        setCertificateFilter("all");
        setRegistrationFilter("all");
    };

    return (
        <div className="dashboard-container">
            {/* Header Greeting Banner */}
            <div className="dashboard-welcome">
                <div>
                    <span className="section-tag">Student Portal</span>
                    <h1 style={{ fontSize: '2rem', margin: '4px 0' }}>
                        Welcome back, <span className="text-gradient">{name || 'Scholar'}</span>!
                    </h1>
                    <p style={{ margin: 0 }}>Discover campus opportunities, hackathons, and manage your registrations.</p>
                </div>
            </div>

            {activeTab === 'events' ? (
                <>
                    {/* Search and Filters Section */}
                    <div className="search-and-filters">
                        <div className="search-bar">
                            <Search size={20} aria-hidden="true" />
                            <input
                                type="text"
                                aria-label="Search events by title or category"
                                placeholder="Search campus events by title, domain, or technology..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>

                        <div className="event-filters" aria-label="Filter events">
                            <label>
                                <span style={{ color: 'var(--text-muted)' }}>Event Type:</span>
                                <select
                                    aria-label="Event type"
                                    value={pricingFilter}
                                    onChange={(e) => setPricingFilter(e.target.value)}
                                >
                                    <option value="all">All</option>
                                    <option value="free">Free</option>
                                    <option value="paid">Paid</option>
                                </select>
                            </label>

                            <label>
                                <span style={{ color: 'var(--text-muted)' }}>Registration Status:</span>
                                <select
                                    aria-label="Registration status"
                                    value={registrationFilter}
                                    onChange={(e) => setRegistrationFilter(e.target.value)}
                                >
                                    <option value="all">All</option>
                                    <option value="registered">Registered</option>
                                    <option value="not_registered">Not Registered</option>
                                </select>
                            </label>

                            <label>
                                <span style={{ color: 'var(--text-muted)' }}>Certificate:</span>
                                <select
                                    aria-label="Certificate availability"
                                    value={certificateFilter}
                                    onChange={(e) => setCertificateFilter(e.target.value)}
                                >
                                    <option value="all">All</option>
                                    <option value="provided">Certificate Available</option>
                                    <option value="none">No Certificate</option>
                                </select>
                            </label>

                            <label>
                                <span style={{ color: 'var(--text-muted)' }}>Event Mode:</span>
                                <select
                                    aria-label="Event mode"
                                    value={formatFilter}
                                    onChange={(e) => setFormatFilter(e.target.value)}
                                >
                                    <option value="all">All</option>
                                    <option value="online">Online</option>
                                    <option value="offline">Offline</option>
                                </select>
                            </label>

                            <button
                                type="button"
                                className="button button-outline clear-event-filters"
                                onClick={clearFilters}
                                disabled={!hasActiveFilters}
                            >
                                Clear Filters
                            </button>

                            <span style={{ marginLeft: 'auto', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                                Showing {visibleFilteredEventCount} events
                            </span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="glass-card" style={{ padding: 48, textAlign: 'center' }}>
                            <p style={{ color: 'var(--text-secondary)' }}>Loading event opportunities...</p>
                        </div>
                    ) : eventLoadError ? (
                        <div className="glass-card" style={{ padding: 48, textAlign: 'center' }}>
                            <Calendar size={36} color="var(--accent-magenta)" style={{ margin: '0 auto 12px' }} />
                            <h4>Unable to load events</h4>
                            <p style={{ maxWidth: 440, margin: '8px auto 0' }}>
                                Please refresh the page and try again.
                            </p>
                        </div>
                    ) : (
                        <>
                            {registrationFilter !== 'not_registered' && (
                                <>
                                    <div className="dashboard-section-heading">
                                        <h2 style={{ fontSize: '1.4rem', margin: 0 }}>My Registered Events</h2>
                                    </div>
                                    {registrationLoadError ? (
                                        <div className="glass-card" style={{ padding: 32, textAlign: 'center' }}>
                                            <CheckCircle2 size={32} color="var(--accent-magenta)" style={{ margin: '0 auto 10px' }} />
                                            <h4>Unable to load registrations</h4>
                                            <p style={{ maxWidth: 440, margin: '8px auto 0' }}>
                                                Please refresh the page and try again.
                                            </p>
                                        </div>
                                    ) : visibleRegisteredEvents.length === 0 ? (
                                        <div className="glass-card" style={{ padding: 32, textAlign: 'center' }}>
                                            <CheckCircle2 size={32} color="var(--accent-magenta)" style={{ margin: '0 auto 10px' }} />
                                            <h4>{hasActiveFilters ? 'No registered events match' : 'No Active Registrations'}</h4>
                                            <p style={{ maxWidth: 440, margin: '8px auto 0' }}>
                                                {hasActiveFilters
                                                    ? 'Clear or adjust the filters to see your registered events.'
                                                    : 'You have not successfully registered for any events yet.'}
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="event-grid">
                                            {visibleRegisteredEvents.map(event => (
                                                <EventCard
                                                    key={event.id}
                                                    event={event}
                                                    isRegistered
                                                    onView={() => setActiveEvent(event)}
                                                />
                                            ))}
                                        </div>
                                    )}
                                </>
                            )}

                            {registrationFilter !== 'registered' && (
                                <>
                                    <div className="dashboard-section-heading">
                                        <h2 style={{ fontSize: '1.4rem', margin: 0 }}>General / Available Events</h2>
                                    </div>
                                    {visibleGeneralEvents.length === 0 ? (
                                        <div className="glass-card" style={{ padding: 32, textAlign: 'center' }}>
                                            <Calendar size={32} color="var(--accent-magenta)" style={{ margin: '0 auto 10px' }} />
                                            <h4>{hasActiveFilters ? 'No matching events found' : 'No Available Events'}</h4>
                                            <p style={{ maxWidth: 440, margin: '8px auto 0' }}>
                                                {hasActiveFilters
                                                    ? 'Clear or adjust the filters to discover upcoming opportunities.'
                                                    : 'There are no eligible open-registration events right now.'}
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="event-grid">
                                            {visibleGeneralEvents.map(event => (
                                                <EventCard
                                                    key={event.id}
                                                    event={event}
                                                    onView={() => setActiveEvent(event)}
                                                />
                                            ))}
                                        </div>
                                    )}
                                </>
                            )}
                        </>
                    )}
                </>
            ) : (
                /* Tab: Dashboard / My Registrations */
                <>
                    {/* Student Analytics Row */}
                    <section className="organiser-stats" aria-label="Student registration summary">
                        <article className="organiser-stat organiser-stat--events">
                            <span>My Registrations</span>
                            <strong>{registeredEventsCount}</strong>
                        </article>
                        <article className="organiser-stat organiser-stat--participants">
                            <span>Available Upcoming Events</span>
                            <strong>{activeAvailableEvents.length}</strong>
                        </article>
                        <article className="organiser-stat organiser-stat--deadline">
                            <span>Deadlines Nearing (48h)</span>
                            <strong>{deadlineNearingCount}</strong>
                        </article>
                    </section>

                    <div className="dashboard-section-heading">
                        <h2 style={{ fontSize: '1.4rem', margin: 0 }}>My Registered Events</h2>
                    </div>

                    {registrations.length === 0 ? (
                        <div className="glass-card" style={{ padding: 48, textAlign: 'center' }}>
                            <CheckCircle2 size={36} color="var(--accent-magenta)" style={{ margin: '0 auto 12px' }} />
                            <h4>No Active Registrations</h4>
                            <p style={{ maxWidth: 440, margin: '8px auto 20px' }}>
                                You have not registered for any events yet. Switch to the Events tab to browse and join!
                            </p>
                            <button
                                type="button"
                                className="button button-primary"
                                onClick={() => navigate('/student-dashboard?tab=events')}
                            >
                                Browse All Events
                            </button>
                        </div>
                    ) : (
                        <div className="event-grid">
                            {registrations.map(reg => (
                                reg.events
                                    ? <EventCard key={reg.id} event={reg.events} isRegistered onView={() => setActiveEvent(reg.events)} />
                                    : <article key={reg.id} className="event-card"><div style={{ padding: 20 }}><h3>Event unavailable</h3></div></article>
                            ))}
                        </div>
                    )}
                </>
            )}

            {/* Event Details Modal */}
            <EventDetailsModal
                event={activeEvent}
                onClose={() => setActiveEvent(null)}
                onRegister={handleRegister}
                onWithdraw={handleWithdraw}
                isRegistered={activeEvent ? normalizedRegisteredEventIds.has(String(activeEvent.id)) : false}
                registrationBlocked={activeEvent ? Boolean(getRegistrationBlockReason(activeEvent)) : false}
            />
        </div>
    );
}

export default StudentDashboard;
