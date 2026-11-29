import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, Lock, Sparkles, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '../supabaseClient';
import PasswordVisibilityToggle from '../components/PasswordVisibilityToggle';
import ResendVerificationBox from '../components/ResendVerificationBox';
import {
    formatAuthErrorMessage,
    isEmailNotConfirmedError,
    parseAuthCallbackUrl,
    resolvePostLoginDestination,
    validateCampusEmail
} from '../utils/authVerification';

function Login() {
    const navigate = useNavigate();
    const location = useLocation();
    const prefilledEmail = location.state?.email || "";

    const [initialCallback] = useState(() => (
        typeof window !== 'undefined'
            ? parseAuthCallbackUrl(window.location.search, window.location.hash)
            : parseAuthCallbackUrl('', '')
    ));

    const [email, setEmail] = useState(prefilledEmail);
    const [password, setPassword] = useState("");
    const [showpass, setShowpass] = useState(false);
    const [loading, setLoading] = useState(false);
    const [continuing, setContinuing] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [verificationBanner, setVerificationBanner] = useState(null);
    const [verifiedUser, setVerifiedUser] = useState(null);
    const [showResendPanel, setShowResendPanel] = useState(false);

    useEffect(() => {
        if (!initialCallback.isExpiredOrInvalid && !initialCallback.isConfirmationCallback) {
            return undefined;
        }

        let isMounted = true;

        const handleAuthCallback = async () => {
            if (initialCallback.isExpiredOrInvalid) {
                if (!isMounted) return;
                setVerificationBanner({
                    type: 'error',
                    message: 'Your verification link is invalid or has expired. Request a new verification email to continue.'
                });
                setShowResendPanel(true);
                window.history.replaceState({}, document.title, '/login');
                return;
            }

            try {
                const { data, error } = await supabase.auth.getSession();
                if (!isMounted) return;

                if (error || !data?.session?.user || !data.session.user.email_confirmed_at) {
                    setVerificationBanner({
                        type: 'error',
                        message: 'Your verification link is invalid or has expired. Request a new verification email to continue.'
                    });
                    setShowResendPanel(true);
                } else {
                    const confirmedUser = data.session.user;
                    setVerifiedUser(confirmedUser);
                    setEmail((current) => current || confirmedUser.email || "");
                    setShowResendPanel(false);
                    setVerificationBanner({
                        type: 'success',
                        message: `Email verified for ${confirmedUser.email}. Continue to your account or sign in below.`
                    });
                }
            } catch (err) {
                if (!isMounted) return;
                setVerificationBanner({
                    type: 'error',
                    message: formatAuthErrorMessage(
                        err,
                        'Your verification link is invalid or has expired. Request a new verification email to continue.'
                    )
                });
                setShowResendPanel(true);
            } finally {
                if (typeof window !== 'undefined') {
                    window.history.replaceState({}, document.title, '/login');
                }
            }
        };

        handleAuthCallback();

        return () => {
            isMounted = false;
        };
    }, [initialCallback]);

    const handleContinueVerified = async () => {
        if (!verifiedUser || continuing) return;
        setContinuing(true);
        setErrorMessage("");
        try {
            const destination = await resolvePostLoginDestination(supabase, verifiedUser, email);
            if (!destination.verified || destination.reason === 'profile_missing') {
                setErrorMessage(destination.message);
                return;
            }
            navigate(destination.path, { state: destination.state });
        } catch (err) {
            setErrorMessage(formatAuthErrorMessage(err, 'Unable to continue to your account. Please sign in below.'));
        } finally {
            setContinuing(false);
        }
    };

    const handleLogin = async (e) => {
        if (e) e.preventDefault();
        if (loading) return;
        setErrorMessage("");
        setShowResendPanel(false);

        if (password === "" && email.trim() === "") {
            setErrorMessage("Enter both Email and password to proceed");
            return;
        } else if (email.trim() === "") {
            setErrorMessage("Please enter an Email address");
            return;
        }

        const emailValidation = validateCampusEmail(email);
        if (!emailValidation.valid) {
            setErrorMessage(emailValidation.error);
            return;
        } else if (password === "") {
            setErrorMessage("Please enter your password");
            return;
        }

        const cleanEmail = emailValidation.cleanEmail;
        setLoading(true);
        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email: cleanEmail,
                password
            });

            if (error) {
                if (isEmailNotConfirmedError(error)) {
                    setErrorMessage("Please verify your email before logging in. Check your inbox for the verification link or request a new one below.");
                    setShowResendPanel(true);
                } else {
                    setErrorMessage(formatAuthErrorMessage(error, "Sign in failed. Please check your credentials."));
                }
                return;
            }

            if (data.user) {
                const destination = await resolvePostLoginDestination(supabase, data.user, cleanEmail);

                if (!destination.verified) {
                    setErrorMessage(destination.message);
                    if (destination.reason === 'unverified') {
                        setShowResendPanel(true);
                    }
                    return;
                }

                if (destination.reason === 'profile_missing') {
                    setErrorMessage(destination.message);
                    return;
                }

                navigate(destination.path, { state: destination.state });
            }
        } catch (err) {
            setErrorMessage(formatAuthErrorMessage(err, "An unexpected error occurred. Please try again."));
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

                <h1>Welcome Back</h1>
                <p className="auth-subtitle">Sign in to your Campus Event Hub account</p>

                {verificationBanner && (
                    <div
                        className={`form-feedback form-feedback--${verificationBanner.type}`}
                        role="status"
                        style={{ marginBottom: 18, marginTop: 0, display: 'flex', alignItems: 'flex-start', gap: 10 }}
                    >
                        {verificationBanner.type === 'success'
                            ? <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                            : <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />}
                        <span>{verificationBanner.message}</span>
                    </div>
                )}

                {verifiedUser && (
                    <button
                        type="button"
                        className="button button-primary"
                        onClick={handleContinueVerified}
                        disabled={continuing}
                        style={{ width: '100%', marginBottom: 20, padding: '14px' }}
                    >
                        <span>{continuing ? "Preparing Your Account..." : "Continue to Account"}</span>
                        {!continuing && <ArrowRight size={18} />}
                    </button>
                )}

                {errorMessage && (
                    <div className="form-feedback form-feedback--error" style={{ marginBottom: 20, marginTop: 0, display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                        <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{errorMessage}</span>
                    </div>
                )}

                {showResendPanel && (
                    <div style={{ marginBottom: 20, padding: 14, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 0, marginBottom: 10 }}>
                            Need a fresh confirmation link? Send another verification email below.
                        </p>
                        <ResendVerificationBox
                            key={email}
                            initialEmail={email}
                            allowEmailEdit={!validateCampusEmail(email).valid}
                        />
                    </div>
                )}

                <form className="auth-form" onSubmit={handleLogin}>
                    <div className="form-group">
                        <label htmlFor="login-email">
                            <Mail size={15} style={{ marginRight: 4 }} />
                            <span>*</span>Email Address
                        </label>
                        <input
                            id="login-email"
                            type="email"
                            placeholder="Enter your email (@citchennai.net or @gmail.com)"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <label htmlFor="login-password">
                                <Lock size={15} style={{ marginRight: 4 }} />
                                <span>*</span>Password
                            </label>
                            <Link to="/forgot-password" style={{ fontSize: '0.82rem', color: 'var(--accent-magenta)' }}>
                                Forgot Password?
                            </Link>
                        </div>
                        <div className="password-input-wrapper">
                            <input
                                id="login-password"
                                type={showpass ? "text" : "password"}
                                placeholder="Enter your password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                            <PasswordVisibilityToggle isVisible={showpass} onToggle={() => setShowpass(!showpass)} />
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="button button-primary"
                        disabled={loading}
                        style={{ width: '100%', marginTop: 10, padding: '14px' }}
                    >
                        <span>{loading ? "Authenticating..." : "Sign In to Account"}</span>
                        {!loading && <ArrowRight size={18} />}
                    </button>
                </form>

                <div className="auth-footer">
                    <span>Don't have an account yet? </span>
                    <Link to="/signup" style={{ fontWeight: 600 }}>Create an account</Link>
                </div>
            </div>
        </div>
    );
}

export default Login;
