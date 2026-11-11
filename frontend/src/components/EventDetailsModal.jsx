import { Pencil, X } from 'lucide-react';
import { getEventImage } from '../utils/eventImages';
import { calculateEventRevenue } from '../utils/eventRevenue';
import { isCertificateProvided } from '../utils/eventCertificates';

function EventDetailsModal({
    event,
    onClose,
    onRegister,
    onWithdraw,
    onViewParticipants,
    onEdit,
    isRegistered,
    registrationBlocked
}) {
    if (!event) return null;
    const eventRevenue = calculateEventRevenue(event);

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
                    <X aria-hidden="true" size={20} />
                </button>
                <img className="event-modal-image" src={getEventImage(event)} alt={`${event.title} banner`} />
                <div className="event-modal-heading">
                    <h2 id="event-modal-title">{event.title}</h2>
                    {onEdit && (
                        <button
                            className="button button-secondary event-edit-button"
                            type="button"
                            onClick={() => onEdit(event)}
                            aria-label={`Edit ${event.title}`}
                            title="Edit event"
                        >
                            <Pencil aria-hidden="true" size={18} />
                            <span>Edit event</span>
                        </button>
                    )}
                </div>
                <div className="event-badges">
                    <span className="event-badge">{event.category || 'General'}</span>
                    <span className="event-badge">{event.mode || 'Format TBA'}</span>
                    <span className="event-badge">
                        {event.type === 'paid' && Number(event.price) > 0 ? `Rs. ${event.price}` : 'Free'}
                    </span>
                    {isCertificateProvided(event) && (
                        <span className="event-badge certificate-provided-badge">Certificate Provided</span>
                    )}
                </div>
                <dl className="event-detail-list">
                    <div><dt>Date</dt><dd>{event.date || 'To be announced'}</dd></div>
                    <div><dt>Time</dt><dd>{event.start_time || 'To be announced'}{event.end_time ? ` - ${event.end_time}` : ''}</dd></div>
                    <div><dt>Venue</dt><dd>{event.venue || 'To be announced'}</dd></div>
                    <div><dt>Organiser</dt><dd>{event.organiser_name || 'Campus organiser'}</dd></div>
                    <div><dt>Registration deadline</dt><dd>{event.registration_deadline || 'Not specified'}</dd></div>
                    <div><dt>Seats remaining</dt><dd>{Math.max(0, (Number(event.max_participants) || 0) - (Number(event.current_registrations) || 0))}</dd></div>
                    <div><dt>About this event</dt><dd>{event.description || 'Event details available soon.'}</dd></div>
                </dl>
                <div className="event-modal-actions">
                    {onRegister && (isRegistered ? (
                        <button className="button button-secondary" type="button" onClick={() => onWithdraw(event.id)}>
                            Withdraw registration
                        </button>
                    ) : (
                        <button
                            className="button button-primary"
                            type="button"
                            onClick={() => onRegister(event)}
                            disabled={registrationBlocked}
                        >
                            Register
                        </button>
                    ))}
                    {onViewParticipants && (
                        <>
                            <span className="event-revenue-indicator">
                                Revenue: {eventRevenue === null
                                    ? 'Free Event'
                                    : `Rs. ${eventRevenue.toLocaleString('en-IN')}`}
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
