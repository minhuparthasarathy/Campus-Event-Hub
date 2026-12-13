import { useEffect, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Calendar, Clock, MapPin, User, AlertCircle, Users, Award, ShieldCheck, ArrowLeft, ArrowRight } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { getEventImage } from '../utils/eventImages';
import { isCertificateProvided } from '../utils/eventCertificates';
import { formatEventPrice, isPaidEvent } from '../utils/eventRevenue';

function EventDetailsforstudent() {
    const location = useLocation();
    const navigate = useNavigate();
    const eventId = new URLSearchParams(location.search).get('id');
    const [event, setEvent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchEvent = async () => {
            if (!eventId) {
                setError('No event was selected.');
                setLoading(false);
                return;
            }

            try {
                const { data, error: fetchError } = await supabase
                    .from('events')
                    .select('*')
                    .eq('id', eventId)
                    .single();

                if (fetchError || !data) {
                    throw fetchError || new Error('Event not found.');
                }
                setEvent(data);
            } catch (fetchError) {
                console.error('Failed to load event details:', fetchError.message);
                setError('Unable to load this event. It may have been removed.');
            } finally {
                setLoading(false);
            }
        };

        fetchEvent();
    }, [eventId]);

    if (loading) {
        return (
            <div className="dashboard-container" style={{ textAlign: 'center', padding: '60px 24px' }}>
                <p style={{ color: 'var(--text-secondary)' }}>Loading event details...</p>
            </div>
        );
    }

    if (error || !event) {
        return (
            <div className="dashboard-container" style={{ textAlign: 'center', padding: '60px 24px' }}>
                <div className="glass-card" style={{ maxWidth: 500, margin: '0 auto', padding: 40 }}>
                    <AlertCircle size={40} color="var(--accent-magenta)" style={{ margin: '0 auto 16px' }} />
                    <h2 style={{ marginBottom: 12 }}>{error || 'Event Unavailable'}</h2>
                    <p style={{ marginBottom: 24 }}>The event you're looking for might have concluded or is no longer listed.</p>
                    <button className="button button-primary" onClick={() => navigate('/studentDashboard')}>
                        Return to Events
                    </button>
                </div>
            </div>
        );
    }

    const seatsRemaining = Math.max(0, (Number(event.max_participants) || 0) - (Number(event.current_registrations) || 0));
    const paid = isPaidEvent(event);

    return (
        <div className="dashboard-container" style={{ maxWidth: 960 }}>
            {/* Back Navigation */}
            <div style={{ marginBottom: 20 }}>
                <Link to="/studentDashboard" className="button button-outline" style={{ padding: '8px 18px', fontSize: '0.88rem' }}>
                    <ArrowLeft size={16} />
                    <span>Back to Dashboard</span>
                </Link>
            </div>

            <article className="glass-card" style={{ overflow: 'hidden', padding: 0 }}>
                {/* Hero Banner Image */}
                <div style={{ width: '100%', height: 320, position: 'relative', overflow: 'hidden' }}>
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

                {/* Event Details Content */}
                <div style={{ padding: '32px' }}>
                    <dl className="event-detail-list">
                        <div>
                            <dt><Calendar size={13} style={{ display: 'inline', marginRight: 4 }} /> Date</dt>
                            <dd>{event.date || 'To be announced'}</dd>
                        </div>
                        <div>
                            <dt><Clock size={13} style={{ display: 'inline', marginRight: 4 }} /> Time</dt>
                            <dd>{event.start_time || 'TBA'}{event.end_time ? ` - ${event.end_time}` : ''}</dd>
                        </div>
                        <div>
                            <dt><MapPin size={13} style={{ display: 'inline', marginRight: 4 }} /> Venue / Platform</dt>
                            <dd>{event.venue || 'To be announced'}</dd>
                        </div>
                        <div>
                            <dt><User size={13} style={{ display: 'inline', marginRight: 4 }} /> Organised By</dt>
                            <dd>{event.organiser_name || 'Campus Organiser'}</dd>
                        </div>
                        <div>
                            <dt><AlertCircle size={13} style={{ display: 'inline', marginRight: 4 }} /> Registration Deadline</dt>
                            <dd>{event.registration_deadline || 'Open until start'}</dd>
                        </div>
                        <div>
                            <dt><Users size={13} style={{ display: 'inline', marginRight: 4 }} /> Seat Capacity</dt>
                            <dd style={{ color: seatsRemaining <= 5 && seatsRemaining > 0 ? '#fbbf24' : seatsRemaining === 0 ? '#ef4444' : 'var(--text-primary)' }}>
                                {seatsRemaining} remaining of {event.max_participants || 'unlimited'}
                            </dd>
                        </div>
                        <div style={{ gridColumn: 'span 2' }}>
                            <dt><ShieldCheck size={13} style={{ display: 'inline', marginRight: 4 }} /> Full Event Description</dt>
                            <dd style={{ lineHeight: 1.7, marginTop: 6, whiteSpace: 'pre-line' }}>
                                {event.description || 'Detailed agenda and materials will be provided to registered attendees.'}
                            </dd>
                        </div>
                    </dl>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 14, marginTop: 32 }}>
                        <button
                            type="button"
                            className="button button-primary"
                            style={{ padding: '14px 36px' }}
                            onClick={() => navigate('/studentDashboard')}
                        >
                            <span>Register via Student Dashboard</span>
                            <ArrowRight size={18} />
                        </button>
                    </div>
                </div>
            </article>
        </div>
    );
}

export default EventDetailsforstudent;
