import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { PlusCircle, Users, Calendar, X, Search, Download, CheckCircle2, Eye, Check, Ban } from 'lucide-react';
import { supabase } from '../supabaseClient';
import EventCard from '../components/EventCard';
import EventDetailsModal from '../components/EventDetailsModal';
import PayoutAccountCard from '../components/PayoutAccountCard';
import { calculateEventRevenue, formatRupees } from '../utils/eventRevenue';

function OrganiserDashboard({ addNotification }) {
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
    const dashboardInitialized = useRef(false);

    // Participant view state
    const [activeEventParticipants, setActiveEventParticipants] = useState(null);
    const [activeEventTitle, setActiveEventTitle] = useState("");
    const [activeRosterEventId, setActiveRosterEventId] = useState(null);
    const [participantSearch, setParticipantSearch] = useState("");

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
        if (dashboardInitialized.current) return;
        dashboardInitialized.current = true;

        const fetchOrganiserData = async () => {
            let activeId = userId;
            let activeEmail = "";
            let activeName = "";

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
                    activeName = user.user_metadata?.name || "";
                } else {
                    alert("Please log in to access the dashboard");
                    navigate('/login');
                    return;
                }
            } else {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    if (!user.email_confirmed_at) {
                        alert("Please verify your email before accessing your dashboard.");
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
        if (loading || notificationsInitialized.current || !addNotification) return;
        notificationsInitialized.current = true;

        addNotification({
            key: `organiser-dashboard-welcome-${userId}`,
            type: 'success',
            title: 'Welcome to your cockpit',
            message: 'Manage your campus events and keep track of attendee activity here.'
        });

        events.forEach((event) => {
            const capacity = Number(event.max_participants) || 0;
            const participants = Number(event.current_registrations) || 0;
            const seatsAvailable = Math.max(0, capacity - participants);
            if (capacity > 0 && seatsAvailable <= Math.max(1, Math.ceil(capacity * 0.1))) {
                addNotification({
                    key: `organiser-capacity-${userId}-${event.id}`,
                    type: 'warning',
                    title: 'Low seat capacity',
                    message: `${event.title} has only ${seatsAvailable} seats remaining.`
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
            const { data, error } = await supabase
                .from('registrations')
                .select(`
                    id,
                    status,
                    payment_status,
                    payment_id,
                    payment_proof_url,
                    amount_paid,
                    ticket_code,
                    checked_in_at,
                    registered_at,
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
                    id: r.id,
                    name: r.profiles?.name || "N/A",
                    email: r.profiles?.email || "N/A",
                    phone: r.profiles?.phone || "N/A",
                    department: r.profiles?.student_profiles?.department || "N/A",
                    year: r.profiles?.student_profiles?.year || "N/A",
                    register_number: r.profiles?.student_profiles?.register_number || "N/A",
                    status: r.status || "active",
                    payment_status: r.payment_status || "free",
                    payment_id: r.payment_id || "N/A",
                    payment_proof_url: r.payment_proof_url || null,
                    amount_paid: Number(r.amount_paid) || 0,
                    ticket_code: r.ticket_code || `CEH-${String(r.id || '').replace(/-/g, '').slice(0, 8).toUpperCase()}`,
                    checked_in_at: r.checked_in_at || null,
                    registered_at: r.registered_at || null
                }));
                setActiveEventParticipants(formatted);
                setActiveEventTitle(event.title);
                setActiveRosterEventId(event.id);
            }
        } catch (err) {
            alert("Error loading participants: " + err.message);
        }
    };

    const handleExportCSV = () => {
        if (!activeEventParticipants || activeEventParticipants.length === 0) {
            alert("No attendees to export for this event.");
            return;
        }

        const escapeCsvValue = (val) => {
            if (val === null || val === undefined) return '""';
            const str = String(val);
            if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        };

        const formatRegistrationDate = (val) => {
            if (!val) return "N/A";
            try {
                const d = new Date(val);
                if (isNaN(d.getTime())) return String(val);
                return d.toISOString().replace('T', ' ').slice(0, 19);
            } catch {
                return String(val);
            }
        };

        const headers = [
            "Name",
            "Email",
            "Department",
            "Year",
            "Register Number",
            "Phone",
            "Registration Status",
            "Payment Status",
            "Amount Paid (INR)",
            "Payment ID",
            "Ticket Code",
            "Checked In",
            "Registration Date"
        ];

        const rows = activeEventParticipants.map(p => [
            escapeCsvValue(p.name || ""),
            escapeCsvValue(p.email || ""),
            escapeCsvValue(p.department || ""),
            escapeCsvValue(p.year || ""),
            escapeCsvValue(p.register_number || ""),
            escapeCsvValue(p.phone || ""),
            escapeCsvValue((p.status || "active").toUpperCase()),
            escapeCsvValue((p.payment_status || "free").toUpperCase()),
            escapeCsvValue(p.amount_paid || 0),
            escapeCsvValue(p.payment_id || "N/A"),
            escapeCsvValue(p.ticket_code || "N/A"),
            escapeCsvValue(p.checked_in_at ? formatRegistrationDate(p.checked_in_at) : "NO"),
            escapeCsvValue(formatRegistrationDate(p.registered_at))
        ]);

        const csvContent = [
            headers.join(','),
            ...rows.map(r => r.join(','))
        ].join('\r\n');

        const sanitizedTitle = (activeEventTitle || "event")
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_|_$/g, '');

        const filename = `${sanitizedTitle || "event"}_attendees.csv`;
        const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        // Delay URL revocation to ensure the browser download stream is not interrupted
        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);
    };

    const handleEditEvent = (event) => {
        navigate(`/editEvent?id=${event.id}`);
    };

    const handleToggleCheckIn = async (participant) => {
        if (!participant?.id || String(participant.status || 'active').toLowerCase() === 'cancelled') return;
        if (participant.payment_status === 'pending' || participant.payment_status === 'failed') {
            alert('Verify the student payment UTR before checking them in.');
            return;
        }
        const nextCheckedInAt = participant.checked_in_at ? null : new Date().toISOString();
        const { error } = await supabase
            .from('registrations')
            .update({ checked_in_at: nextCheckedInAt })
            .eq('id', participant.id)
            .eq('event_id', activeRosterEventId);

        if (error) {
            alert('Unable to update check-in status: ' + error.message);
            return;
        }

        setActiveEventParticipants((current) => (current || []).map((row) => (
            row.id === participant.id ? { ...row, checked_in_at: nextCheckedInAt } : row
        )));
    };

    const handleVerifyUtr = async (participant, nextPaymentStatus) => {
        if (!participant?.id) return;
        const actionLabel = nextPaymentStatus === 'completed' ? 'Approve' : 'Reject';
        if (!window.confirm(`${actionLabel} payment UTR "${participant.payment_id}" for ${participant.name}?`)) {
            return;
        }

        const nextRegStatus = nextPaymentStatus === 'completed' ? 'active' : 'cancelled';
        const { error } = await supabase
            .from('registrations')
            .update({
                payment_status: nextPaymentStatus,
                status: nextRegStatus
            })
            .eq('id', participant.id)
            .eq('event_id', activeRosterEventId);

        if (error) {
            alert(`Unable to ${actionLabel.toLowerCase()} UTR: ` + error.message);
            return;
        }

        setActiveEventParticipants((current) => (current || []).map((row) => (
            row.id === participant.id
                ? { ...row, payment_status: nextPaymentStatus, status: nextRegStatus }
                : row
        )));
        await fetchEventsAndStats(userId);
    };

    const handleViewProof = async (participant) => {
        if (!participant?.payment_proof_url) return;
        const { data, error } = await supabase.storage
            .from('payment-proofs')
            .createSignedUrl(participant.payment_proof_url, 120);

        if (error || !data?.signedUrl) {
            alert('Unable to open payment proof: ' + (error?.message || 'File not available'));
            return;
        }
        window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
    };

    const filteredParticipants = (activeEventParticipants || []).filter(p => {
        const query = participantSearch.toLowerCase();
        return p.name.toLowerCase().includes(query)
            || p.email.toLowerCase().includes(query)
            || p.department.toLowerCase().includes(query)
            || p.register_number.toLowerCase().includes(query)
            || (p.ticket_code || '').toLowerCase().includes(query);
    });

    return (
        <div className="dashboard-container">
            {/* Header Greeting & Action */}
            <div className="dashboard-welcome">
                <div>
                    <span className="section-tag">Organiser Studio</span>
                    <h1 style={{ fontSize: '2rem', margin: '4px 0' }}>Organiser Cockpit</h1>
                    <p style={{ margin: 0 }}>Create flagship campus competitions, manage attendee limits, and engage students.</p>
                </div>

                <button
                    type="button"
                    className="button button-primary"
                    onClick={() => navigate('/createEvent')}
                    style={{ padding: '12px 24px' }}
                >
                    <PlusCircle size={18} />
                    <span>Create New Event</span>
                </button>
            </div>

            {/* Organiser Metric Cards */}
            <section className="organiser-stats" aria-label="Event management metrics">
                <article className="organiser-stat organiser-stat--events">
                    <span>Events Published</span>
                    <strong>{stats.totalEvents}</strong>
                </article>

                <article className="organiser-stat organiser-stat--participants">
                    <span>Total Registered Participants</span>
                    <strong>{stats.totalParticipants}</strong>
                </article>

                <article className="organiser-stat organiser-stat--revenue">
                    <span>Total Revenue</span>
                    <strong style={{ color: '#fbbf24' }}>{formatRupees(stats.totalRevenue)}</strong>
                </article>
            </section>

            {activeTab === 'dashboard' && userId && <PayoutAccountCard userId={userId} />}

            {/* Tabs View */}
            {activeTab === 'events' ? (
                <>
                    <div className="dashboard-section-heading">
                        <h2 style={{ fontSize: '1.4rem', margin: 0 }}>All Active Campus Events ({availableEvents.length})</h2>
                    </div>

                    {loading ? (
                        <p style={{ color: 'var(--text-muted)' }}>Loading events...</p>
                    ) : availableEvents.length === 0 ? (
                        <div className="glass-card" style={{ padding: 48, textAlign: 'center' }}>
                            <Calendar size={36} color="var(--accent-magenta)" style={{ margin: '0 auto 12px' }} />
                            <h4>No active campus events listed</h4>
                            <p style={{ maxWidth: 440, margin: '8px auto 20px' }}>
                                Start by publishing your club's or department's next competition or workshop.
                            </p>
                            <button className="button button-primary" onClick={() => navigate('/createEvent')}>
                                Create an Event
                            </button>
                        </div>
                    ) : (
                        <div className="event-grid">
                            {availableEvents.map(event => (
                                <EventCard
                                    key={event.id}
                                    event={event}
                                    isOwnEvent={event.organiser_id === userId}
                                    organizerView
                                    onView={() => setActiveEvent(event)}
                                />
                            ))}
                        </div>
                    )}
                </>
            ) : (
                /* My Hosted Events Tab */
                <>
                    <div className="dashboard-section-heading">
                        <h2 style={{ fontSize: '1.4rem', margin: 0 }}>Events Hosted By Me ({events.length})</h2>
                    </div>

                    {events.length === 0 ? (
                        <div className="glass-card" style={{ padding: 48, textAlign: 'center' }}>
                            <PlusCircle size={36} color="var(--accent-magenta)" style={{ margin: '0 auto 12px' }} />
                            <h4>You haven't created any events yet</h4>
                            <p style={{ maxWidth: 440, margin: '8px auto 20px' }}>
                                Host your first hackathon, guest lecture, or technical workshop to begin managing participants.
                            </p>
                            <button className="button button-primary" onClick={() => navigate('/createEvent')}>
                                Launch New Event
                            </button>
                        </div>
                    ) : (
                        <div className="event-grid">
                            {events.map(event => (
                                <EventCard
                                    key={event.id}
                                    event={event}
                                    isOwnEvent
                                    organizerView
                                    onView={() => setActiveEvent(event)}
                                />
                            ))}
                        </div>
                    )}
                </>
            )}

            {/* Event Details Modal */}
            <EventDetailsModal
                event={activeEvent}
                onClose={() => setActiveEvent(null)}
                onViewParticipants={handleViewParticipants}
                onEdit={activeEvent && activeEvent.organiser_id === userId ? handleEditEvent : null}
            />

            {/* Participant Management Modal */}
            {activeEventParticipants !== null && (
                <div className="event-modal-backdrop" onMouseDown={(e) => {
                    if (e.target === e.currentTarget) setActiveEventParticipants(null);
                }}>
                    <section className="event-modal" style={{ maxWidth: 780 }}>
                        <button
                            className="event-modal-close"
                            type="button"
                            onClick={() => setActiveEventParticipants(null)}
                            aria-label="Close participant modal"
                        >
                            <X size={18} />
                        </button>

                        <span className="section-tag">Roster & Check-ins</span>
                        <h2 style={{ fontSize: '1.5rem', margin: '4px 0 16px' }}>{activeEventTitle}</h2>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                                Total Registrations: <strong style={{ color: 'var(--text-primary)' }}>{activeEventParticipants.length}</strong>
                            </span>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                <div className="search-bar" style={{ maxWidth: 240 }}>
                                    <Search size={16} />
                                    <input
                                        type="text"
                                        placeholder="Search name, reg no, ticket..."
                                        value={participantSearch}
                                        onChange={(e) => setParticipantSearch(e.target.value)}
                                        style={{ height: 38, paddingLeft: 38, fontSize: '0.85rem' }}
                                    />
                                </div>

                                <button
                                    type="button"
                                    className="button button-outline"
                                    onClick={handleExportCSV}
                                    disabled={activeEventParticipants.length === 0}
                                    style={{
                                        height: 38,
                                        padding: '0 14px',
                                        fontSize: '0.85rem',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 6
                                    }}
                                    title="Export attendees as CSV"
                                >
                                    <Download size={15} />
                                    <span>Export Attendees</span>
                                </button>
                            </div>
                        </div>

                        {activeEventParticipants.length === 0 ? (
                            <div className="glass-card" style={{ padding: 32, textAlign: 'center' }}>
                                <Users size={32} color="var(--text-muted)" style={{ margin: '0 auto 8px' }} />
                                <p>No participants have registered for this event yet.</p>
                            </div>
                        ) : (
                            <div className="participant-table-wrapper">
                                <table className="participant-table">
                                    <thead>
                                        <tr>
                                            <th>Attendee</th>
                                            <th>Department & Year</th>
                                            <th>Reg. No.</th>
                                            <th>Phone</th>
                                            <th>Payment</th>
                                            <th>Ticket & Check-In</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredParticipants.map((p, idx) => (
                                            <tr key={p.id || idx}>
                                                <td>
                                                    <strong>{p.name}</strong>
                                                    <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)' }}>{p.email}</span>
                                                </td>
                                                <td>{p.department} ({p.year})</td>
                                                <td>{p.register_number}</td>
                                                <td>{p.phone}</td>
                                                <td>
                                                    <span style={{
                                                        fontWeight: 600,
                                                        color: p.payment_status === 'completed' && p.amount_paid > 0
                                                            ? '#fbbf24'
                                                            : p.payment_status === 'pending'
                                                                ? '#fbbf24'
                                                                : p.payment_status === 'failed'
                                                                    ? '#f87171'
                                                                    : '#4ade80'
                                                    }}>
                                                        {p.amount_paid > 0
                                                            ? `${formatRupees(p.amount_paid)} (${p.payment_status === 'completed' ? 'Verified' : p.payment_status === 'pending' ? 'Pending UTR' : 'Rejected'})`
                                                            : 'Free'}
                                                    </span>
                                                    {p.payment_id && p.payment_id !== 'N/A' && (
                                                        <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                                                            UTR: {p.payment_id}
                                                        </span>
                                                    )}
                                                    {p.payment_proof_url && (
                                                        <button
                                                            type="button"
                                                            className="button button-outline"
                                                            onClick={() => handleViewProof(p)}
                                                            style={{ padding: '2px 8px', fontSize: '0.7rem', marginTop: 4 }}
                                                        >
                                                            <Eye size={11} />
                                                            <span>Proof</span>
                                                        </button>
                                                    )}
                                                </td>
                                                <td>
                                                    {p.payment_status === 'pending' ? (
                                                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                                            <button
                                                                type="button"
                                                                className="button button-outline"
                                                                onClick={() => handleVerifyUtr(p, 'completed')}
                                                                style={{ padding: '4px 10px', fontSize: '0.74rem', borderColor: 'rgba(34, 197, 94, 0.5)', color: '#4ade80' }}
                                                            >
                                                                <Check size={12} />
                                                                <span>Approve</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="button button-outline"
                                                                onClick={() => handleVerifyUtr(p, 'failed')}
                                                                style={{ padding: '4px 10px', fontSize: '0.74rem', borderColor: 'rgba(239, 68, 68, 0.5)', color: '#f87171' }}
                                                            >
                                                                <Ban size={12} />
                                                                <span>Reject</span>
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <span style={{ display: 'block', fontFamily: 'monospace', fontSize: '0.78rem', marginBottom: 4 }}>
                                                                {p.ticket_code}
                                                            </span>
                                                            {String(p.status || 'active').toLowerCase() !== 'cancelled' && p.payment_status !== 'failed' && (
                                                                <button
                                                                    type="button"
                                                                    className="button button-outline"
                                                                    onClick={() => handleToggleCheckIn(p)}
                                                                    style={{
                                                                        padding: '4px 10px',
                                                                        fontSize: '0.74rem',
                                                                        borderColor: p.checked_in_at ? 'rgba(34, 197, 94, 0.5)' : 'var(--border)',
                                                                        color: p.checked_in_at ? '#4ade80' : 'var(--text-primary)'
                                                                    }}
                                                                >
                                                                    <CheckCircle2 size={12} />
                                                                    <span>{p.checked_in_at ? 'Checked In' : 'Check In'}</span>
                                                                </button>
                                                            )}
                                                        </>
                                                    )}
                                                </td>
                                                <td>
                                                    <span style={{
                                                        fontSize: '0.74rem',
                                                        fontWeight: 700,
                                                        padding: '3px 8px',
                                                        borderRadius: '9999px',
                                                        background: String(p.status || 'active').toLowerCase() === 'cancelled' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(34, 197, 94, 0.2)',
                                                        color: String(p.status || 'active').toLowerCase() === 'cancelled' ? '#f87171' : '#4ade80',
                                                        border: '1px solid currentColor'
                                                    }}>
                                                        {(p.status || 'active').toUpperCase()}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <div className="event-modal-actions" style={{ marginTop: 20 }}>
                            <button
                                className="button button-secondary"
                                type="button"
                                onClick={() => setActiveEventParticipants(null)}
                            >
                                Close Roster
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}

export default OrganiserDashboard;
