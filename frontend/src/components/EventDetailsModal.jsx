import { Pencil, X, Calendar, Clock, MapPin, User, AlertCircle, Users, ShieldCheck, Ticket, Award } from 'lucide-react';
import { getEventImage } from '../utils/eventImages';
import { isCertificateProvided } from '../utils/eventCertificates';
import { formatEventPrice, formatEventRevenue, isPaidEvent } from '../utils/eventRevenue';

function EventDetailsModal({
    event,
    registration,
    onClose,
    onRegister,
    onWithdraw,
    onViewTicket,
    onViewCertificate,
    onViewParticipants,
    onEdit,
    isRegistered,
    registrationBlocked
}) {
    if (!event) return null;
    const seatsRemaining = Math.max(0, (Number(event.max_participants) || 0) - (Number(event.current_registrations) || 0));
    const paid = isPaidEvent(event);

    return (
        <div className="event-modal-backdrop" onMouseDown={(click) => {
            if (click.target === click.currentTarget) onClose();
        }}>
            <section
                className="event-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="event-modal-title"
            >
                <button className="event-modal-close" type="button" onClick={onClose} aria-label="Close event details">
                    <X aria-hidden="true" size={18} />
                </button>

                <img className="event-modal-image" src={getEventImage(event)} alt={`${event.title} banner`} />

                <div className="event-modal-heading">
                    <div>
                        <div className="event-badges" style={{ marginBottom: 8 }}>
                            <span className="event-badge">{event.category || 'General'}</span>
                            <span className="event-badge">{event.mode || 'Format TBA'}</span>
                            <span className="event-badge" style={{ color: paid ? '#fbbf24' : '#4ade80' }}>
                                {formatEventPrice(event)}
                            </span>
                            {isCertificateProvided(event) && (
                                <span className="event-badge certificate-provided-badge">Certificate Provided</span>
                            )}
                        </div>
                        <h2 id="event-modal-title">{event.title}</h2>
                    </div>

                    {onEdit && (
                        <button
                            className="button button-secondary event-edit-button"
                            type="button"
                            onClick={() => onEdit(event)}
                            aria-label={`Edit ${event.title}`}
                            title="Edit event"
                            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                        >
                            <Pencil aria-hidden="true" size={16} />
                            <span>Edit</span>
                        </button>
                    )}
                </div>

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
                        <dt><MapPin size={13} style={{ display: 'inline', marginRight: 4 }} /> Venue / Link</dt>
                        <dd>{event.venue || 'To be announced'}</dd>
                    </div>
                    <div>
                        <dt><User size={13} style={{ display: 'inline', marginRight: 4 }} /> Organiser</dt>
                        <dd>{event.organiser_name || 'Campus Organiser'}</dd>
                    </div>
                    <div>
                        <dt><AlertCircle size={13} style={{ display: 'inline', marginRight: 4 }} /> Registration Deadline</dt>
                        <dd>{event.registration_deadline || 'Open until start'}</dd>
                    </div>
                    <div>
                        <dt><Users size={13} style={{ display: 'inline', marginRight: 4 }} /> Remaining Seats</dt>
                        <dd style={{ color: seatsRemaining <= 5 && seatsRemaining > 0 ? '#fbbf24' : seatsRemaining === 0 ? '#ef4444' : 'var(--text-primary)' }}>
                            {seatsRemaining} {seatsRemaining === 1 ? 'seat left' : 'seats remaining'}
                        </dd>
                    </div>
                    <div>
                        <dt><ShieldCheck size={13} style={{ display: 'inline', marginRight: 4 }} /> About this event</dt>
                        <dd style={{ lineHeight: 1.6, whiteSpace: 'pre-line' }}>{event.description || 'Event details will be announced soon.'}</dd>
                    </div>
                </dl>

                <div className="event-modal-actions" style={{ flexWrap: 'wrap', gap: 10 }}>
                    {onRegister && (isRegistered ? (
                        registration?.payment_status === 'pending' ? (
                            <>
                                <span style={{ marginRight: 'auto', fontSize: '0.86rem', color: '#fbbf24', fontWeight: 600 }}>
                                    ⏳ UTR ({registration.payment_id}) pending POC verification
                                </span>
                                <button className="button button-secondary" type="button" onClick={() => onWithdraw(event.id)}>
                                    Withdraw registration
                                </button>
                            </>
                        ) : registration?.payment_status === 'failed' ? (
                            <>
                                <span style={{ marginRight: 'auto', fontSize: '0.86rem', color: '#f87171', fontWeight: 600 }}>
                                    ✗ UTR ({registration.payment_id}) was rejected
                                </span>
                                <button className="button button-primary" type="button" onClick={() => onWithdraw(event.id)}>
                                    Withdraw & Retry
                                </button>
                            </>
                        ) : (
                            <>
                                {onViewTicket && registration && (
                                    <button
                                        className="button button-primary"
                                        type="button"
                                        onClick={() => onViewTicket(event, registration)}
                                    >
                                        <Ticket size={16} />
                                        <span>View Entry Pass</span>
                                    </button>
                                )}
                                {onViewCertificate && registration && isCertificateProvided(event) && (
                                    <button
                                        className="button button-outline"
                                        type="button"
                                        onClick={() => onViewCertificate(event, registration)}
                                    >
                                        <Award size={16} />
                                        <span>Certificate</span>
                                    </button>
                                )}
                                {(!paid || registration?.order_id) && (
                                    <button className="button button-secondary" type="button" onClick={() => onWithdraw(event.id)}>
                                        {paid ? 'Withdraw & Refund' : 'Withdraw registration'}
                                    </button>
                                )}
                            </>
                        )
                    ) : (
                        <button
                            className="button button-primary"
                            type="button"
                            onClick={() => onRegister(event)}
                            disabled={registrationBlocked}
                        >
                            {registrationBlocked
                                ? 'Registration Closed'
                                : paid
                                    ? `Pay ${formatEventPrice(event)} & Register`
                                    : 'Register Now'}
                        </button>
                    ))}

                    {onViewParticipants && (
                        <>
                            <span className="event-revenue-indicator" style={{ marginRight: 'auto', fontSize: '0.9rem', color: paid ? '#fbbf24' : '#4ade80', fontWeight: 600 }}>
                                {paid ? `Revenue: ${formatEventRevenue(event)}` : 'Free Event'}
                            </span>
                            <button className="button button-primary" type="button" onClick={() => onViewParticipants(event)}>
                                View participants
                            </button>
                        </>
                    )}

                    <button className="button button-secondary" type="button" onClick={onClose}>Close</button>
                </div>
            </section>
        </div>
    );
}

export default EventDetailsModal;
