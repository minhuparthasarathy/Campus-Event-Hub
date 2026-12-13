import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { User, Phone, GraduationCap, Link2, ArrowRight, AlertCircle } from 'lucide-react';
import { supabase } from '../supabaseClient';

function Studentform() {
    const location = useLocation();
    const navigate = useNavigate();
    const stateData = location.state || {};

    const [userId, setUserId] = useState(stateData.userId || "");
    const [email, setEmail] = useState(stateData.email || "");
    const [name, setName] = useState(stateData.name || "");
    const [dob, setDob] = useState("");
    const [num, setNum] = useState("");
    const [regn, setRegn] = useState("");
    const [linkedIn, setLinkedIn] = useState("");
    const [github, setGithub] = useState("");
    const [portfolio, setPortfolio] = useState("");
    
    const [gender, setGender] = useState("");
    const [dept, setDept] = useState("");
    const [year, setYear] = useState("");
    const [skills, setSkills] = useState("");
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        const checkSession = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                if (!user.email_confirmed_at) {
                    alert("Please verify your email before completing your profile. Check your inbox for the verification link.");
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
                if (profile?.name) {
                    setName((currentName) => currentName || profile.name);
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
            setErrorMessage("You must be at least 18 years old to apply");
            return;
        } else if (num.length !== 10) {
            setErrorMessage("A valid phone number contains 10 digits");
            return;
        } else if (regn.length < 5) {
            setErrorMessage("A valid register number contains a minimum of 5 digits");
            return;
        } else if (!regex.test(regn)) {
            setErrorMessage("Only numbers are allowed in register number");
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
            // 1. Upsert general profiles entry
            const { error: profileError } = await supabase
                .from('profiles')
                .upsert({
                    id: userId,
                    role: 'student',
                    name,
                    email,
                    phone: num
                });

            if (profileError) throw profileError;

            // 2. Insert role-specific student profile details
            const { error: studentError } = await supabase
                .from('student_profiles')
                .upsert({
                    profile_id: userId,
                    dob,
                    gender: gender === "1" ? "Male" : gender === "2" ? "Female" : "Others",
                    department: dept === "1" ? "CSE" : dept === "2" ? "ECE" : dept === "3" ? "AIDS" : dept === "4" ? "AIML" : dept === "5" ? "IT" : dept === "6" ? "CSBS" : "BME",
                    year: year === "1" ? "I" : year === "2" ? "II" : year === "3" ? "III" : "IV",
                    register_number: regn,
                    skills,
                    linkedin_url: linkedIn,
                    github_url: github,
                    portfolio_url: portfolio
                });

            if (studentError) throw studentError;

            alert("Student profile completed successfully!");
            navigate('/studentDashboard', {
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
                        <GraduationCap size={22} />
                    </div>
                </div>

                <h2>Student Onboarding</h2>
                <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginBottom: 28 }}>
                    Complete your student profile to unlock event registrations and hackathons.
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
                        <span>Personal Details</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Full Name</label>
                            <input
                                type="text"
                                placeholder="Enter your name"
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

                    <div className="form-group">
                        <label><span>*</span>Gender</label>
                        <select required value={gender} onChange={(e) => setGender(e.target.value)}>
                            <option value="">Select Gender</option>
                            <option value="1">Male</option>
                            <option value="2">Female</option>
                            <option value="3">Others</option>
                        </select>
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
                            <label><span>*</span>Phone Number (10 digits)</label>
                            <input
                                type="tel"
                                placeholder="e.g. 9876543210"
                                required
                                value={num}
                                onChange={(e) => setNum(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Section 3: Academic Details */}
                    <div className="form-section-title">
                        <GraduationCap size={18} />
                        <span>Academic Details</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Department</label>
                            <select required value={dept} onChange={(e) => setDept(e.target.value)}>
                                <option value="">Select Department</option>
                                <option value="1">Computer Science and Engineering (CSE)</option>
                                <option value="2">Electronics and Communication Engineering (ECE)</option>
                                <option value="3">Artificial Intelligence and Data Science (AIDS)</option>
                                <option value="4">Artificial Intelligence and Machine Learning (AIML)</option>
                                <option value="5">Information Technology (IT)</option>
                                <option value="6">Computer Science and Business Systems (CSBS)</option>
                                <option value="7">Biomedical Engineering (BME)</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label><span>*</span>Academic Year</label>
                            <select required value={year} onChange={(e) => setYear(e.target.value)}>
                                <option value="">Select Year</option>
                                <option value="1">Year I</option>
                                <option value="2">Year II</option>
                                <option value="3">Year III</option>
                                <option value="4">Year IV</option>
                            </select>
                        </div>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Register Number (Min. 5 digits)</label>
                            <input
                                type="text"
                                placeholder="e.g. 210701001"
                                required
                                value={regn}
                                onChange={(e) => setRegn(e.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label>Key Skills / Technical Interests</label>
                            <input
                                type="text"
                                placeholder="e.g. React, Python, UI/UX, Cloud"
                                value={skills}
                                onChange={(e) => setSkills(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Section 4: Professional Links */}
                    <div className="form-section-title">
                        <Link2 size={18} />
                        <span>Professional Links (Optional)</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label>LinkedIn Profile</label>
                            <input
                                type="url"
                                placeholder="https://linkedin.com/in/username"
                                value={linkedIn}
                                onChange={(e) => setLinkedIn(e.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label>GitHub Profile</label>
                            <input
                                type="url"
                                placeholder="https://github.com/username"
                                value={github}
                                onChange={(e) => setGithub(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label>Portfolio / Personal Website</label>
                        <input
                            type="url"
                            placeholder="https://yourportfolio.dev"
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
                            <span>{loading ? "Saving Profile..." : "Complete Student Onboarding"}</span>
                            {!loading && <ArrowRight size={18} />}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default Studentform;
