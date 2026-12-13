import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, QrCode, Copy, Check, ExternalLink, Upload, AlertCircle, ShieldCheck } from 'lucide-react';
import { buildUpiPaymentUri, submitDirectUpiRegistration } from '../utils/eventPayments';
import { formatRupees } from '../utils/eventRevenue';

function UpiPaymentModal({ event, userId, registeredEventIds, supabaseClient, onClose, onSuccess }) {
    const [qrDataUrl, setQrDataUrl] = useState('');
    const [utr, setUtr] = useState('');
    const [proofFile, setProofFile] = useState(null);
    const [copied, setCopied] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    const pocUpi = event?.poc_upi_id || '';
    const pocName = event?.poc_name || event?.organiser_name || 'Event POC';
    const upiUri = pocUpi
        ? buildUpiPaymentUri({
            upiId: pocUpi,
            payeeName: pocName,
            amount: event.price,
            note: event.title
        })
        : '';

    useEffect(() => {
        if (!upiUri) return undefined;
        let isActive = true;

        QRCode.toDataURL(upiUri, {
            width: 240,
            margin: 2,
            color: {
                dark: '#160f2c',
                light: '#ffffff'
            }
        }).then((url) => {
            if (isActive) setQrDataUrl(url);
        }).catch((err) => {
            console.error('UPI QR generation error:', err);
        });

        return () => {
            isActive = false;
        };
    }, [upiUri]);

    if (!event) return null;

    const handleCopyUpi = async () => {
        if (!pocUpi || !navigator?.clipboard) return;
        try {
            await navigator.clipboard.writeText(pocUpi);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Ignore clipboard permission errors
        }
    };

    const handleSubmitUtr = async (e) => {
        e.preventDefault();
        if (submitting) return;
        setErrorMessage('');
        setSubmitting(true);

        try {
            const result = await submitDirectUpiRegistration(supabaseClient, {
                event,
                userId,
                utrNumber: utr,
                proofFile,
                registeredEventIds
            });

            if (!result.ok) {
                setErrorMessage(result.error?.message || `Unable to submit registration (${result.reason}).`);
                return;
            }

            onSuccess(result);
        } catch (err) {
            setErrorMessage(err?.message || 'Unexpected error submitting payment verification.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="event-modal-backdrop" onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
        }}>
            <section className="event-modal" style={{ maxWidth: 520 }} role="dialog" aria-modal="true" aria-labelledby="upi-modal-title">
                <button className="event-modal-close" type="button" onClick={onClose} aria-label="Close UPI payment modal">
                    <X size={18} />
                </button>

                <span className="section-tag" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                    <QrCode size={14} />
                    <span>Direct UPI Payment to Event POC</span>
                </span>

                <h2 id="upi-modal-title" style={{ margin: '4px 0 6px', fontSize: '1.35rem' }}>{event.title}</h2>
                <p style={{ margin: '0 0 18px', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    Scan & pay <strong style={{ color: '#fbbf24' }}>{formatRupees(event.price)}</strong> directly to <strong>{pocName}</strong> using any UPI app, then enter your 12-digit Transaction ID (UTR) below.
                </p>

                {!pocUpi ? (
                    <div className="form-feedback form-feedback--error" style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
                        <AlertCircle size={18} />
                        <span>This event does not have a POC UPI ID configured yet. Please contact the organiser ({event.contact_email}).</span>
                    </div>
                ) : (
                    <>
                        <div style={{ textAlign: 'center', marginBottom: 16 }}>
                            <div style={{
                                background: '#ffffff',
                                padding: 14,
                                borderRadius: 16,
                                display: 'inline-block',
                                boxShadow: '0 10px 30px rgba(0,0,0,0.25)'
                            }}>
                                {qrDataUrl ? (
                                    <img src={qrDataUrl} alt={`UPI QR for ${pocUpi}`} style={{ width: 200, height: 200, display: 'block' }} />
                                ) : (
                                    <div style={{ width: 200, height: 200, display: 'grid', placeItems: 'center', color: '#160f2c' }}>
                                        Generating UPI QR...
                                    </div>
                                )}
                            </div>

                            <div style={{
                                marginTop: 12,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 8,
                                flexWrap: 'wrap'
                            }}>
                                <code style={{
                                    padding: '6px 12px',
                                    borderRadius: 8,
                                    background: 'rgba(255,255,255,0.06)',
                                    border: '1px solid var(--border)',
                                    fontSize: '0.88rem'
                                }}>
                                    {pocUpi}
                                </code>
                                <button
                                    type="button"
                                    className="button button-outline"
                                    onClick={handleCopyUpi}
                                    style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                                >
                                    {copied ? <Check size={14} /> : <Copy size={14} />}
                                    <span>{copied ? 'Copied' : 'Copy UPI'}</span>
                                </button>
                                <a
                                    href={upiUri}
                                    className="button button-outline"
                                    style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                                >
                                    <ExternalLink size={14} />
                                    <span>Open UPI App</span>
                                </a>
                            </div>
                        </div>

                        {errorMessage && (
                            <div className="form-feedback form-feedback--error" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
                                <AlertCircle size={18} />
                                <span>{errorMessage}</span>
                            </div>
                        )}

                        <form onSubmit={handleSubmitUtr}>
                            <div className="form-group">
                                <label><span>*</span>UPI Transaction ID / UTR Number</label>
                                <input
                                    type="text"
                                    placeholder="e.g. 432198765432 (12-digit UTR from GPay / PhonePe / Paytm)"
                                    required
                                    value={utr}
                                    onChange={(e) => setUtr(e.target.value)}
                                />
                            </div>

                            <div className="form-group">
                                <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                    <Upload size={14} />
                                    <span>Payment Screenshot (Optional)</span>
                                </label>
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                                />
                            </div>

                            <div style={{
                                fontSize: '0.8rem',
                                color: 'var(--text-muted)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                marginBottom: 16
                            }}>
                                <ShieldCheck size={15} color="#4ade80" />
                                <span>Your QR Entry Pass unlocks as soon as the event POC verifies this UTR.</span>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                                <button type="button" className="button button-secondary" onClick={onClose}>
                                    Cancel
                                </button>
                                <button type="submit" className="button button-primary" disabled={submitting}>
                                    {submitting ? 'Submitting...' : 'Submit Payment & Register'}
                                </button>
                            </div>
                        </form>
                    </>
                )}
            </section>
        </div>
    );
}

export default UpiPaymentModal;
