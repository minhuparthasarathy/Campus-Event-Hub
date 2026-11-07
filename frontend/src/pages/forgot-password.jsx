import { useState } from 'react';
import { Link } from 'react-router-dom';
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
                setFeedback({ type: 'error', message: `We couldn't send the reset link. ${error.message}` });
                return;
            }

            setFeedback({
                type: 'success',
                message: `If an account exists for ${cleanEmail}, a password reset link will arrive shortly. Check your inbox and spam folder.`
            });
        } catch (error) {
            setFeedback({
                type: 'error',
                message: `We couldn't send the reset link. ${error instanceof Error ? error.message : 'Please try again.'}`
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="forgot-password-page">
            <h1>Reset your password</h1>
            <p>Enter the email address for your account and we’ll send instructions to reset your password.</p>
            <form onSubmit={handleSubmit}>
                <label htmlFor="reset-email">Email address</label>
                <input
                    id="reset-email"
                    type="email"
                    placeholder="Enter your email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => {
                        setEmail(event.target.value);
                        setFeedback(null);
                    }}
                />
                {feedback && (
                    <p className={`form-feedback form-feedback--${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>
                        {feedback.message}
                    </p>
                )}
                <button type="submit" disabled={loading}>
                    {loading ? 'Sending reset link…' : feedback?.type === 'success' ? 'Send another link' : 'Send reset link'}
                </button>
            </form>
            <p><Link to="/login">Back to login</Link></p>
        </main>
    );
}

export default ForgotPassword;
