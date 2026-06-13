import {useState} from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';

function Signup(){
    const navigate=useNavigate();
    const[name,setName]= useState("");
    const[email,setEmail]= useState("");
    const[password,setPassword]= useState("");
    const[conpassword,setConpassword]= useState("");
    const [showpass,setShowpass]=useState(false);
    const [role,setRole]=useState("");
    const [loading,setLoading]=useState(false);
    
    const handleSignup=async()=>{

    if(name==="" && email==="" && password==="" && conpassword===""){
        alert("Fill all the fields to create an account ");
        return;
    }

    else if(name===""){
        alert("Enter your name to Proceed");
        return;
    }

    else if(email===""){
        alert("Enter your email to Proceed");
        return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if(!cleanEmail.endsWith("@citchennai.net") && !cleanEmail.endsWith("@gmail.com") && !cleanEmail.endsWith("@email.com")){
        alert('Enter a valid email/gmail');
        return;
    }

    else if(password===""){
        alert("Enter your password to Proceed");
        return;
    }

    else if(conpassword===""){
        alert("Confirm your password to Proceed");
        return;
    }

    else if(password !=conpassword){
        alert("The password entered in confirm password must be same as the password entered previously");
        return;
    }
    else if(role===""){
        alert("Please enter a Role");
        return;
    }

    setLoading(true);
    const userRole = role === "1" ? "student" : "organiser";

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
        alert(error.message);
        setLoading(false);
        return;
    }

    if (data.user) {
        // 2. Insert into profiles table
        const { error: profileError } = await supabase.from('profiles').insert([
            {
                id: data.user.id,
                name: name,
                email: cleanEmail,
                role: userRole
            }
        ]);

        if (profileError) {
            alert("Profile creation error: " + profileError.message);
            setLoading(false);
            return;
        }

        alert("An account was created successfully! Welcome to Campus connect hub!");
        navigate(userRole === "student" ? "/studentform" : "/organiserform", {
            state: {
                userId: data.user.id,
                email: cleanEmail,
                name: name
            }
        });
    }
    setLoading(false);
    }
    return (
        <>
        <h1>Welcome to Signup Page</h1>
        <form>
                <label>Name:</label>
                <input type="text" placeholder="Enter your name" onChange={(e)=>{setName(e.target.value)}}/>
                <br/><br/>
                <label>Email:</label>
                <input type="email" placeholder="Enter your email" onChange={(e)=>{setEmail(e.target.value)}}/>
                <br/><br/>
                <label><span>*</span>Role:
                <select onChange={(e) => setRole(e.target.value)}> 
                <option value="">Select</option>
                <option value="1">Student</option>
                <option value="2">Organiser</option>
                </select>
                </label>
                <br/><br/>
                <label>Password:</label>
                <input type={showpass ? "text" : "password"} placeholder="Enter your password" onChange={(e)=>{setPassword(e.target.value)}}/>
                <button type="button" onClick={()=>setShowpass(!showpass)}>{showpass ? "🙈" : "👁️"}</button>
                <br/><br/>
                <label>Confirm Password:</label>
                <input type={showpass ? "text" : "password"} placeholder="Confirm your password" onChange={(e)=>{setConpassword(e.target.value)}}/>
                <button type="button" onClick={()=>setShowpass(!showpass)}>{showpass ? "🙈" : "👁️"}</button>
                <br/><br/>
                <button type="button" disabled={loading} onClick={handleSignup}>
                    {loading ? "Creating..." : "Create an account"}
                </button>

                <p>Already have an account? <a href="/login">Login here</a></p>

        </form>
        </>
    )
}

export default Signup;