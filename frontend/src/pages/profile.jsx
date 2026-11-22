import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { User, Mail, Phone, Calendar, GraduationCap, Briefcase, Link2, Pencil, LogOut, ArrowLeft, Shield, ExternalLink } from 'lucide-react';
import { supabase } from '../supabaseClient';

function Profile({ onLogout }) {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [profile, setProfile] = useState(null);
    const [roleData, setRoleData] = useState(null);

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) {
                    alert("Please log in to view your profile");
                    navigate('/login');
                    return;
                }

                if (!user.email_confirmed_at) {
                    alert("Please verify your email before accessing your profile.");
                    navigate('/login');
                    return;
                }

                // Fetch general profile
                const { data: profileObj, error: profileErr } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', user.id)
                    .single();

                if (profileErr || !profileObj) {
                    throw profileErr || new Error("Profile not found");
                }

                setProfile(profileObj);

                // Fetch role-specific details
                if (profileObj.role === 'student') {
                    const { data: studentObj } = await supabase
                        .from('student_profiles')
                        .select('*')
                        .eq('profile_id', user.id)
                        .maybeSingle();
                    setRoleData(studentObj);
                } else if (profileObj.role === 'organiser') {
                    const { data: organiserObj } = await supabase
                        .from('organiser_profiles')
                        .select('*')
                        .eq('profile_id', user.id)
                        .maybeSingle();
                    setRoleData(organiserObj);
                }

            } catch (err) {
                console.error("Error fetching profile:", err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchProfile();
    }, [navigate]);

    const handleLogout = async () => {
        if (onLogout) {
            await onLogout();
        } else {
            await supabase.auth.signOut();
            navigate('/login', { replace: true });
        }
    };

    if (loading) {
        return (
            <div className="dashboard-container" style={{ textAlign: 'center', padding: '60px 24px' }}>
                <p style={{ color: 'var(--text-secondary)' }}>Loading user profile...</p>
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="dashboard-container" style={{ textAlign: 'center', padding: '60px 24px' }}>
                <div className="glass-card" style={{ maxWidth: 480, margin: '0 auto', padding: 40 }}>
                    <h2>Profile Not Found</h2>
                    <p style={{ margin: '12px 0 24px' }}>Please log in or complete your role onboarding first.</p>
                    <button className="button button-primary" onClick={() => navigate('/login')}>
                        Go to Sign In
                    </button>
                </div>
            </div>
        );
    }

    const backLink = profile.role === 'student' ? '/studentDashboard' : '/organiserDashboard';

    return (
        <div className="dashboard-container" style={{ maxWidth: 860 }}>
            {/* Header Navigation Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
                <Link to={backLink} className="button button-outline" style={{ padding: '8px 18px', fontSize: '0.88rem' }}>
                    <ArrowLeft size={16} />
                    <span>Back to Dashboard</span>
                </Link>

                <div style={{ display: 'flex', gap: 10 }}>
                    <button
                        className="button button-secondary"
                        onClick={() => navigate("/editProfile")}
                        style={{ padding: '8px 18px', fontSize: '0.88rem' }}
                    >
                        <Pencil size={15} />
                        <span>Edit Profile</span>
                    </button>
                    <button
                        className="button button-outline"
                        onClick={handleLogout}
                        style={{ padding: '8px 18px', fontSize: '0.88rem', borderColor: 'rgba(239, 68, 68, 0.4)', color: '#fca5a5' }}
                    >
                        <LogOut size={15} />
                        <span>Sign Out</span>
                    </button>
                </div>
            </div>

            {/* Main Profile Card */}
            <div className="glass-card" style={{ padding: 36, marginBottom: 28 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginBottom: 30, flexWrap: 'wrap' }}>
                    <div style={{
                        width: 80,
                        height: 80,
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, #8B5CF6, #EC7BFA)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '2rem',
                        fontWeight: 700,
                        color: '#FFFFFF',
                        boxShadow: '0 0 25px rgba(168, 85, 247, 0.4)'
                    }}>
                        {profile.name ? profile.name.charAt(0).toUpperCase() : 'U'}
                    </div>

                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
                            <h1 style={{ fontSize: '1.8rem', margin: 0 }}>{profile.name}</h1>
                            <span style={{
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.06em',
                                padding: '4px 12px',
                                borderRadius: '9999px',
                                background: profile.role === 'student' ? 'rgba(139, 92, 246, 0.2)' : 'rgba(236, 123, 250, 0.2)',
                                color: profile.role === 'student' ? 'var(--primary-violet)' : 'var(--accent-magenta)',
                                border: '1px solid currentColor'
                            }}>
                                {profile.role === 'student' ? 'Student Scholar' : 'Campus Organiser'}
                            </span>
                        </div>
                        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>{profile.email}</p>
                    </div>
                </div>

                {/* Contact Information */}
                <div className="form-section-title" style={{ marginTop: 0 }}>
                    <Phone size={18} />
                    <span>Contact Information</span>
                </div>

                <div className="form-grid-2" style={{ marginBottom: 24 }}>
                    <div style={{ background: 'rgba(22, 15, 44, 0.6)', padding: '14px 18px', borderRadius: 12, border: '1px solid var(--border)' }}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: 2 }}>Email</span>
                        <strong style={{ fontSize: '0.95rem' }}>{profile.email}</strong>
                    </div>

                    <div style={{ background: 'rgba(22, 15, 44, 0.6)', padding: '14px 18px', borderRadius: 12, border: '1px solid var(--border)' }}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: 2 }}>Phone</span>
                        <strong style={{ fontSize: '0.95rem' }}>{profile.phone || "Not provided"}</strong>
                    </div>
                </div>

                {/* Role Specific Details: Student */}
                {profile.role === 'student' && roleData && (
                    <>
                        <div className="form-section-title">
                            <GraduationCap size={18} />
                            <span>Academic Details</span>
                        </div>

                        <div className="form-grid-2" style={{ marginBottom: 24 }}>
                            <div style={{ background: 'rgba(22, 15, 44, 0.6)', padding: '14px 18px', borderRadius: 12, border: '1px solid var(--border)' }}>
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: 2 }}>Department</span>
                                <strong>{roleData.department || "N/A"}</strong>
                            </div>

                            <div style={{ background: 'rgba(22, 15, 44, 0.6)', padding: '14px 18px', borderRadius: 12, border: '1px solid var(--border)' }}>
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: 2 }}>Year of Study</span>
                                <strong>Year {roleData.year || "N/A"}</strong>
                            </div>

                            <div style={{ background: 'rgba(22, 15, 44, 0.6)', padding: '14px 18px', borderRadius: 12, border: '1px solid var(--border)' }}>
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: 2 }}>Registration Number</span>
                                <strong>{roleData.register_number || "N/A"}</strong>
                            </div>

                            <div style={{ background: 'rgba(22, 15, 44, 0.6)', padding: '14px 18px', borderRadius: 12, border: '1px solid var(--border)' }}>
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: 2 }}>Skills / Interests</span>
                                <strong>{roleData.skills || "N/A"}</strong>
                            </div>
                        </div>
                    </>
                )}

                {/* Role Specific Details: Organiser */}
                {profile.role === 'organiser' && roleData && (
                    <>
                        <div className="form-section-title">
                            <Briefcase size={18} />
                            <span>Organiser Credentials</span>
                        </div>

                        <div className="form-grid-2" style={{ marginBottom: 24 }}>
                            <div style={{ background: 'rgba(22, 15, 44, 0.6)', padding: '14px 18px', borderRadius: 12, border: '1px solid var(--border)' }}>
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: 2 }}>Organization / Club</span>
                                <strong>{roleData.organisation_name || roleData.organization_name || "N/A"}</strong>
                            </div>

                            <div style={{ background: 'rgba(22, 15, 44, 0.6)', padding: '14px 18px', borderRadius: 12, border: '1px solid var(--border)' }}>
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: 2 }}>Experience</span>
                                <strong>{roleData.experience !== undefined ? `${roleData.experience} Years` : "N/A"}</strong>
                            </div>

                            <div style={{ background: 'rgba(22, 15, 44, 0.6)', padding: '14px 18px', borderRadius: 12, border: '1px solid var(--border)' }}>
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: 2 }}>Organiser ID</span>
                                <strong>{roleData.organisation_number || roleData.organiser_number || "N/A"}</strong>
                            </div>
                        </div>
                    </>
                )}

                {/* Social Links */}
                {roleData && (
                    <>
                        <div className="form-section-title">
                            <Link2 size={18} />
                            <span>Social Handles & Portfolio</span>
                        </div>

                        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                            {roleData.linkedin_url && (
                                <a
                                    href={roleData.linkedin_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="button button-outline"
                                    style={{ fontSize: '0.85rem', padding: '8px 16px' }}
                                >
                                    <span>LinkedIn</span>
                                    <ExternalLink size={14} />
                                </a>
                            )}

                            {roleData.github_url && (
                                <a
                                    href={roleData.github_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="button button-outline"
                                    style={{ fontSize: '0.85rem', padding: '8px 16px' }}
                                >
                                    <span>GitHub</span>
                                    <ExternalLink size={14} />
                                </a>
                            )}

                            {roleData.portfolio_url && (
                                <a
                                    href={roleData.portfolio_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="button button-outline"
                                    style={{ fontSize: '0.85rem', padding: '8px 16px' }}
                                >
                                    <span>Portfolio</span>
                                    <ExternalLink size={14} />
                                </a>
                            )}

                            {!roleData.linkedin_url && !roleData.github_url && !roleData.portfolio_url && (
                                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No professional links added yet.</p>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

export default Profile;
