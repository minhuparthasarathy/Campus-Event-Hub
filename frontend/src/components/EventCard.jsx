import React from 'react';
import { Calendar, MapPin, Award, Tag, ArrowRight } from 'lucide-react';
import { getEventImage } from '../utils/eventImages';
import { isCertificateProvided } from '../utils/eventCertificates';
import { formatEventPrice, formatEventRevenue, isPaidEvent } from '../utils/eventRevenue';

function formatEventDate(date) {
    if (!date) return 'Date to be announced';
    return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });
}

function EventCard({ event, onView, organizerView = false, isRegistered = false, paymentStatus = null, isOwnEvent = false }) {
    if (!event) return null;
    const paid = isPaidEvent(event);
    const eventStatus = String(event.status || 'published').toLowerCase();
    const isPendingUtr = isRegistered && paymentStatus === 'pending';
    const isRejectedUtr = isRegistered && paymentStatus === 'failed';

    return (
        <article className="event-card">
            <div className="event-card-image">
                <img
                    src={getEventImage(event)}
                    alt={`${event.title || 'Event'} banner`}
                    loading="lazy"
                />
                {(isRegistered || isOwnEvent || (organizerView && eventStatus !== 'published')) && (
                    <div className="event-card-status-badges">
                        {isPendingUtr && (
                            <span className="event-badge" style={{ background: 'rgba(251, 191, 36, 0.25)', color: '#fbbf24', borderColor: 'rgba(251, 191, 36, 0.5)' }}>
                                ⏳ Pending Verification
                            </span>
                        )}
                        {isRejectedUtr && (
                            <span className="event-badge" style={{ background: 'rgba(239, 68, 68, 0.25)', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.5)' }}>
                                ✗ UTR Rejected
                            </span>
                        )}
                        {isRegistered && !isPendingUtr && !isRejectedUtr && <span className="event-registered-badge">✓ Registered</span>}
                        {isOwnEvent && <span className="event-own-badge">Organizer</span>}
                        {organizerView && eventStatus === 'draft' && (
                            <span className="event-badge" style={{ background: 'rgba(251, 191, 36, 0.2)', color: '#fbbf24' }}>Draft</span>
                        )}
                        {organizerView && eventStatus === 'cancelled' && (
                            <span className="event-badge" style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#f87171' }}>Cancelled</span>
                        )}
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
                    <span
                        className="event-badge"
                        style={{
                            color: paid ? '#fbbf24' : '#4ade80',
                            borderColor: paid ? 'rgba(251, 191, 36, 0.35)' : 'rgba(34, 197, 94, 0.3)'
                        }}
                    >
                        {formatEventPrice(event)}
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
                        <span>{paid ? 'Revenue:' : 'Access:'}</span>
                        <strong style={{ color: paid ? '#fbbf24' : '#4ade80' }}>
                            {paid ? formatEventRevenue(event) : 'Free'}
                        </strong>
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
