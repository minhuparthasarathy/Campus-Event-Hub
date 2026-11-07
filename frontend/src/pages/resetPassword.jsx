import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import { supabase } from '../supabaseClient';
import PasswordVisibilityToggle from '../components/PasswordVisibilityToggle';

function ResetPassword(){
    const [pass,setPass]=useState("");
    const [cpass,setCpass]=useState("");
    const [showpass,setShowpass]=useState(false);
    const [loading, setLoading] = useState(false);
    const navigate=useNavigate();

    const HandleSubmit=async(e)=>{
        e.preventDefault();
      
        if(pass!==cpass){
            alert("The password entered in 'Password' and 'Confirm password' must be the same");
            return;
        }

        if(pass.length < 6){
            alert("Password must be at least 6 characters long");
            return;
        }

        setLoading(true);
        const { error } = await supabase.auth.updateUser({ password: pass });

        if (error) {
            alert("Failed to reset password: " + error.message);
        } else {
            alert("Password changed successfully! Please log in with your new password.");
            navigate("/login");
        }
        setLoading(false);
    }

    return(
        <>
        <h2>Reset Pasword</h2>
        <label><span>*</span>New Password:
        <input type={showpass ? "text" : "password"} placeholder="Enter your new password" required onChange={(e)=>setPass(e.target.value)}/>
        <PasswordVisibilityToggle isVisible={showpass} onToggle={() => setShowpass(!showpass)} />
        </label>
        <br/><br/>
        <label><span>*</span>Confirm Password:
        <input type={showpass ? "text" : "password"} placeholder="Confirm your new password" required onChange={(e)=>setCpass(e.target.value)}/>
        <PasswordVisibilityToggle isVisible={showpass} onToggle={() => setShowpass(!showpass)} />
        </label>
        <br/><br/>
        <button disabled={loading} onClick={HandleSubmit}>
            {loading ? "Submitting..." : "Submit"}
        </button>

        </>
    )
}
export default ResetPassword;