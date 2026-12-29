import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    Mail,
    Lock,
    User,
    Sparkles,
    ArrowRight,
    GraduationCap,
    Users,
    AlertCircle,
    CheckCircle2,
    Inbox
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import PasswordVisibilityToggle from '../components/PasswordVisibilityToggle';
import ResendVerificationBox from '../components/ResendVerificationBox';
import {
    RESEND_COOLDOWN_SECONDS,
    resolvePostLoginDestination,
    signUpWithVerification,
    validateCampusEmail
} from '../utils/authVerification';

function Signup() {
    const navigate = useNavigate();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [conpassword, setConpassword] = useState("");
    const [showpass, setShowpass] = useState(false);
    const [role, setRole] = useState("");
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [verificationNotice, setVerificationNotice] = useState(null);

    const handleRoleKeyDown = (value) => (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setRole(value);
        }
    };

    const handleSignup = async (e) => {
        if (e) e.preventDefault();
        if (loading) return;
        setErrorMessage("");

        const trimmedName = name.trim();
        const emailValidation = validateCampusEmail(email);

        if (trimmedName === "" && email.trim() === "" && password === "" && conpassword === "") {
            setErrorMessage("Fill all the fields to create an account");
            return;
        } else if (trimmedName === "") {
            setErrorMessage("Enter your name to proceed");
            return;
        } else if (email.trim() === "") {
            setErrorMessage("Enter your email to proceed");
            return;
        } else if (!emailValidation.valid) {
            setErrorMessage(emailValidation.error);
            return;
        } else if (password === "") {
            setErrorMessage("Enter your password to proceed");
            return;
        } else if (password.length < 6) {
            setErrorMessage("Password must be at least 6 characters long");
            return;
        } else if (conpassword === "") {
            setErrorMessage("Confirm your password to proceed");
            return;
        } else if (password !== conpassword) {
            setErrorMessage("The password and confirmation password do not match");
            return;
        } else if (role === "") {
            setErrorMessage("Please select whether you are a Student or an Organiser");
            return;
        }

        setLoading(true);
        const userRole = role === "1" ? "student" : "organiser";

        try {
            const result = await signUpWithVerification(supabase, {
                email: emailValidation.cleanEmail,
                password,
                name: trimmedName,
                role: userRole
            });

            if (result.status === 'error') {
                setErrorMessage(result.message);
                return;
            }

            if (result.status === 'confirmed_session') {
                const destination = await resolvePostLoginDestination(
                    supabase,
                    result.user,
                    emailValidation.cleanEmail
                );
                if (destination.path) {
                    navigate(destination.path, { state: destination.state });
                } else {
                    navigate('/login', { state: { email: emailValidation.cleanEmail } });
                }
                return;
            }

            setVerificationNotice({
                mode: result.status,
                email: emailValidation.cleanEmail,
                role: userRole,
                message: result.message || ''
            });
        } catch (err) {
            setErrorMessage(err.message || "Signup failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    if (verificationNotice) {
        const isFreshVerification = verificationNotice.mode === 'verification_sent';
        const roleLabel = verificationNotice.role === 'organiser' ? 'Organiser' : 'Student';

        return (
            <div className="auth-wrapper">
                <div className="auth-card" style={{ maxWidth: 500 }}>
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
                        <div className="brand-icon-box" style={{ width: 48, height: 48 }}>
                            <Inbox size={24} />
                        </div>
                    </div>

                    <h1>{isFreshVerification ? 'Check Your Inbox' : 'Check Your Account Status'}</h1>
                    <p className="auth-subtitle">
                        {isFreshVerification
                            ? `Your ${roleLabel} registration has been submitted.`
                            : 'Next steps for your Campus Event Hub account'}
                    </p>

                    <div className="auth-verification-panel">
                        {isFreshVerification ? (
                            <>
                                <div
                                    className="form-feedback form-feedback--success"
                                    role="status"
                                    style={{ marginTop: 0, display: 'flex', alignItems: 'flex-start', gap: 10 }}
                                >
                                    <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                                    <span>
                                        A verification link has been sent to <strong>{verificationNotice.email}</strong>.
                                        Verify your email before signing in.
                                    </span>
                                </div>

                                <ol className="auth-verification-checklist">
                                    <li>Open your inbox and click the confirmation link from Campus Event Hub.</li>
                                    <li>Check your <strong>Spam / Junk</strong> folder if the email does not arrive within a minute.</li>
                                    <li>Return to the login page after confirming your email to complete your profile.</li>
                                </ol>
                            </>
                        ) : (
                            <div
                                className="form-feedback form-feedback--info"
                                role="status"
                                style={{ marginTop: 0, display: 'flex', alignItems: 'flex-start', gap: 10 }}
                            >
                                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                                <span>{verificationNotice.message}</span>
                            </div>
                        )}

                        <ResendVerificationBox
                            key={verificationNotice.email}
                            initialEmail={verificationNotice.email}
                            initialCooldownSeconds={isFreshVerification ? RESEND_COOLDOWN_SECONDS : 0}
                        />

                        <Link
                            to="/login"
                            state={{ email: verificationNotice.email }}
                            className="button button-primary"
                            style={{ width: '100%', padding: '14px' }}
                        >
                            <span>Return to Login</span>
                            <ArrowRight size={18} />
                        </Link>

                        {!isFreshVerification && (
                            <Link
                                to="/forgot-password"
                                style={{ textAlign: 'center', fontSize: '0.88rem', color: 'var(--accent-magenta)' }}
                            >
                                Need to reset your password?
                            </Link>
                        )}
                    </div>

                    <div className="auth-footer">
                        <span>Entered the wrong email? </span>
                        <button
                            type="button"
                            onClick={() => {
                                setVerificationNotice(null);
                                setErrorMessage("");
                            }}
                            style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                color: 'var(--accent-magenta)',
                                fontWeight: 600,
                                cursor: 'pointer',
                                fontSize: 'inherit'
                            }}
                        >
                            Go back to signup form
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="auth-wrapper">
            <div className="auth-card" style={{ maxWidth: 500 }}>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
                    <div className="brand-icon-box" style={{ width: 44, height: 44 }}>
                        <Sparkles size={22} />
                    </div>
                </div>

                <h1>Create Account</h1>
                <p className="auth-subtitle">Join the Campus Event Hub community</p>

                {errorMessage && (
                    <div className="form-feedback form-feedback--error" style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
                        <AlertCircle size={18} style={{ flexShrink: 0 }} />
                        <span>{errorMessage}</span>
                    </div>
                )}

                <form className="auth-form" onSubmit={handleSignup}>
                    {/* Role Selection Visual Cards */}
                    <div className="form-group">
                        <label><span>*</span>Select Your Role</label>
                        <div className="role-selector-group">
                            <div
                                className={`role-card-option ${role === "1" ? "selected" : ""}`}
                                onClick={() => setRole("1")}
                                onKeyDown={handleRoleKeyDown("1")}
                                role="button"
                                tabIndex={0}
                            >
                                <GraduationCap size={24} color={role === "1" ? "var(--accent-magenta)" : "var(--text-muted)"} style={{ margin: '0 auto 6px' }} />
                                <strong style={{ display: 'block', fontSize: '0.92rem' }}>Student</strong>
                                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Participate & learn</span>
                            </div>

                            <div
                                className={`role-card-option ${role === "2" ? "selected" : ""}`}
                                onClick={() => setRole("2")}
                                onKeyDown={handleRoleKeyDown("2")}
                                role="button"
                                tabIndex={0}
                            >
                                <Users size={24} color={role === "2" ? "var(--accent-magenta)" : "var(--text-muted)"} style={{ margin: '0 auto 6px' }} />
                                <strong style={{ display: 'block', fontSize: '0.92rem' }}>Organiser</strong>
                                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Host & manage</span>
                            </div>
                        </div>
                    </div>

                    <div className="form-group">
                        <label htmlFor="signup-name">
                            <User size={15} style={{ marginRight: 4 }} />
                            <span>*</span>Full Name
                        </label>
                        <input
                            id="signup-name"
                            type="text"
                            placeholder="Enter your full name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="signup-email">
                            <Mail size={15} style={{ marginRight: 4 }} />
                            <span>*</span>Email Address
                        </label>
                        <input
                            id="signup-email"
                            type="email"
                            placeholder="Enter your email (@citchennai.net or @gmail.com)"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="signup-password">
                            <Lock size={15} style={{ marginRight: 4 }} />
                            <span>*</span>Password
                        </label>
                        <div className="password-input-wrapper">
                            <input
                                id="signup-password"
                                type={showpass ? "text" : "password"}
                                placeholder="Create a strong password (min. 6 characters)"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                            <PasswordVisibilityToggle isVisible={showpass} onToggle={() => setShowpass(!showpass)} />
                        </div>
                    </div>

                    <div className="form-group">
                        <label htmlFor="signup-conpassword">
                            <Lock size={15} style={{ marginRight: 4 }} />
                            <span>*</span>Confirm Password
                        </label>
                        <div className="password-input-wrapper">
                            <input
                                id="signup-conpassword"
                                type={showpass ? "text" : "password"}
                                placeholder="Re-enter your password"
                                value={conpassword}
                                onChange={(e) => setConpassword(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="button button-primary"
                        disabled={loading}
                        style={{ width: '100%', marginTop: 8, padding: '14px' }}
                    >
                        <span>{loading ? "Creating Account..." : "Create Account"}</span>
                        {!loading && <ArrowRight size={18} />}
                    </button>
                </form>

                <div className="auth-footer">
                    <span>Already have an account? </span>
                    <Link to="/login" style={{ fontWeight: 600 }}>Sign in</Link>
                </div>
            </div>
        </div>
    );
}

export default Signup;
