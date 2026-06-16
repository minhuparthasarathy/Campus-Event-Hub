import {useState, useEffect} from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../supabaseClient';

function Studentform(){
       const location = useLocation();
       const navigate = useNavigate();
       const stateData = location.state || {};

       const [userId, setUserId] = useState(stateData.userId || "");
       const [email, setEmail] = useState(stateData.email || "");
       const [name, setName] = useState(stateData.name || "");
       const [dob, setDob] = useState("");
       const [num, setNum] = useState("");
       const [regn, setRegn] = useState("");
       const [uname, setUname] = useState("");
       const [linkedIn, setLinkedIn] = useState("");
       const [github, setGithub] = useState("");
       const [portfolio, setPortfolio] = useState("");
       
       const [gender, setGender] = useState("");
       const [dept, setDept] = useState("");
       const [year, setYear] = useState("");
       const [skills, setSkills] = useState("");
       const [loading, setLoading] = useState(false);

        useEffect(() => {
            const checkSession = async () => {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    // Check if email is verified
                    if (!user.email_confirmed_at) {
                        alert("Please verify your email before completing your profile. Check your inbox for the verification link.");
                        navigate('/login');
                        return;
                    }

                    setUserId(user.id);
                    setEmail(user.email);
                    // Fetch current profiles name
                    const { data: profile } = await supabase
                        .from('profiles')
                        .select('name')
                        .eq('id', user.id)
                        .single();
                    if (profile && !name) {
                        setName(profile.name);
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
              const nameRegex = /^[A-Za-z\s]*$/;
              const birthYear = new Date(dob).getFullYear();
              const currentYear = new Date().getFullYear();
              const regex = /^[0-9]+$/;

            const cleanEmail = email.trim().toLowerCase();
            if(!cleanEmail.endsWith("@citchennai.net") && !cleanEmail.endsWith("@gmail.com") && !cleanEmail.endsWith("@email.com")){
                alert('Enter a valid email/gmail');
                return;
            }
           else if(name.length<=3){
              alert('Name must be atleast 3 characters long');
              return;
           }

           else if (!nameRegex.test(name)) {
             alert("Only letters are allowed (no numbers or special characters)");
             return;
           }

           else if (currentYear - birthYear < 18) {
              alert("You must be atleast 18 years old to apply");
              return;
           }
           else if(num.length>10 || num.length<10){
              alert("A valid phone number contains 10 digits");
              return;
           }
           else if(regn.length<5){
              alert("A valid register number contains minimum of 5 digits");
              return;
           }
           else if(!regex.test(regn)){
              alert("Only numbers are allowed (no characters or special characters)");
              return;
           }
           else if(uname.length<3){
              alert('Name must be atleast 3 characters long');
              return;
           }

             else if (linkedIn && !linkedIn.includes("linkedin.com")) {
                alert("Enter a valid LinkedIn URL");
                return;
              }

            else if (github && !github.includes("github.com")) {
                alert("Enter a valid GitHub URL");
                return;
             }

            else if (portfolio && !portfolio.startsWith("https://")) {
               alert("Portfolio URL must start with https://");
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
                alert("Onboarding failed: " + err.message);
            } finally {
                setLoading(false);
            }
       };

       return(
       <>
        <form onSubmit={handleform}>

        <h2>Student Form</h2>

        <h3>Personal Details</h3>
        <label><span>*</span>Name:
        <input type="text" placeholder="Enter your name" value={name} required onChange={(e)=>setName(e.target.value)}/>
        </label>
        <br/><br/>
        <label><span>*</span>DOB:
        <input type="date" required onChange={(e)=>setDob(e.target.value)}/>
        </label>
        <br/><br/>
        <label><span>*</span>Gender:
        <select required onChange={(e)=>setGender(e.target.value)}> 
               <option value="">Select</option>
               <option value="1">Male</option>
               <option value="2">Female</option>
               <option value="3">Others</option>
               
        </select>
        </label>

        <h3>Contact Information</h3>
        <label><span>*</span>Email/Gmail:
               <input type="email" placeholder="Enter your Email/Gmail" value={email} required readOnly/>
        </label>
        <br/><br/>
        <label><span>*</span>Phone number:
               <input type="tel" placeholder="Enter your Phone number" required onChange={(e)=>setNum(e.target.value)}/>
        </label>

        <h3>Academic Details</h3>
        <label><span>*</span>Department
        <select required onChange={(e)=>setDept(e.target.value)}>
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
        <label><span>*</span>Year:
        <select required onChange={(e)=>setYear(e.target.value)}>
               <option value="">Select</option>
               <option value="1">I</option>
               <option value="2">II</option>
               <option value="3">III</option>
               <option value="4">IV</option>
        </select>
        </label>
        <br/><br/>
        <label><span>*</span>Register number
               <input type="text" placeholder="Enter your Register number" required onChange={(e)=>setRegn(e.target.value)}/>
        </label>

        <h3>Account Setup</h3>
        <label><span>*</span>Username:
       <input type="text" placeholder="Enter username" required onChange={(e)=>setUname(e.target.value)}/>
        </label>
        <br/><br/>
        <label>Skills:
               <textarea placeholder="Enter your skill (comma seperated). Eg:React,Java,Python" rows="5" cols="20" onChange={(e)=>setSkills(e.target.value)}></textarea> 
        </label>
        <br/><br/>
         <label>Social Handles:
                <br/><br/>
                <label>LinkedIn:</label><input type="url" placeholder="Enter your LinkedIn URL Eg: https://linkedin.com/in/username" onChange={(e)=>setLinkedIn(e.target.value)}/>
                <br/><br/>
                <label>Github:</label><input type="url" placeholder="Enter your GitHub URL Eg: https://github.com/username" onChange={(e)=>setGithub(e.target.value)}/>
                <br/><br/>
                <label>Portfolio:</label><input type="url" placeholder="Enter your Portfolio URL Eg: https://yourportfolio.com" onChange={(e)=>setPortfolio(e.target.value)}/>
        </label>
        <br/><br/>
        <button type="submit" disabled={loading}>
            {loading ? "Submitting..." : "Submit"}
        </button>
       </form>
       </>
       );
}

export default Studentform;