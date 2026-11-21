import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Sparkles, ArrowRight, ArrowLeft, AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '../supabaseClient';

function ForgotPassword() {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState(null);

    const handleSubmit = async (event) => {
        event.preventDefault();
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanEmail) {
            setFeedback({ type: 'error', message: 'Enter the email address associated with your account.' });
            return;
        }

        const isAllowedDomain = cleanEmail.endsWith('@citchennai.net')
            || cleanEmail.endsWith('@gmail.com')
            || cleanEmail.endsWith('@email.com');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || !isAllowedDomain) {
            setFeedback({ type: 'error', message: 'Enter a valid email address using an accepted email domain.' });
            return;
        }

        setLoading(true);
        setFeedback(null);
        try {
            const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
                redirectTo: `${window.location.origin}/resetPassword`
            });

            if (error) {
                setFeedback({ type: 'error', message: `We couldn't send the reset link: ${error.message}` });
                return;
            }

            setFeedback({
                type: 'success',
                message: `If an account exists for ${cleanEmail}, a password reset link will arrive shortly. Check your inbox and spam folder.`
            });
        } catch (error) {
            setFeedback({
                type: 'error',
                message: `We couldn't send the reset link: ${error instanceof Error ? error.message : 'Please try again.'}`
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-wrapper">
            <div className="auth-card">
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
                    <div className="brand-icon-box" style={{ width: 44, height: 44 }}>
                        <Sparkles size={22} />
                    </div>
                </div>

                <h1>Reset Password</h1>
                <p className="auth-subtitle">
                    Enter your registered email address and we'll send you recovery instructions.
                </p>

                {feedback && (
                    <div className={`form-feedback form-feedback--${feedback.type}`} style={{ marginBottom: 20, display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                        {feedback.type === 'error' ? <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} /> : <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />}
                        <span>{feedback.message}</span>
                    </div>
                )}

                <form className="auth-form" onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label htmlFor="reset-email">
                            <Mail size={15} style={{ marginRight: 4 }} />
                            <span>*</span>Email Address
                        </label>
                        <input
                            id="reset-email"
                            type="email"
                            placeholder="Enter your registered email"
                            autoComplete="email"
                            required
                            value={email}
                            onChange={(event) => {
                                setEmail(event.target.value);
                                setFeedback(null);
                            }}
                        />
                    </div>

                    <button
                        type="submit"
                        className="button button-primary"
                        disabled={loading}
                        style={{ width: '100%', marginTop: 8, padding: '14px' }}
                    >
                        <span>{loading ? 'Sending link...' : feedback?.type === 'success' ? 'Send another link' : 'Send Reset Link'}</span>
                        {!loading && <ArrowRight size={18} />}
                    </button>
                </form>

                <div className="auth-footer">
                    <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 500 }}>
                        <ArrowLeft size={16} />
                        <span>Return to login</span>
                    </Link>
                </div>
            </div>
        </div>
    );
}

export default ForgotPassword;
