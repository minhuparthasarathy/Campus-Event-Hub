import { X, Award, Printer } from 'lucide-react';

function CertificateModal({ event, registration, studentName, onClose }) {
    if (!event || !registration) return null;

    const ticketCode = registration.ticket_code
        || String(registration.id || event.id).replace(/-/g, '').slice(0, 8).toUpperCase();
    const certificateId = `CERT-${ticketCode}`;

    const handlePrint = () => {
        window.print();
    };

    return (
        <div className="event-modal-backdrop" onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
        }}>
            <section className="event-modal" style={{ maxWidth: 680 }} role="dialog" aria-modal="true" aria-labelledby="certificate-modal-title">
                <button className="event-modal-close" type="button" onClick={onClose} aria-label="Close certificate modal">
                    <X size={18} />
                </button>

                <div style={{
                    border: '2px solid rgba(168, 85, 247, 0.5)',
                    borderRadius: 16,
                    padding: '36px 28px',
                    textAlign: 'center',
                    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.08), rgba(236, 72, 153, 0.06))',
                    marginBottom: 20
                }}>
                    <Award size={44} color="#fbbf24" style={{ margin: '0 auto 12px' }} />
                    <span className="section-tag" style={{ marginBottom: 10 }}>Certificate of Participation</span>
                    <h2 id="certificate-modal-title" style={{ fontSize: '1.8rem', margin: '10px 0 8px' }}>
                        {studentName || 'Campus Scholar'}
                    </h2>
                    <p style={{ color: 'var(--text-secondary)', maxWidth: 480, margin: '0 auto 16px', lineHeight: 1.6 }}>
                        has successfully participated in <strong style={{ color: 'var(--text-primary)' }}>{event.title}</strong> ({event.category || 'Campus Event'}) organised by <strong style={{ color: 'var(--text-primary)' }}>{event.organiser_name || 'Campus Event Hub'}</strong> on <strong style={{ color: 'var(--text-primary)' }}>{event.date}</strong>.
                    </p>

                    <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 12,
                        paddingTop: 16,
                        marginTop: 20,
                        borderTop: '1px solid var(--border)',
                        fontSize: '0.82rem',
                        color: 'var(--text-muted)'
                    }}>
                        <span>Certificate ID: <strong style={{ color: 'var(--text-primary)', fontFamily: 'monospace' }}>{certificateId}</strong></span>
                        <span>Verified by Campus Event Hub</span>
                    </div>
                </div>

                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                    <button type="button" className="button button-primary" onClick={handlePrint}>
                        <Printer size={16} />
                        <span>Print / Save PDF</span>
                    </button>
                    <button type="button" className="button button-secondary" onClick={onClose}>
                        Close
                    </button>
                </div>
            </section>
        </div>
    );
}

export default CertificateModal;
