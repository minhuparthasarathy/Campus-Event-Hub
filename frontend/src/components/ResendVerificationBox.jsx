import { useEffect, useState } from 'react';
import { RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { RESEND_COOLDOWN_SECONDS, resendSignupVerification } from '../utils/authVerification';

/**
 * Reusable inline control to resend a Supabase signup verification email with cooldown protection.
 */
function ResendVerificationBox({
    initialEmail = '',
    allowEmailEdit = false,
    buttonLabel = 'Resend Verification Email',
    initialCooldownSeconds = 0
}) {
    const [editableEmail, setEditableEmail] = useState(initialEmail);
    const [loading, setLoading] = useState(false);
    const [cooldown, setCooldown] = useState(initialCooldownSeconds);
    const [feedback, setFeedback] = useState(null);

    const activeEmail = allowEmailEdit ? editableEmail : initialEmail;

    useEffect(() => {
        if (cooldown <= 0) return undefined;
        const timer = window.setInterval(() => {
            setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);
        return () => window.clearInterval(timer);
    }, [cooldown]);

    const handleResend = async () => {
        if (loading || cooldown > 0) return;

        setLoading(true);
        setFeedback(null);

        const result = await resendSignupVerification(supabase, { email: activeEmail });

        if (result.ok) {
            setFeedback({ type: 'success', message: result.message });
            setCooldown(RESEND_COOLDOWN_SECONDS);
        } else {
            setFeedback({ type: 'error', message: result.error });
            if (result.rateLimited) {
                setCooldown(RESEND_COOLDOWN_SECONDS);
            }
        }

        setLoading(false);
    };

    return (
        <div className="resend-verification-box">
            {allowEmailEdit && (
                <div className="form-group" style={{ marginBottom: 12 }}>
                    <label htmlFor="resend-verification-email">Email Address</label>
                    <input
                        id="resend-verification-email"
                        type="email"
                        placeholder="Enter your registered email (@citchennai.net or @gmail.com)"
                        value={editableEmail}
                        onChange={(e) => {
                            setEditableEmail(e.target.value);
                            setFeedback(null);
                        }}
                    />
                </div>
            )}

            <button
                type="button"
                className="button button-secondary"
                onClick={handleResend}
                disabled={loading || cooldown > 0}
                style={{ width: '100%', padding: '12px 18px' }}
            >
                <RefreshCw size={16} className={loading ? 'spin-icon' : ''} />
                <span>
                    {loading
                        ? 'Sending verification email...'
                        : cooldown > 0
                            ? `Resend available in ${cooldown}s`
                            : buttonLabel}
                </span>
            </button>

            {feedback && (
                <div
                    className={`form-feedback form-feedback--${feedback.type}`}
                    role="status"
                    style={{ marginTop: 12, display: 'flex', alignItems: 'flex-start', gap: 10 }}
                >
                    {feedback.type === 'success'
                        ? <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                        : <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />}
                    <span>{feedback.message}</span>
                </div>
            )}
        </div>
    );
}

export default ResendVerificationBox;
