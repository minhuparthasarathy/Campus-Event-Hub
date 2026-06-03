import {useState} from 'react';
import {useNavigate} from 'react-router-dom';

function ForgotPassword(){
    const [email,setEmail]=useState("");
    const navigate=useNavigate();

    const handleClick=(e)=>{
              e.preventDefault();

              if(!email.endsWith('@gmail.com') && !email.endsWith('@email.com')){
               alert('Enter a valid email/gmail');
               return;
              }
              else{
               alert("Reset link has been sent to your mail...");
               navigate("/ResetPassword");
              }
            }

    return (
        <>
        <h1>Forgot Password? Don't worry we are here to help you!</h1>
        <label><span>*</span>Email:
        <input type="email" placeholder="Enter your email" required onChange={(e)=>setEmail(e.target.value)}/>
        <br/><br/>
        </label>
        <button onClick={handleClick}>Send Reset Link</button>
        
        </>
    )
}
export default ForgotPassword;