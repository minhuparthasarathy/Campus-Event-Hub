import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { User, GraduationCap, Briefcase, Link2, ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { supabase } from '../supabaseClient';

function EditProfile() {
    const navigate = useNavigate();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    
    const [userId, setUserId] = useState("");
    const [email, setEmail] = useState("");
    const [role, setRole] = useState("");
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");

    // Student fields
    const [dob, setDob] = useState("");
    const [gender, setGender] = useState("");
    const [dept, setDept] = useState("");
    const [year, setYear] = useState("");
    const [regNo, setRegNo] = useState("");
    const [skills, setSkills] = useState("");
    const [linkedIn, setLinkedIn] = useState("");
    const [github, setGithub] = useState("");
    const [portfolio, setPortfolio] = useState("");

    // Organiser fields
    const [orgName, setOrgName] = useState("");
    const [experience, setExperience] = useState("");
    const [orgNo, setOrgNo] = useState("");

    useEffect(() => {
        const loadProfileData = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) {
                    alert("Please log in to edit your profile");
                    navigate('/login');
                    return;
                }
                setUserId(user.id);
                setEmail(user.email || "");

                // Fetch profiles
                const { data: profile, error } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', user.id)
                    .single();

                if (error || !profile) {
                    throw new Error("Unable to retrieve profile details.");
                }

                setName(profile.name || "");
                setPhone(profile.phone || "");
                setRole(profile.role || "");

                if (profile.role === 'student') {
                    const { data: studentData } = await supabase
                        .from('student_profiles')
                        .select('*')
                        .eq('profile_id', user.id)
                        .maybeSingle();

                    if (studentData) {
                        setDob(studentData.dob || "");
                        
                        const genderMap = { "Male": "1", "Female": "2", "Others": "3" };
                        setGender(genderMap[studentData.gender] || "");

                        const deptMap = { "CSE": "1", "ECE": "2", "AIDS": "3", "AIML": "4", "IT": "5", "CSBS": "6", "BME": "7" };
                        setDept(deptMap[studentData.department] || "");

                        const yearMap = { "I": "1", "II": "2", "III": "3", "IV": "4" };
                        setYear(yearMap[studentData.year] || "");

                        setRegNo(studentData.register_number || "");
                        setSkills(studentData.skills || "");
                        setLinkedIn(studentData.linkedin_url || "");
                        setGithub(studentData.github_url || "");
                        setPortfolio(studentData.portfolio_url || "");
                    }
                } else if (profile.role === 'organiser') {
                    const { data: organiserData } = await supabase
                        .from('organiser_profiles')
                        .select('*')
                        .eq('profile_id', user.id)
                        .maybeSingle();

                    if (organiserData) {
                        setOrgName(organiserData.organization_name || "");
                        setExperience(organiserData.experience !== undefined && organiserData.experience !== null ? String(organiserData.experience) : "");
                        setOrgNo(organiserData.organiser_number || "");
                        setLinkedIn(organiserData.linkedin_url || "");
                        setGithub(organiserData.github_url || "");
                        setPortfolio(organiserData.portfolio_url || "");
                    }
                }
            } catch (err) {
                alert("Error loading profile: " + err.message);
                navigate('/profile');
            } finally {
                setLoading(false);
            }
        };

        loadProfileData();
    }, [navigate]);

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);

        try {
            // Update base profile
            const { error: profileError } = await supabase
                .from('profiles')
                .update({
                    name,
                    phone
                })
                .eq('id', userId);

            if (profileError) throw profileError;

            // Role specific update
            if (role === 'student') {
                const genderMap = { "1": "Male", "2": "Female", "3": "Others" };
                const deptMap = { "1": "CSE", "2": "ECE", "3": "AIDS", "4": "AIML", "5": "IT", "6": "CSBS", "7": "BME" };
                const yearMap = { "1": "I", "2": "II", "3": "III", "4": "IV" };

                const { error: studentError } = await supabase
                    .from('student_profiles')
                    .upsert({
                        profile_id: userId,
                        dob,
                        gender: genderMap[gender] || gender,
                        department: deptMap[dept] || dept,
                        year: yearMap[year] || year,
                        register_number: regNo,
                        skills,
                        linkedin_url: linkedIn,
                        github_url: github,
                        portfolio_url: portfolio
                    });

                if (studentError) throw studentError;
            } else if (role === 'organiser') {
                if (linkedIn && !linkedIn.includes("linkedin.com")) {
                    alert("Enter a valid LinkedIn URL");
                    setSaving(false);
                    return;
                }
                if (github && !github.includes("github.com")) {
                    alert("Enter a valid GitHub URL");
                    setSaving(false);
                    return;
                }
                if (portfolio && !portfolio.startsWith("https://")) {
                    alert("Portfolio URL must start with https://");
                    setSaving(false);
                    return;
                }

                const { error: organiserError } = await supabase
                    .from('organiser_profiles')
                    .upsert({
                        profile_id: userId,
                        organization_name: orgName.trim(),
                        experience: parseInt(experience, 10) || 0,
                        organiser_number: orgNo.trim(),
                        linkedin_url: linkedIn.trim() || null,
                        github_url: github.trim() || null,
                        portfolio_url: portfolio.trim() || null
                    });

                if (organiserError) throw organiserError;
            }

            alert("Profile updated successfully!");
            navigate("/profile");
        } catch (error) {
            alert("Error updating profile: " + error.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="dashboard-container" style={{ textAlign: 'center', padding: '60px 24px' }}>
                <p style={{ color: 'var(--text-secondary)' }}>Loading profile information...</p>
            </div>
        );
    }

    return (
        <div className="form-page-container" style={{ maxWidth: 840 }}>
            <div style={{ marginBottom: 20 }}>
                <Link to="/profile" className="button button-outline" style={{ padding: '8px 18px', fontSize: '0.88rem' }}>
                    <ArrowLeft size={16} />
                    <span>Back to Profile</span>
                </Link>
            </div>

            <div className="form-card">
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
                    <div className="brand-icon-box" style={{ width: 44, height: 44 }}>
                        <Sparkles size={22} />
                    </div>
                </div>

                <h2>Update Your Profile</h2>
                <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginBottom: 28 }}>
                    Keep your contact, academic, and organization details current.
                </p>

                <form onSubmit={handleSave}>
                    {/* Basic Info */}
                    <div className="form-section-title">
                        <User size={18} />
                        <span>Basic Information</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Full Name</label>
                            <input
                                type="text"
                                placeholder="Enter your full name"
                                value={name}
                                required
                                onChange={(e) => setName(e.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label>Phone Number</label>
                            <input
                                type="tel"
                                placeholder="Enter phone number"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label>Email Address</label>
                            <input type="email" value={email} readOnly disabled style={{ opacity: 0.7, cursor: 'not-allowed' }} />
                        </div>

                        <div className="form-group">
                            <label>Account Role</label>
                            <input type="text" value={role === 'student' ? 'Student Scholar' : 'Campus Organiser'} readOnly disabled style={{ opacity: 0.7, cursor: 'not-allowed' }} />
                        </div>
                    </div>

                    {/* Student Specific Fields */}
                    {role === 'student' && (
                        <>
                            <div className="form-section-title">
                                <GraduationCap size={18} />
                                <span>Academic Details</span>
                            </div>

                            <div className="form-grid-2">
                                <div className="form-group">
                                    <label>Date of Birth</label>
                                    <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
                                </div>

                                <div className="form-group">
                                    <label>Gender</label>
                                    <select value={gender} onChange={(e) => setGender(e.target.value)}>
                                        <option value="">Select Gender</option>
                                        <option value="1">Male</option>
                                        <option value="2">Female</option>
                                        <option value="3">Others</option>
                                    </select>
                                </div>
                            </div>

                            <div className="form-grid-2">
                                <div className="form-group">
                                    <label>Department</label>
                                    <select value={dept} onChange={(e) => setDept(e.target.value)}>
                                        <option value="">Select Department</option>
                                        <option value="1">CSE</option>
                                        <option value="2">ECE</option>
                                        <option value="3">AIDS</option>
                                        <option value="4">AIML</option>
                                        <option value="5">IT</option>
                                        <option value="6">CSBS</option>
                                        <option value="7">BME</option>
                                    </select>
                                </div>

                                <div className="form-group">
                                    <label>Year of Study</label>
                                    <select value={year} onChange={(e) => setYear(e.target.value)}>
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
                                    <label>Register Number</label>
                                    <input
                                        type="text"
                                        placeholder="Enter register number"
                                        value={regNo}
                                        onChange={(e) => setRegNo(e.target.value)}
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Skills / Interests</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. React, Python, Cloud"
                                        value={skills}
                                        onChange={(e) => setSkills(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="form-section-title">
                                <Link2 size={18} />
                                <span>Professional Links</span>
                            </div>

                            <div className="form-grid-2">
                                <div className="form-group">
                                    <label>LinkedIn URL</label>
                                    <input
                                        type="url"
                                        placeholder="https://linkedin.com/in/..."
                                        value={linkedIn}
                                        onChange={(e) => setLinkedIn(e.target.value)}
                                    />
                                </div>

                                <div className="form-group">
                                    <label>GitHub URL</label>
                                    <input
                                        type="url"
                                        placeholder="https://github.com/..."
                                        value={github}
                                        onChange={(e) => setGithub(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Portfolio Website</label>
                                <input
                                    type="url"
                                    placeholder="https://yourportfolio.dev"
                                    value={portfolio}
                                    onChange={(e) => setPortfolio(e.target.value)}
                                />
                            </div>
                        </>
                    )}

                    {/* Organiser Specific Fields */}
                    {role === 'organiser' && (
                        <>
                            <div className="form-section-title">
                                <Briefcase size={18} />
                                <span>Organisation Details</span>
                            </div>

                            <div className="form-group">
                                <label><span>*</span>Organisation / Club Name</label>
                                <input
                                    type="text"
                                    placeholder="Enter organisation or club name"
                                    value={orgName}
                                    required
                                    onChange={(e) => setOrgName(e.target.value)}
                                />
                            </div>

                            <div className="form-grid-2">
                                <div className="form-group">
                                    <label>Experience (in Years)</label>
                                    <input
                                        type="number"
                                        placeholder="Years of experience"
                                        value={experience}
                                        onChange={(e) => setExperience(e.target.value)}
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Organiser / Registration ID</label>
                                    <input
                                        type="text"
                                        placeholder="Enter organiser ID"
                                        value={orgNo}
                                        onChange={(e) => setOrgNo(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="form-section-title">
                                <Link2 size={18} />
                                <span>Professional Links</span>
                            </div>

                            <div className="form-grid-2">
                                <div className="form-group">
                                    <label>LinkedIn URL</label>
                                    <input
                                        type="url"
                                        placeholder="https://linkedin.com/in/..."
                                        value={linkedIn}
                                        onChange={(e) => setLinkedIn(e.target.value)}
                                    />
                                </div>

                                <div className="form-group">
                                    <label>GitHub URL</label>
                                    <input
                                        type="url"
                                        placeholder="https://github.com/..."
                                        value={github}
                                        onChange={(e) => setGithub(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Portfolio Website</label>
                                <input
                                    type="url"
                                    placeholder="https://yourportfolio.dev"
                                    value={portfolio}
                                    onChange={(e) => setPortfolio(e.target.value)}
                                />
                            </div>
                        </>
                    )}

                    <div className="form-actions-row">
                        <Link to="/profile" className="button button-secondary">
                            Cancel
                        </Link>
                        <button
                            type="submit"
                            className="button button-primary"
                            disabled={saving}
                            style={{ padding: '14px 36px' }}
                        >
                            <span>{saving ? "Saving Changes..." : "Save Profile"}</span>
                            {!saving && <ArrowRight size={18} />}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default EditProfile;
