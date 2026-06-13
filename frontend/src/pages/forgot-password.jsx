import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import { supabase } from '../supabaseClient';

function ForgotPassword(){
    const [email,setEmail]=useState("");
    const [loading, setLoading] = useState(false);
    const navigate=useNavigate();

    const handleClick=async(e)=>{
        e.preventDefault();

        const cleanEmail = email.trim().toLowerCase();
        if(!cleanEmail.endsWith("@citchennai.net") && !cleanEmail.endsWith("@gmail.com") && !cleanEmail.endsWith("@email.com")){
            alert('Enter a valid email/gmail');
            return;
        }

        setLoading(true);
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
            redirectTo: window.location.origin + '/resetPassword'
        });

        if (error) {
            alert("Error sending reset link: " + error.message);
        } else {
            alert("Reset link has been sent to your email!");
            navigate("/login");
        }
        setLoading(false);
    }

    return (
        <>
        <h1>Forgot Password? Don't worry we are here to help you!</h1>
        <label><span>*</span>Email:
        <input type="email" placeholder="Enter your email" required onChange={(e)=>setEmail(e.target.value)}/>
        <br/><br/>
        </label>
        <button disabled={loading} onClick={handleClick}>
            {loading ? "Sending..." : "Send Reset Link"}
        </button>
        
        </>
    )
}

export default ForgotPassword;