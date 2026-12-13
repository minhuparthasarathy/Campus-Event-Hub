import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Ticket, Calendar, Clock, MapPin, Download, CheckCircle2 } from 'lucide-react';
import { formatRupees } from '../utils/eventRevenue';

function TicketPassModal({ event, registration, studentName, studentEmail, onClose }) {
    const [qrDataUrl, setQrDataUrl] = useState('');

    const ticketCode = registration?.ticket_code
        || `CEH-${String(registration?.id || event?.id || 'PASS').replace(/-/g, '').slice(0, 8).toUpperCase()}`;

    useEffect(() => {
        if (!event || !registration) return undefined;
        let isActive = true;

        const payload = JSON.stringify({
            ticket_code: ticketCode,
            event_id: event.id,
            student_id: registration.student_id
        });

        QRCode.toDataURL(payload, {
            width: 220,
            margin: 2,
            color: {
                dark: '#160f2c',
                light: '#ffffff'
            }
        }).then((url) => {
            if (isActive) setQrDataUrl(url);
        }).catch((err) => {
            console.error('QR generation error:', err);
        });

        return () => {
            isActive = false;
        };
    }, [event, registration, ticketCode]);

    if (!event || !registration) return null;

    const isPaid = registration.payment_status === 'completed' && Number(registration.amount_paid) > 0;
    const isCheckedIn = Boolean(registration.checked_in_at);

    const handleDownloadQr = () => {
        if (!qrDataUrl) return;
        const link = document.createElement('a');
        link.href = qrDataUrl;
        link.download = `${ticketCode}_ticket_qr.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="event-modal-backdrop" onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
        }}>
            <section className="event-modal" style={{ maxWidth: 480, textAlign: 'center' }} role="dialog" aria-modal="true" aria-labelledby="ticket-modal-title">
                <button className="event-modal-close" type="button" onClick={onClose} aria-label="Close ticket modal">
                    <X size={18} />
                </button>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 8 }} className="section-tag">
                    <Ticket size={14} />
                    <span>Official Entry Pass</span>
                </div>

                <h2 id="ticket-modal-title" style={{ margin: '4px 0 6px', fontSize: '1.4rem' }}>{event.title}</h2>
                <p style={{ margin: '0 0 18px', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    Present this QR code to the organiser at check-in.
                </p>

                <div style={{
                    background: '#ffffff',
                    padding: 14,
                    borderRadius: 16,
                    display: 'inline-block',
                    marginBottom: 14,
                    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.25)'
                }}>
                    {qrDataUrl ? (
                        <img src={qrDataUrl} alt={`QR Code for ${ticketCode}`} style={{ width: 196, height: 196, display: 'block' }} />
                    ) : (
                        <div style={{ width: 196, height: 196, display: 'grid', placeItems: 'center', color: '#160f2c' }}>
                            Generating QR...
                        </div>
                    )}
                </div>

                <div style={{
                    fontFamily: 'monospace',
                    fontSize: '1.15rem',
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                    color: 'var(--accent-magenta)',
                    marginBottom: 14
                }}>
                    {ticketCode}
                </div>

                <div style={{
                    textAlign: 'left',
                    padding: '14px 18px',
                    borderRadius: 12,
                    border: '1px solid var(--border)',
                    background: 'rgba(255,255,255,0.03)',
                    marginBottom: 18,
                    fontSize: '0.88rem',
                    display: 'grid',
                    gap: 8
                }}>
                    <div><strong>Attendee:</strong> {studentName || 'Student'} ({studentEmail})</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Calendar size={14} /> <span>{event.date}</span>
                        <Clock size={14} style={{ marginLeft: 8 }} /> <span>{event.start_time} - {event.end_time}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <MapPin size={14} /> <span>{event.venue}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                        <span>Pass Type: <strong style={{ color: isPaid ? '#fbbf24' : '#4ade80' }}>{isPaid ? `PAID (${formatRupees(registration.amount_paid)})` : 'FREE'}</strong></span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: isCheckedIn ? '#4ade80' : 'var(--text-muted)', fontWeight: 600 }}>
                            <CheckCircle2 size={14} />
                            {isCheckedIn ? 'Checked In' : 'Not Checked In'}
                        </span>
                    </div>
                </div>

                <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button type="button" className="button button-primary" onClick={handleDownloadQr} disabled={!qrDataUrl}>
                        <Download size={16} />
                        <span>Download QR</span>
                    </button>
                    <button type="button" className="button button-secondary" onClick={onClose}>
                        Close
                    </button>
                </div>
            </section>
        </div>
    );
}

export default TicketPassModal;
