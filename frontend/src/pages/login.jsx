import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, Sparkles, ArrowRight, AlertCircle } from 'lucide-react';
import { supabase } from '../supabaseClient';
import PasswordVisibilityToggle from '../components/PasswordVisibilityToggle';

function Login() {
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showpass, setShowpass] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    const handleLogin = async (e) => {
        if (e) e.preventDefault();
        setErrorMessage("");

        if (password === "" && email === "") {
            setErrorMessage("Enter both Email and password to proceed");
            return;
        } else if (email === "") {
            setErrorMessage("Please enter an Email address");
            return;
        }

        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail.endsWith("@citchennai.net") && !cleanEmail.endsWith("@gmail.com") && !cleanEmail.endsWith("@email.com")) {
            setErrorMessage("Enter a valid email address (@citchennai.net, @gmail.com, or @email.com)");
            return;
        } else if (password === "") {
            setErrorMessage("Please enter your password");
            return;
        }

        setLoading(true);
        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email: cleanEmail,
                password
            });

            if (error) {
                setErrorMessage(error.message);
                setLoading(false);
                return;
            }

            if (data.user) {
                // Check if email is verified
                if (!data.user.email_confirmed_at) {
                    await supabase.auth.signOut();
                    setErrorMessage("Please verify your email before logging in. Check your inbox for the verification link.");
                    setLoading(false);
                    return;
                }

                // Fetch user role from profiles
                const { data: profile, error: profileError } = await supabase
                    .from('profiles')
                    .select('role, name')
                    .eq('id', data.user.id)
                    .single();

                if (profileError || !profile) {
                    alert("Error fetching profile role. Redirecting to signup onboarding.");
                    setLoading(false);
                    return;
                }

                // Check if onboarding is completed by checking role-specific profile tables
                if (profile.role === 'student') {
                    const { data: studentProfile } = await supabase
                        .from('student_profiles')
                        .select('profile_id')
                        .eq('profile_id', data.user.id)
                        .maybeSingle();

                    if (!studentProfile) {
                        navigate('/studentform', {
                            state: {
                                userId: data.user.id,
                                email: cleanEmail,
                                name: profile.name
                            }
                        });
                        setLoading(false);
                        return;
                    }
                } else if (profile.role === 'organiser') {
                    const { data: organiserProfile } = await supabase
                        .from('organiser_profiles')
                        .select('profile_id')
                        .eq('profile_id', data.user.id)
                        .maybeSingle();

                    if (!organiserProfile) {
                        navigate('/organiserform', {
                            state: {
                                userId: data.user.id,
                                email: cleanEmail,
                                name: profile.name
                            }
                        });
                        setLoading(false);
                        return;
                    }
                }

                navigate(profile.role === 'student' ? '/studentDashboard' : '/organiserDashboard', {
                    state: {
                        userId: data.user.id,
                        username: cleanEmail
                    }
                });
            }
        } catch (err) {
            setErrorMessage(err.message || "An unexpected error occurred. Please try again.");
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

                {errorMessage && (
                    <div className="form-feedback form-feedback--error" style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
                        <AlertCircle size={18} />
                        <span>{errorMessage}</span>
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
