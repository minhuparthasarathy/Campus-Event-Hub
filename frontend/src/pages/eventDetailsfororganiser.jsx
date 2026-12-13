import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Pencil, Calendar, Clock, MapPin, AlertCircle, Award, ShieldCheck, ArrowLeft } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { getEventImage } from '../utils/eventImages';
import { isCertificateProvided } from '../utils/eventCertificates';
import { formatEventPrice, formatEventRevenue, isPaidEvent } from '../utils/eventRevenue';

function EventDetailsfororganiser() {
    const navigate = useNavigate();
    const location = useLocation();

    // Read event ID from query parameters
    const queryParams = new URLSearchParams(location.search);
    const eventId = queryParams.get('id');

    const [event, setEvent] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!eventId) {
            alert("No event ID provided.");
            navigate('/organiserDashboard');
            return;
        }

        const fetchEventDetails = async () => {
            try {
                const { data: eventData, error: eventError } = await supabase
                    .from('events')
                    .select('*')
                    .eq('id', eventId)
                    .single();

                if (eventError || !eventData) {
                    throw new Error("Event not found or failed to fetch event details.");
                }

                setEvent(eventData);
            } catch (err) {
                alert("Error loading event: " + err.message);
                navigate('/organiserDashboard');
            } finally {
                setLoading(false);
            }
        };

        fetchEventDetails();
    }, [eventId, navigate]);

    if (loading) {
        return (
            <div className="dashboard-container" style={{ textAlign: 'center', padding: '60px 24px' }}>
                <p style={{ color: 'var(--text-secondary)' }}>Loading event analytics...</p>
            </div>
        );
    }

    if (!event) return null;

    const seatsRemaining = Math.max(0, (Number(event.max_participants) || 0) - (Number(event.current_registrations) || 0));
    const paid = isPaidEvent(event);

    return (
        <div className="dashboard-container" style={{ maxWidth: 960 }}>
            {/* Back Navigation & Action Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <Link to="/organiserDashboard" className="button button-outline" style={{ padding: '8px 18px', fontSize: '0.88rem' }}>
                    <ArrowLeft size={16} />
                    <span>Back to Cockpit</span>
                </Link>

                <button
                    className="button button-primary"
                    type="button"
                    onClick={() => navigate(`/editEvent?id=${event.id}`)}
                    style={{ padding: '8px 20px', fontSize: '0.88rem' }}
                >
                    <Pencil size={16} />
                    <span>Edit This Event</span>
                </button>
            </div>

            <article className="glass-card" style={{ overflow: 'hidden', padding: 0 }}>
                {/* Hero Banner */}
                <div style={{ width: '100%', height: 300, position: 'relative', overflow: 'hidden' }}>
                    <img
                        src={getEventImage(event)}
                        alt={`${event.title} banner`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <div style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(to top, rgba(22, 15, 44, 0.95) 0%, rgba(22, 15, 44, 0.3) 60%, transparent 100%)'
                    }} />

                    <div style={{ position: 'absolute', bottom: 24, left: 32, right: 32 }}>
                        <div className="event-badges" style={{ marginBottom: 10 }}>
                            <span className="event-badge">{event.category || 'General'}</span>
                            <span className="event-badge">{event.mode || 'Format TBA'}</span>
                            <span className="event-badge" style={{ color: paid ? '#fbbf24' : '#4ade80' }}>
                                {formatEventPrice(event)}
                            </span>
                            {isCertificateProvided(event) && (
                                <span className="event-badge certificate-provided-badge">
                                    <Award size={12} style={{ display: 'inline', marginRight: 4 }} />
                                    Certificate Provided
                                </span>
                            )}
                        </div>
                        <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.5rem)', margin: 0, color: '#FFFFFF' }}>{event.title}</h1>
                    </div>
                </div>

                <div style={{ padding: 32 }}>
                    {/* Revenue & Capacity Highlight Bar */}
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                        gap: 16,
                        background: 'rgba(33, 22, 55, 0.5)',
                        border: '1px solid var(--border)',
                        borderRadius: 14,
                        padding: '18px 24px',
                        marginBottom: 24
                    }}>
                        <div>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                                {paid ? 'Total Event Revenue' : 'Event Access'}
                            </span>
                            <strong style={{ fontSize: '1.4rem', color: paid ? '#fbbf24' : '#4ade80' }}>
                                {paid ? formatEventRevenue(event) : '100% Free'}
                            </strong>
                        </div>

                        <div>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                                Current Registrations
                            </span>
                            <strong style={{ fontSize: '1.4rem', color: 'var(--text-primary)' }}>
                                {event.current_registrations || 0} / {event.max_participants || '∞'}
                            </strong>
                        </div>

                        <div>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                                Available Seats
                            </span>
                            <strong style={{ fontSize: '1.4rem', color: seatsRemaining <= 5 && seatsRemaining > 0 ? '#fbbf24' : seatsRemaining === 0 ? '#ef4444' : 'var(--text-primary)' }}>
                                {seatsRemaining}
                            </strong>
                        </div>
                    </div>

                    <dl className="event-detail-list">
                        <div>
                            <dt><Calendar size={13} style={{ display: 'inline', marginRight: 4 }} /> Event Date</dt>
                            <dd>{event.date || 'TBA'}</dd>
                        </div>
                        <div>
                            <dt><Clock size={13} style={{ display: 'inline', marginRight: 4 }} /> Timing</dt>
                            <dd>{event.start_time || 'TBA'}{event.end_time ? ` - ${event.end_time}` : ''}</dd>
                        </div>
                        <div>
                            <dt><MapPin size={13} style={{ display: 'inline', marginRight: 4 }} /> Venue / Platform</dt>
                            <dd>{event.venue || 'TBA'}</dd>
                        </div>
                        <div>
                            <dt><AlertCircle size={13} style={{ display: 'inline', marginRight: 4 }} /> Registration Deadline</dt>
                            <dd>{event.registration_deadline || 'Open'}</dd>
                        </div>
                        <div style={{ gridColumn: 'span 2' }}>
                            <dt><ShieldCheck size={13} style={{ display: 'inline', marginRight: 4 }} /> Description & Instructions</dt>
                            <dd style={{ lineHeight: 1.7, marginTop: 6, whiteSpace: 'pre-line' }}>
                                {event.description || 'No description provided.'}
                            </dd>
                        </div>
                    </dl>
                </div>
            </article>
        </div>
    );
}

export default EventDetailsfororganiser;
