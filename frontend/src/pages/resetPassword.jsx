import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, Sparkles, ArrowRight, AlertCircle } from 'lucide-react';
import { supabase } from '../supabaseClient';
import PasswordVisibilityToggle from '../components/PasswordVisibilityToggle';
import { parseAuthCallbackUrl } from '../utils/authVerification';

function ResetPassword() {
    const [initialCallback] = useState(() =>
        parseAuthCallbackUrl(window.location.search, window.location.hash)
    );
    const [pass, setPass] = useState("");
    const [cpass, setCpass] = useState("");
    const [showpass, setShowpass] = useState(false);
    const [loading, setLoading] = useState(false);
    const [checkingSession, setCheckingSession] = useState(() => !initialCallback.hasError);
    const [hasRecoverySession, setHasRecoverySession] = useState(false);
    const [errorMessage, setErrorMessage] = useState(() => {
        if (!initialCallback.hasError) return "";
        return initialCallback.isExpiredOrInvalid
            ? "This password reset link has expired or was already used. Please request a new reset email."
            : initialCallback.errorDescription || "The password reset link is invalid. Please request a new one.";
    });
    const navigate = useNavigate();

    useEffect(() => {
        if (initialCallback.hasError) {
            return undefined;
        }

        let active = true;

        const syncSession = async () => {
            try {
                const { data: { session } } = await supabase.auth.getSession();
                if (!active) return;
                if (session) {
                    setHasRecoverySession(true);
                    setErrorMessage("");
                } else {
                    setHasRecoverySession(false);
                    setErrorMessage("No active password reset session found. Open the reset link from your email or request a new one.");
                }
            } finally {
                if (active) setCheckingSession(false);
            }
        };

        syncSession();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (!active) return;
            if ((event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') && session) {
                setHasRecoverySession(true);
                setErrorMessage("");
                setCheckingSession(false);
            }
        });

        return () => {
            active = false;
            subscription?.unsubscribe();
        };
    }, [initialCallback]);

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        setErrorMessage("");

        if (pass !== cpass) {
            setErrorMessage("The password and confirmation password do not match");
            return;
        }

        if (pass.length < 6) {
            setErrorMessage("Password must be at least 6 characters long");
            return;
        }

        setLoading(true);
        try {
            const { error } = await supabase.auth.updateUser({ password: pass });

            if (error) {
                setErrorMessage("Failed to reset password: " + error.message);
            } else {
                alert("Password changed successfully! Please log in with your new password.");
                navigate("/login");
            }
        } catch (err) {
            setErrorMessage(err.message || "An error occurred while resetting your password.");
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

                <h1>Set New Password</h1>
                <p className="auth-subtitle">Create a secure new password for your account</p>

                {errorMessage && (
                    <div className="form-feedback form-feedback--error" style={{ marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <AlertCircle size={18} style={{ flexShrink: 0 }} />
                            <span>{errorMessage}</span>
                        </div>
                        {!checkingSession && !hasRecoverySession && (
                            <Link to="/forgot-password" style={{ color: 'inherit', fontWeight: 700, textDecoration: 'underline', marginLeft: 28 }}>
                                Request a new password reset link
                            </Link>
                        )}
                    </div>
                )}

                <form className="auth-form" onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label htmlFor="new-pass">
                            <Lock size={15} style={{ marginRight: 4 }} />
                            <span>*</span>New Password
                        </label>
                        <div className="password-input-wrapper">
                            <input
                                id="new-pass"
                                type={showpass ? "text" : "password"}
                                placeholder="Enter at least 6 characters"
                                required
                                value={pass}
                                onChange={(e) => setPass(e.target.value)}
                            />
                            <PasswordVisibilityToggle isVisible={showpass} onToggle={() => setShowpass(!showpass)} />
                        </div>
                    </div>

                    <div className="form-group">
                        <label htmlFor="confirm-new-pass">
                            <Lock size={15} style={{ marginRight: 4 }} />
                            <span>*</span>Confirm New Password
                        </label>
                        <div className="password-input-wrapper">
                            <input
                                id="confirm-new-pass"
                                type={showpass ? "text" : "password"}
                                placeholder="Re-enter your new password"
                                required
                                value={cpass}
                                onChange={(e) => setCpass(e.target.value)}
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="button button-primary"
                        disabled={loading || checkingSession || !hasRecoverySession}
                        style={{ width: '100%', marginTop: 8, padding: '14px' }}
                    >
                        <span>{checkingSession ? "Verifying Reset Link..." : loading ? "Updating Password..." : "Update Password"}</span>
                        {!loading && !checkingSession && <ArrowRight size={18} />}
                    </button>
                </form>

                <div className="auth-footer">
                    <Link to="/login">Back to Sign In</Link>
                </div>
            </div>
        </div>
    );
}

export default ResetPassword;
