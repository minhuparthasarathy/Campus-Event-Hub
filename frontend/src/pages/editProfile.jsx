import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
                    throw error || new Error("Profile not found");
                }

                setRole(profile.role);
                setName(profile.name || "");
                setPhone(profile.phone || "");

                if (profile.role === 'student') {
                    const { data: student } = await supabase
                        .from('student_profiles')
                        .select('*')
                        .eq('profile_id', user.id)
                        .maybeSingle();

                    if (student) {
                        setDob(student.dob || "");
                        
                        // Map gender string to option value
                        const genderVal = student.gender === "Male" ? "1" : student.gender === "Female" ? "2" : student.gender === "Others" ? "3" : "";
                        setGender(genderVal);
                        
                        // Map dept string to option value
                        const deptMap = { "CSE": "1", "ECE": "2", "AIDS": "3", "AIML": "4", "IT": "5", "CSBS": "6", "BME": "7" };
                        setDept(deptMap[student.department] || "");
                        
                        // Map year string to option value
                        const yearMap = { "I": "1", "II": "2", "III": "3", "IV": "4" };
                        setYear(yearMap[student.year] || "");
                        
                        setRegNo(student.register_number || "");
                        setSkills(student.skills || "");
                        setLinkedIn(student.linkedin_url || "");
                        setGithub(student.github_url || "");
                        setPortfolio(student.portfolio_url || "");
                    }
                } else if (profile.role === 'organiser') {
                    const { data: organiser } = await supabase
                        .from('organiser_profiles')
                        .select('*')
                        .eq('profile_id', user.id)
                        .maybeSingle();

                    if (organiser) {
                        setOrgName(organiser.organization_name || "");
                        setExperience(organiser.experience || "");
                        setOrgNo(organiser.organiser_number || "");
                    }
                }
            } catch (err) {
                console.error("Failed to load profile:", err.message);
            } finally {
                setLoading(false);
            }
        };

        loadProfileData();
    }, [navigate]);

    const handleSave = async (e) => {
        e.preventDefault();

        if (name.length <= 3) {
            alert('Name must be at least 3 characters long');
            return;
        }
        if (phone && phone.length !== 10) {
            alert("A valid phone number contains 10 digits");
            return;
        }

        setSaving(true);

        try {
            // 1. Update general profiles entry
            const { error: profileError } = await supabase
                .from('profiles')
                .upsert({
                    id: userId,
                    role: role,
                    name,
                    email,
                    phone
                });

            if (profileError) throw profileError;

            // 2. Update role-specific profile details
            if (role === 'student') {
                const { error: studentError } = await supabase
                    .from('student_profiles')
                    .upsert({
                        profile_id: userId,
                        dob: dob || null,
                        gender: gender === "1" ? "Male" : gender === "2" ? "Female" : gender === "3" ? "Others" : null,
                        department: dept === "1" ? "CSE" : dept === "2" ? "ECE" : dept === "3" ? "AIDS" : dept === "4" ? "AIML" : dept === "5" ? "IT" : dept === "6" ? "CSBS" : dept === "7" ? "BME" : null,
                        year: year === "1" ? "I" : year === "2" ? "II" : year === "3" ? "III" : year === "4" ? "IV" : null,
                        register_number: regNo,
                        skills,
                        linkedin_url: linkedIn,
                        github_url: github,
                        portfolio_url: portfolio
                    });

                if (studentError) throw studentError;
            } else if (role === 'organiser') {
                const { error: organiserError } = await supabase
                    .from('organiser_profiles')
                    .upsert({
                        profile_id: userId,
                        organization_name: orgName,
                        experience: parseInt(experience) || 0,
                        organiser_number: orgNo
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
        return <p>Loading profile details...</p>;
    }

    return (
        <>
        <h2>Edit Profile</h2>
        <form onSubmit={handleSave}>
            <h3>Basic Info</h3>
            <label>Name:
                <input type="text" placeholder="Enter your name" value={name} required onChange={(e) => setName(e.target.value)}/>
            </label>
            <br/><br/>
            <label>Email:
                <input type="email" value={email} readOnly disabled/>
            </label>
            <br/><br/>
            <label>Phone:
                <input type="tel" placeholder="Enter phone number" value={phone} onChange={(e) => setPhone(e.target.value)}/>
            </label>
            <br/><br/>
            <label>Role:
                <input type="text" value={role === 'student' ? 'Student' : 'Organiser'} readOnly disabled/>
            </label>
            <br/><br/>

            {role === 'student' && (
                <>
                <h3>Academic & Personal details</h3>
                <label>DOB:
                    <input type="date" value={dob} onChange={(e) => setDob(e.target.value)}/>
                </label>
                <br/><br/>
                <label>Gender:
                    <select value={gender} onChange={(e) => setGender(e.target.value)}>
                        <option value="">Select</option>
                        <option value="1">Male</option>
                        <option value="2">Female</option>
                        <option value="3">Others</option>
                    </select>
                </label>
                <br/><br/>
                <label>Department:
                    <select value={dept} onChange={(e) => setDept(e.target.value)}>
                        <option value="">Select</option>
                        <option value="1">CSE</option>
                        <option value="2">ECE</option>
                        <option value="3">AIDS</option>
                        <option value="4">AIML</option>
                        <option value="5">IT</option>
                        <option value="6">CSBS</option>
                        <option value="7">BME</option>
                    </select>
                </label>
                <br/><br/>
                <label>Year:
                    <select value={year} onChange={(e) => setYear(e.target.value)}>
                        <option value="">Select</option>
                        <option value="1">I</option>
                        <option value="2">II</option>
                        <option value="3">III</option>
                        <option value="4">IV</option>
                    </select>
                </label>
                <br/><br/>
                <label>Register number:
                    <input type="text" placeholder="Enter register number" value={regNo} onChange={(e) => setRegNo(e.target.value)}/>
                </label>
                <br/><br/>
                <label>Skills:
                    <textarea placeholder="Enter skills (comma separated)" value={skills} onChange={(e) => setSkills(e.target.value)}/>
                </label>
                <br/><br/>
                
                <h3>Social Handles</h3>
                <label>LinkedIn:
                    <input type="url" placeholder="Enter LinkedIn URL" value={linkedIn} onChange={(e) => setLinkedIn(e.target.value)}/>
                </label>
                <br/><br/>
                <label>GitHub:
                    <input type="url" placeholder="Enter GitHub URL" value={github} onChange={(e) => setGithub(e.target.value)}/>
                </label>
                <br/><br/>
                <label>Portfolio:
                    <input type="url" placeholder="Enter Portfolio URL" value={portfolio} onChange={(e) => setPortfolio(e.target.value)}/>
                </label>
                <br/><br/>
                </>
            )}

            {role === 'organiser' && (
                <>
                <h3>Organisation Details</h3>
                <label>Organisation/Club Name:
                    <input type="text" placeholder="Enter organisation/club name" value={orgName} required onChange={(e) => setOrgName(e.target.value)}/>
                </label>
                <br/><br/>
                <label>Experience (in Years):
                    <input type="number" placeholder="Enter years of experience" value={experience} onChange={(e) => setExperience(e.target.value)}/>
                </label>
                <br/><br/>
                <label>Organiser number:
                    <input type="text" placeholder="Enter organiser number" value={orgNo} onChange={(e) => setOrgNo(e.target.value)}/>
                </label>
                <br/><br/>
                </>
            )}
            
            <button type="submit" disabled={saving}>
                {saving ? "Saving Changes..." : "Save Changes"}
            </button>
            <button type="button" onClick={() => navigate("/profile")} style={{marginLeft: "10px"}}>Cancel</button>
        </form>
        </>
    );
}

export default EditProfile;