import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { User, Phone, Briefcase, Link2, ArrowRight, AlertCircle } from 'lucide-react';
import { supabase } from '../supabaseClient';

function Organiserform() {
    const location = useLocation();
    const navigate = useNavigate();
    const stateData = location.state || {};

    const [userId, setUserId] = useState(stateData.userId || "");
    const [email, setEmail] = useState(stateData.email || "");
    const [name, setName] = useState(stateData.name || "");
    const [dob, setDob] = useState("");
    const [num, setNum] = useState("");
    const [orgno, setOrgno] = useState("");
    const [linkedIn, setLinkedIn] = useState("");
    const [github, setGithub] = useState("");
    const [portfolio, setPortfolio] = useState("");
    const [org, setOrg] = useState("");
    const [yr, setYr] = useState("");
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        const checkSession = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                if (!user.email_confirmed_at) {
                    alert("Please verify your email before completing your profile.");
                    navigate('/login');
                    return;
                }

                setUserId(user.id);
                setEmail(user.email || "");
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('name')
                    .eq('id', user.id)
                    .single();
                if (profile) {
                    setName((currentName) => currentName || profile.name || "");
                }
            } else {
                alert("Please log in to set up your profile");
                navigate('/login');
            }
        };
        checkSession();
    }, [navigate]);

    const handleform = async (e) => {
        e.preventDefault();
        setErrorMessage("");
        const nameRegex = /^[A-Za-z\s]*$/;
        const birthYear = new Date(dob).getFullYear();
        const currentYear = new Date().getFullYear();
        const regex = /^[0-9]+$/;

        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail.endsWith("@citchennai.net") && !cleanEmail.endsWith("@gmail.com") && !cleanEmail.endsWith("@email.com")) {
            setErrorMessage('Enter a valid email (@citchennai.net, @gmail.com, or @email.com)');
            return;
        } else if (name.length < 3) {
            setErrorMessage('Name must be at least 3 characters long');
            return;
        } else if (!nameRegex.test(name)) {
            setErrorMessage("Only letters are allowed in your name (no numbers or special characters)");
            return;
        } else if (currentYear - birthYear < 18) {
            setErrorMessage("You must be at least 18 years old to register as an organiser");
            return;
        } else if (num.length !== 10) {
            setErrorMessage("A valid phone number contains 10 digits");
            return;
        } else if (orgno.length < 4) {
            setErrorMessage("Organisation ID/Registration number must be at least 4 digits");
            return;
        } else if (!regex.test(orgno)) {
            setErrorMessage("Organisation ID must contain only numbers");
            return;
        } else if (org.length < 3) {
            setErrorMessage("Organisation/Club name must be at least 3 characters long");
            return;
        } else if (linkedIn && !linkedIn.includes("linkedin.com")) {
            setErrorMessage("Enter a valid LinkedIn URL");
            return;
        } else if (github && !github.includes("github.com")) {
            setErrorMessage("Enter a valid GitHub URL");
            return;
        } else if (portfolio && !portfolio.startsWith("https://")) {
            setErrorMessage("Portfolio URL must start with https://");
            return;
        }

        setLoading(true);
        try {
            // 1. Upsert base profiles record
            const { error: profileError } = await supabase
                .from('profiles')
                .upsert({
                    id: userId,
                    role: 'organiser',
                    name,
                    email,
                    phone: num
                });

            if (profileError) throw profileError;

            // 2. Upsert organiser_profiles record
            const { error: orgError } = await supabase
                .from('organiser_profiles')
                .upsert({
                    profile_id: userId,
                    organization_name: org.trim(),
                    experience: parseInt(yr, 10) || 0,
                    organiser_number: orgno.trim(),
                    linkedin_url: linkedIn.trim() || null,
                    github_url: github.trim() || null,
                    portfolio_url: portfolio.trim() || null
                });

            if (orgError) throw orgError;

            alert("Organiser profile completed successfully!");
            navigate('/organiserDashboard', {
                state: {
                    userId,
                    username: email
                }
            });
        } catch (err) {
            setErrorMessage("Onboarding failed: " + err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="form-page-container">
            <div className="form-card">
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
                    <div className="brand-icon-box" style={{ width: 44, height: 44 }}>
                        <Briefcase size={22} />
                    </div>
                </div>

                <h2>Organiser Onboarding</h2>
                <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginBottom: 28 }}>
                    Configure your club or department credentials to begin hosting campus events.
                </p>

                {errorMessage && (
                    <div className="form-feedback form-feedback--error" style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
                        <AlertCircle size={18} />
                        <span>{errorMessage}</span>
                    </div>
                )}

                <form onSubmit={handleform}>
                    {/* Section 1: Personal Details */}
                    <div className="form-section-title">
                        <User size={18} />
                        <span>Lead Organiser Details</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Full Name</label>
                            <input
                                type="text"
                                placeholder="Enter organiser's full name"
                                value={name}
                                required
                                onChange={(e) => setName(e.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label><span>*</span>Date of Birth</label>
                            <input
                                type="date"
                                required
                                value={dob}
                                onChange={(e) => setDob(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Section 2: Contact Information */}
                    <div className="form-section-title">
                        <Phone size={18} />
                        <span>Contact Information</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Email Address</label>
                            <input
                                type="email"
                                value={email}
                                readOnly
                                style={{ opacity: 0.8, cursor: 'not-allowed' }}
                            />
                        </div>

                        <div className="form-group">
                            <label><span>*</span>Official Phone Number</label>
                            <input
                                type="tel"
                                placeholder="10-digit mobile number"
                                required
                                value={num}
                                onChange={(e) => setNum(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Section 3: Organisation / Club Details */}
                    <div className="form-section-title">
                        <Briefcase size={18} />
                        <span>Organisation / Club Credentials</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Club or Department Name</label>
                            <input
                                type="text"
                                placeholder="e.g. IEEE Student Branch, Coding Club"
                                required
                                value={org}
                                onChange={(e) => setOrg(e.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label><span>*</span>Club / Faculty ID Number</label>
                            <input
                                type="text"
                                placeholder="e.g. 5042"
                                required
                                value={orgno}
                                onChange={(e) => setOrgno(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label><span>*</span>Organising Experience</label>
                        <select required value={yr} onChange={(e) => setYr(e.target.value)}>
                            <option value="">Select Experience Level</option>
                            <option value="1">Less than 1 Year</option>
                            <option value="2">1 - 2 Years</option>
                            <option value="3">3 - 5 Years</option>
                            <option value="4">5+ Years / Faculty Advisor</option>
                        </select>
                    </div>

                    {/* Section 4: Professional Links */}
                    <div className="form-section-title">
                        <Link2 size={18} />
                        <span>Club / Portfolio Links (Optional)</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label>LinkedIn Page</label>
                            <input
                                type="url"
                                placeholder="https://linkedin.com/in/..."
                                value={linkedIn}
                                onChange={(e) => setLinkedIn(e.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label>GitHub Organization</label>
                            <input
                                type="url"
                                placeholder="https://github.com/..."
                                value={github}
                                onChange={(e) => setGithub(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label>Official Website / Linktree</label>
                        <input
                            type="url"
                            placeholder="https://..."
                            value={portfolio}
                            onChange={(e) => setPortfolio(e.target.value)}
                        />
                    </div>

                    <div className="form-actions-row">
                        <button
                            type="submit"
                            className="button button-primary"
                            disabled={loading}
                            style={{ padding: '14px 36px' }}
                        >
                            <span>{loading ? "Registering Profile..." : "Complete Organiser Setup"}</span>
                            {!loading && <ArrowRight size={18} />}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default Organiserform;
