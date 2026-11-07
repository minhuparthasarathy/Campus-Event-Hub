import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';

function Profile(){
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

                // Check if email is verified
                if (!user.email_confirmed_at) {
                    alert("Please verify your email before accessing your profile. Check your inbox for the verification link.");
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
        await supabase.auth.signOut();
        alert("Logged out successfully!");
        navigate('/login');
    };

    if (loading) {
        return <p>Loading profile...</p>;
    }

    if (!profile) {
        return (
            <>
                <h2>Your Profile</h2>
                <p>Profile not found or not initialized. Please complete onboarding first.</p>
                <button onClick={() => navigate('/login')}>Login / Onboard</button>
            </>
        );
    }

    return(
        <>
        <h2>Your Profile</h2>
        <h3>Basic Info</h3>
        <button onClick={() => navigate("/editProfile")} style={{marginBottom: "10px"}}>Edit profile</button>
        <br/>
        {profile.role !== 'student' && (
            <img src="https://images.icon-icons.com/2483/PNG/512/user_icon_149851.png" alt="userimage" height="200" width="200"/>
        )}
        <p><strong>Username:</strong> {profile.name}</p>
        <p><strong>Email:</strong> {profile.email}</p>
        <p><strong>Phone:</strong> {profile.phone || "N/A"}</p>
        <p><strong>Role:</strong> {profile.role === 'student' ? 'Student' : 'Organiser'}</p>

        {profile.role === 'student' && roleData && (
            <>
            <h3>Student Details</h3>
            <p><strong>DOB:</strong> {roleData.dob || "N/A"}</p>
            <p><strong>Gender:</strong> {roleData.gender || "N/A"}</p>
            <p><strong>Department:</strong> {roleData.department || "N/A"}</p>
            <p><strong>Year:</strong> {roleData.year || "N/A"}</p>
            <p><strong>Register Number:</strong> {roleData.register_number || "N/A"}</p>
            <p><strong>Skills:</strong> {roleData.skills || "N/A"}</p>

            <h3>Social Handles</h3>
            <p><strong>LinkedIn:</strong> {roleData.linkedin_url ? <a href={roleData.linkedin_url} target="_blank" rel="noreferrer">{roleData.linkedin_url}</a> : "N/A"}</p>
            <p><strong>GitHub:</strong> {roleData.github_url ? <a href={roleData.github_url} target="_blank" rel="noreferrer">{roleData.github_url}</a> : "N/A"}</p>
            <p><strong>Portfolio:</strong> {roleData.portfolio_url ? <a href={roleData.portfolio_url} target="_blank" rel="noreferrer">{roleData.portfolio_url}</a> : "N/A"}</p>
            </>
        )}

        {profile.role === 'organiser' && roleData && (
            <>
            <h3>Organiser Details</h3>
            <p><strong>Organisation/Club Name:</strong> {roleData.organization_name || "N/A"}</p>
            <p><strong>Experience:</strong> {roleData.experience !== undefined ? `${roleData.experience} Years` : "N/A"}</p>
            <p><strong>Organiser Number:</strong> {roleData.organiser_number || "N/A"}</p>
            </>
        )}

        <br/>
        <button onClick={handleLogout}>Logout</button>

        <p><i>Keep your account details updated</i></p>
        <p>Campus Connect Hub @2026 all rights reserved</p>

        </>
    );
}

export default Profile;