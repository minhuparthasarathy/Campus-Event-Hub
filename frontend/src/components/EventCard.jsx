import React from 'react';
import { Calendar, MapPin, Award, Tag, ArrowRight } from 'lucide-react';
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
    if (!event) return null;
    const isPaid = event.type === 'paid' && Number(event.price) > 0;

    return (
        <article className="event-card">
            <div className="event-card-image">
                <img
                    src={getEventImage(event)}
                    alt={`${event.title || 'Event'} banner`}
                    loading="lazy"
                />
                {(isRegistered || isOwnEvent) && (
                    <div className="event-card-status-badges">
                        {isRegistered && <span className="event-registered-badge">✓ Registered</span>}
                        {isOwnEvent && <span className="event-own-badge">Organizer</span>}
                    </div>
                )}
                <time className="event-date" dateTime={event.date || undefined}>
                    <Calendar size={13} style={{ display: 'inline', marginRight: 4, verticalAlign: -1 }} />
                    {formatEventDate(event.date)}
                </time>
            </div>

            <div className="event-card-content">
                <div className="event-badges">
                    <span className="event-badge">
                        <Tag size={11} style={{ display: 'inline', marginRight: 4, verticalAlign: -1 }} />
                        {event.category || 'General'}
                    </span>
                    <span className="event-badge">
                        <MapPin size={11} style={{ display: 'inline', marginRight: 4, verticalAlign: -1 }} />
                        {event.mode || 'Format TBA'}
                    </span>
                    <span className="event-badge" style={{ color: isPaid ? 'var(--text-primary)' : '#4ade80', borderColor: isPaid ? 'var(--border)' : 'rgba(34, 197, 94, 0.3)' }}>
                        {isPaid ? `Rs. ${event.price}` : 'Free'}
                    </span>
                    {isCertificateProvided(event) && (
                        <span className="event-badge certificate-provided-badge">
                            <Award size={11} style={{ display: 'inline', marginRight: 4, verticalAlign: -1 }} />
                            Certificate
                        </span>
                    )}
                </div>

                <h3>{event.title}</h3>

                {organizerView && (
                    <div className="event-card-revenue" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span>Revenue:</span>
                        <strong style={{ color: '#4ade80' }}>{formatEventRevenue(event)}</strong>
                    </div>
                )}

                <button className="button button-primary event-view-button" type="button" onClick={onView}>
                    <span>View Event</span>
                    <ArrowRight size={16} />
                </button>
            </div>
        </article>
    );
}

export default React.memo(EventCard);
