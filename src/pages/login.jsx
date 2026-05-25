import {Link} from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import {useState} from 'react';


function Login(){
    const navigate = useNavigate();
    const [email, setEmail]= useState("");
    const [password, setPassword]= useState("");
    const [showpass,setShowpass]=useState(false);


    const handleLogin = () => {
        
        if(password==="" && email===""){
            alert("Enter both Email and password to proceed");
            return;
        }
        else if(email===""){
          alert("Please enter a Email");
          return;
        }
        else if(!email.endsWith('@gmail.com') && !email.endsWith('@email.com')){
            alert('Enter a valid email/gmail');
            return;
        }
        else if(password===""){
            alert("Please Enter your password");
            return;
        }
        
        alert('You are logged in!');
        navigate('/studentDashboard',{
            state:{
                username:email
            }
        });
    }
         
    return(
        <>
        <h1>Welcome to Login page</h1>
                <label>Email:</label>
                <input type="email" placeholder="Enter your mail" onChange={(e)=>setEmail(e.target.value)}/>
                <br/><br/>
                <label>Password:</label>
                <input type={showpass ? "text" : "password"}  placeholder="Enter your password"  onChange={(e)=>setPassword(e.target.value)} />
                <button type="button" onClick={()=>setShowpass(!showpass)}>{showpass ? "🙈" : "👁️"}</button>
                <h5>Forgot Password? <Link to="/forgot-password">click here </Link></h5>
                <br/>
                <button onClick={handleLogin}>Login</button>
        </>
    )
}

export default Login;