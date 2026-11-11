import { getEventImage } from '../utils/eventImages';
import { formatEventRevenue } from '../utils/eventRevenue';
import { isCertificateProvided } from '../utils/eventCertificates';

function formatEventDate(date) {
    if (!date) return 'Date to be announced';
    return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });
}

function EventCard({ event, onView, organizerView = false, isRegistered = false, isOwnEvent = false }) {
    const isPaid = event.type === 'paid' && Number(event.price) > 0;

    return (
        <article className="event-card">
            <div className="event-card-image">
                <img
                    src={getEventImage(event)}
                    alt={`${event.title} banner`}
                />
                {(isRegistered || isOwnEvent) && (
                    <div className="event-card-status-badges">
                        {isRegistered && <span className="event-registered-badge">Registered</span>}
                        {isOwnEvent && <span className="event-own-badge">My Event</span>}
                    </div>
                )}
                <time className="event-date" dateTime={event.date || undefined}>
                    {formatEventDate(event.date)}
                </time>
            </div>
            <div className="event-card-content">
                <div className="event-badges">
                    <span className="event-badge">{event.category || 'General'}</span>
                    <span className="event-badge">{event.mode || 'Format TBA'}</span>
                    <span className="event-badge">
                        {isPaid ? `Rs. ${event.price}` : 'Free'}
                    </span>
                    {isCertificateProvided(event) && (
                        <span className="event-badge certificate-provided-badge">Certificate Provided</span>
                    )}
                </div>
                <h3>{event.title}</h3>
                {organizerView && (
                    <span className="event-card-revenue">
                        Revenue: {formatEventRevenue(event)}
                    </span>
                )}
                <button className="button button-primary event-view-button" type="button" onClick={onView}>
                    View Event
                </button>
            </div>
        </article>
    );
}

export default EventCard;
