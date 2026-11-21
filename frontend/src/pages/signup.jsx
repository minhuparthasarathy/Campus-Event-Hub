import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, Sparkles, ArrowRight, GraduationCap, Users, AlertCircle } from 'lucide-react';
import { supabase } from '../supabaseClient';
import PasswordVisibilityToggle from '../components/PasswordVisibilityToggle';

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

    const handleSignup = async (e) => {
        if (e) e.preventDefault();
        setErrorMessage("");

        if (name === "" && email === "" && password === "" && conpassword === "") {
            setErrorMessage("Fill all the fields to create an account");
            return;
        } else if (name === "") {
            setErrorMessage("Enter your name to proceed");
            return;
        } else if (email === "") {
            setErrorMessage("Enter your email to proceed");
            return;
        }

        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail.endsWith("@citchennai.net") && !cleanEmail.endsWith("@gmail.com") && !cleanEmail.endsWith("@email.com")) {
            setErrorMessage("Enter a valid email address (@citchennai.net, @gmail.com, or @email.com)");
            return;
        } else if (password === "") {
            setErrorMessage("Enter your password to proceed");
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
            // 1. Sign up user in Supabase Auth
            const { data, error } = await supabase.auth.signUp({
                email: cleanEmail,
                password,
                options: {
                    data: {
                        name,
                        role: userRole
                    }
                }
            });

            if (error) {
                setErrorMessage(error.message);
                setLoading(false);
                return;
            }

            if (data.user) {
                alert("Verification email sent! Please verify your email before logging in. Check your inbox for the verification link.");
                navigate('/login');
            }
        } catch (err) {
            setErrorMessage(err.message || "Signup failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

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
                        <AlertCircle size={18} />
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
                                placeholder="Create a strong password"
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
