import {Link} from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import {useState} from 'react';
import { supabase } from '../supabaseClient';
import PasswordVisibilityToggle from '../components/PasswordVisibilityToggle';


function Login(){
    const navigate = useNavigate();
    const [email, setEmail]= useState("");
    const [password, setPassword]= useState("");
    const [showpass,setShowpass]=useState(false);
    const [loading, setLoading]=useState(false);


    const handleLogin = async () => {
        
        if(password==="" && email===""){
            alert("Enter both Email and password to proceed");
            return;
        }
        else if(email===""){
          alert("Please enter a Email");
          return;
        }
        const cleanEmail = email.trim().toLowerCase();
        if(!cleanEmail.endsWith("@citchennai.net") && !cleanEmail.endsWith("@gmail.com") && !cleanEmail.endsWith("@email.com")){
            alert('Enter a valid email/gmail');
            return;
        }
        else if(password===""){
            alert("Please Enter your password");
            return;
        }
        
        setLoading(true);
        const { data, error } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password
        });

        if (error) {
            alert(error.message);
            setLoading(false);
            return;
        }

        if (data.user) {
            // Check if email is verified
            if (!data.user.email_confirmed_at) {
                await supabase.auth.signOut();
                alert("Please verify your email before logging in. Check your inbox for the verification link.");
                setLoading(false);
                return;
            }

            // Fetch user role from profiles
            const { data: profile, error: profileError } = await supabase
                .from('profiles')
                .select('role')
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
                    alert('You are logged in! Please complete your student profile.');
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
                    alert('You are logged in! Please complete your organiser profile.');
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

            alert('You are logged in!');
            navigate(profile.role === 'student' ? '/studentDashboard' : '/organiserDashboard', {
                state: {
                    userId: data.user.id,
                    username: email
                }
            });
        }
        setLoading(false);
    }
         
    return(
        <>
        <h1>Welcome to Login page</h1>
                <label>Email:</label>
                <input type="email" placeholder="Enter your mail" onChange={(e)=>setEmail(e.target.value)}/>
                <br/><br/>
                <label>Password:</label>
                <input type={showpass ? "text" : "password"}  placeholder="Enter your password"  onChange={(e)=>setPassword(e.target.value)} />
                <PasswordVisibilityToggle isVisible={showpass} onToggle={() => setShowpass(!showpass)} />
                <h5>Forgot Password? <Link to="/forgot-password">click here </Link></h5>
                <br/>
                <button disabled={loading} onClick={handleLogin}>
                    {loading ? "Logging in..." : "Login"}
                </button>
        </>
    )
}

export default Login;