import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Search, Calendar, CheckCircle2 } from 'lucide-react';
import { supabase } from '../supabaseClient';
import EventCard from '../components/EventCard';
import EventDetailsModal from '../components/EventDetailsModal';
import TicketPassModal from '../components/TicketPassModal';
import CertificateModal from '../components/CertificateModal';
import UpiPaymentModal from '../components/UpiPaymentModal';
import { isCertificateProvided } from '../utils/eventCertificates';
import {
    getRegistrationBlockReason,
    isActiveRegistration,
    isCapacityFull,
    isDeadlinePassed,
    isPendingPaymentRegistration,
    isRejectedPaymentRegistration,
    registerStudentForFreeEvent,
    withdrawStudentRegistration
} from '../utils/studentRegistrations';
import { registerStudentForPaidEvent, withdrawPaidRegistration } from '../utils/eventPayments';
import { formatRupees, isPaidEvent } from '../utils/eventRevenue';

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
    const [ticketModalData, setTicketModalData] = useState(null);
    const [certificateModalData, setCertificateModalData] = useState(null);
    const [upiPaymentEvent, setUpiPaymentEvent] = useState(null);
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

        const visibleRegistrations = (registrationData || []).filter((registration) => (
            isActiveRegistration(registration)
            || isPendingPaymentRegistration(registration)
            || isRejectedPaymentRegistration(registration)
        ));
        const eventIds = [...new Set(
            visibleRegistrations
                .map((registration) => registration.event_id)
                .filter(Boolean)
                .map((eventId) => String(eventId))
        )];
        return { activeRegistrations: visibleRegistrations, eventIds, error: "" };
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

    const isRegistrationClosed = (event) => (
        isDeadlinePassed(event, now)
        || isCapacityFull(event)
    );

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
        if (!userId) {
            alert("Please sign in to register for events.");
            navigate('/login');
            return;
        }

        if (isPaidEvent(event)) {
            if (event.poc_upi_id) {
                const blockReason = getRegistrationBlockReason(event, now);
                if (blockReason === 'DEADLINE') {
                    alert('Registration deadline has passed.');
                    return;
                }
                if (blockReason === 'CAPACITY') {
                    alert('Event is full.');
                    return;
                }
                if (normalizedRegisteredEventIds.has(String(event.id))) {
                    alert('You already have a registration or pending UTR submission for this event.');
                    return;
                }
                setActiveEvent(null);
                setUpiPaymentEvent(event);
                return;
            }

            const paidResult = await registerStudentForPaidEvent(supabase, {
                event,
                userId,
                registeredEventIds,
                now,
                prefill: { name, email }
            });

            if (!paidResult.ok) {
                if (paidResult.reason === 'CANCELLED') {
                    return;
                }
                if (paidResult.reason === 'DEADLINE') {
                    alert('Registration deadline has passed.');
                } else if (paidResult.reason === 'CAPACITY') {
                    alert('Event is full.');
                } else if (paidResult.reason === 'DUPLICATE') {
                    alert('You are already registered for this event.');
                } else {
                    alert(paidResult.error?.message || 'Payment could not be completed.');
                }
                return;
            }

            alert(`Payment verified & registered for ${event.title}! Payment ID: ${paidResult.paymentId}`);
            if (addNotification) {
                addNotification({
                    type: 'success',
                    title: 'Payment & registration confirmed',
                    message: `Your payment of ${formatRupees(paidResult.amountPaid || event.price)} for ${event.title} was verified.`
                });
            }
            await refreshStudentData(userId);
            setActiveEvent(null);
            return;
        }

        const result = await registerStudentForFreeEvent(supabase, {
            event,
            userId,
            registeredEventIds,
            now
        });

        if (!result.ok) {
            if (result.reason === 'DEADLINE') {
                alert('Registration deadline has passed.');
            } else if (result.reason === 'CAPACITY') {
                alert('Event is full.');
            } else if (result.reason === 'DUPLICATE') {
                alert("You are already registered for this event.");
            } else {
                alert("Failed to register: " + (result.error?.message || 'Unknown error'));
            }
            return;
        }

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
    };

    const handleWithdraw = async (eventId) => {
        const activeReg = registrations.find((reg) => String(reg.event_id) === String(eventId));
        const isRazorpayPaidReg = activeReg
            && activeReg.payment_status === 'completed'
            && Boolean(activeReg.order_id);
        const isDirectUpiVerifiedReg = activeReg
            && activeReg.payment_status === 'completed'
            && !activeReg.order_id
            && Number(activeReg.amount_paid) > 0;

        if (isDirectUpiVerifiedReg) {
            alert("Your Direct UPI payment has already been verified by the event POC. Please contact the event organiser directly for any refund request.");
            return;
        }

        const confirmMessage = isRazorpayPaidReg
            ? "Are you sure you want to withdraw from this paid event? A full refund will be initiated to your payment method."
            : activeReg?.payment_status === 'failed'
                ? "Remove this rejected registration so you can submit a new UTR?"
                : "Are you sure you want to withdraw registration from this event?";

        if (!window.confirm(confirmMessage)) {
            return;
        }

        if (isRazorpayPaidReg) {
            const refundResult = await withdrawPaidRegistration(supabase, { eventId });
            if (!refundResult.ok) {
                alert("Failed to process refund withdrawal: " + (refundResult.error?.message || 'Unknown error'));
                return;
            }
            alert(`Withdrawn successfully! Refund of ${formatRupees(refundResult.amountRefunded)} initiated (ID: ${refundResult.refundId || 'pending'}).`);
            await refreshStudentData(userId);
            setActiveEvent(null);
            return;
        }

        const result = await withdrawStudentRegistration(supabase, { eventId, userId });
        if (!result.ok) {
            alert("Failed to withdraw: " + result.error.message);
        } else {
            alert("Withdrawn successfully!");
            await refreshStudentData(userId);
            setActiveEvent(null);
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
        const paid = isPaidEvent(event);
        const matchesPricing = pricingFilter === 'all'
            || (pricingFilter === 'paid' && paid)
            || (pricingFilter === 'free' && !paid);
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
                                <span style={{ color: 'var(--text-muted)' }}>Pricing:</span>
                                <select
                                    aria-label="Event pricing"
                                    value={pricingFilter}
                                    onChange={(e) => setPricingFilter(e.target.value)}
                                >
                                    <option value="all">All</option>
                                    <option value="free">Free</option>
                                    <option value="paid">Paid</option>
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
                                            {visibleRegisteredEvents.map(event => {
                                                const matchingReg = registrations.find((reg) => String(reg.event_id) === String(event.id));
                                                return (
                                                    <EventCard
                                                        key={event.id}
                                                        event={event}
                                                        isRegistered
                                                        paymentStatus={matchingReg?.payment_status || null}
                                                        onView={() => setActiveEvent(event)}
                                                    />
                                                );
                                            })}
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
                                    ? (
                                        <EventCard
                                            key={reg.id}
                                            event={reg.events}
                                            isRegistered
                                            paymentStatus={reg.payment_status}
                                            onView={() => setActiveEvent(reg.events)}
                                        />
                                    )
                                    : <article key={reg.id} className="event-card"><div style={{ padding: 20 }}><h3>Event unavailable</h3></div></article>
                            ))}
                        </div>
                    )}
                </>
            )}

            {/* Event Details Modal */}
            <EventDetailsModal
                event={activeEvent}
                registration={activeEvent ? registrations.find((reg) => String(reg.event_id) === String(activeEvent.id)) : null}
                onClose={() => setActiveEvent(null)}
                onRegister={handleRegister}
                onWithdraw={handleWithdraw}
                onViewTicket={(evt, reg) => {
                    setActiveEvent(null);
                    setTicketModalData({ event: evt, registration: reg });
                }}
                onViewCertificate={(evt, reg) => {
                    setActiveEvent(null);
                    setCertificateModalData({ event: evt, registration: reg });
                }}
                isRegistered={activeEvent ? normalizedRegisteredEventIds.has(String(activeEvent.id)) : false}
                registrationBlocked={activeEvent ? Boolean(getRegistrationBlockReason(activeEvent, now)) : false}
            />

            <TicketPassModal
                event={ticketModalData?.event}
                registration={ticketModalData?.registration}
                studentName={name}
                studentEmail={email}
                onClose={() => setTicketModalData(null)}
            />

            <CertificateModal
                event={certificateModalData?.event}
                registration={certificateModalData?.registration}
                studentName={name}
                onClose={() => setCertificateModalData(null)}
            />

            <UpiPaymentModal
                event={upiPaymentEvent}
                userId={userId}
                registeredEventIds={registeredEventIds}
                supabaseClient={supabase}
                onClose={() => setUpiPaymentEvent(null)}
                onSuccess={async (result) => {
                    const submittedEvent = upiPaymentEvent;
                    setUpiPaymentEvent(null);
                    alert(`Payment UTR (${result.utr}) submitted for ${submittedEvent?.title}! Your QR Entry Pass will unlock once verified by the event POC.`);
                    if (addNotification) {
                        addNotification({
                            type: 'warning',
                            title: 'UTR submitted for verification',
                            message: `Your payment reference ${result.utr} for ${submittedEvent?.title} is awaiting POC verification.`
                        });
                    }
                    await refreshStudentData(userId);
                }}
            />
        </div>
    );
}

export default StudentDashboard;
