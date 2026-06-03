import {useState} from 'react';
import {useNavigate} from 'react-router-dom';

function ResetPassword(){
    const [pass,setPass]=useState("");
    const [cpass,setCpass]=useState("");
    const [showpass,setShowpass]=useState(false);
    const navigate=useNavigate();

    const HandleSubmit=(e)=>{
              e.preventDefault();
            
              if(pass!=cpass){
                alert("The password entered in 'Password' and 'Confirm password' must be the same");
                return;
              }
              else{
                alert("Password changed successfully!");
                navigate("/studentDashboard");
              }
              
            }

    return(
        <>
        <h2>Reset Pasword</h2>
        <label><span>*</span>New Password:
        <input type="password" type={showpass ? "text" : "password"} placeholder="Enter your new password" required onChange={(e)=>setPass(e.target.value)}/>
        <button type="button" onClick={()=>setShowpass(!showpass)}>{showpass ? "🙈" : "👁️"}</button>
        </label>
        <br/><br/>
        <label><span>*</span>Confirm Password:
        <input type="password" type={showpass ? "text" : "password"} placeholder="Confirm your new password" required onChange={(e)=>setCpass(e.target.value)}/>
        <button type="button" onClick={()=>setShowpass(!showpass)}>{showpass ? "🙈" : "👁️"}</button>
        </label>
        <br/><br/>
        <button onClick={HandleSubmit}>Submit</button>

        </>
    )
}
export default ResetPassword;