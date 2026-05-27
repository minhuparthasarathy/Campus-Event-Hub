import {useState} from 'react';

function Organiserform(){
       const [email, setEmail]= useState("");
       const [name,setName]=useState("");
       const [dob,setDob]=useState("");
       const [num,setNum]=useState("");
       const [orgno,setOrgno]=useState("");
       const [uname,setUname]=useState("");
       const [linkedIn,setLinkedIn]=useState("");
       const [github,setGithub]=useState("");
       const [portfolio,setPortfolio]=useState("");
       const [org,setOrg]=useState("");
       const [yr,setYr]=useState("");


       const handleform=(e)=>{
              e.preventDefault();
              const nameRegex = /^[A-Za-z\s]*$/;
              const birthYear = new Date(dob).getFullYear();
              const currentYear = new Date().getFullYear();
              const regex = /^[0-9]+$/;
           
            if(org=="" || org.length <=3){
                alert("Enter a Valid Club/Organisation name");
                return;
            }

           else if(!email.endsWith('@gmail.com') && !email.endsWith('@email.com')){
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
           else if(yr<0 || yr>100){
            alert("Enter a valid experience");
            return;
           }
           else if(orgno.length<5){
              alert("A valid Organiser number contains minimum of 5 digits");
              return;
           }
           else if(!regex.test(orgno)){
              alert("Only numbers are allowed (no characters or special characters)");
              return;
           }
           else if(uname.length<3){
              alert('Name must be atleast 3 characters long');
              return;
           }

            else if (!linkedIn.includes("linkedin.com")) {
               alert("Enter a valid LinkedIn URL");
               return;
             }

           else if (!github.includes("github.com")) {
               alert("Enter a valid GitHub URL");
               return;
            }

            else if (portfolio && !portfolio.startsWith("https://")) {
               alert("Portfolio URL must start with https://");
               return;
            }
            else{
               alert("Form submitted successfully");
            }
       };

       return(
       <>
       <form onSubmit={handleform}>

       <h2>Organiser Form</h2>

       <h3>Personal Details</h3>
       <label>*Name:
       <input type="text" placeholder="Enter your name" required onChange={(e)=>setName(e.target.value)}/>
       </label>
       <br/><br/>
       <label>*DOB:
       <input type="date" required onChange={(e)=>setDob(e.target.value)}/>
       </label>
       <br/><br/>
       <label>*Gender:
       <select>
              <option value="">Select</option>
              <option value="1">Male</option>
              <option value="2">Female</option>
              <option value="3">Others</option>
              
       </select>
       </label>

       <h3>Contact Information</h3>
       <label>*Organisation/Club Name:
        <input type="text" placeholder="Enter your org/club name" required onChange={(e)=>setOrg(e.target.value)}/>
       </label>
       <br/><br/>
       <label>*Email/Gmail:
              <input type="email" placeholder="Enter your Email/Gmail" required onChange={(e)=>setEmail(e.target.value)}/>
       </label>
       <br/><br/>
       <label>*Phone number:
              <input type="tel" placeholder="Enter your Phone number" required onChange={(e)=>setNum(e.target.value)}/>
       </label>

       <h3>Academic Details</h3>
       <label>*Department
       <select required>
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
       <label>*Experience (in Years):
       <input type="number" min="1" placeholder="Enter your years of experience Eg.4 years" required onChange={(e)=>setYr(e.target.value)}/>
       </label>
       <br/><br/>
       <label>*Organiser number
              <input type="text" placeholder="Enter your Organiser number" required onChange={(e)=>setOrgno(e.target.value)}/>
       </label>

       <h3>Account Setup</h3>
       <label>*Username:
      <input type="text" placeholder="Enter username" required onChange={(e)=>setUname(e.target.value)}/>
       </label>
       <br/><br/>
       <label>*Skills:
              <textarea placeholder="Enter your skill (comma seperated). Eg:React,Java,Python" rows="5" cols="20" required></textarea> 
       </label>
       <br/><br/>
       <label>Social Handles (*All fields are mandatory):
              <br/><br/>
              <label>*LinkedIn:</label><input type="url" placeholder="Enter your LinkedIn URL Eg: https://linkedin.com/in/username" required onChange={(e)=>setLinkedIn(e.target.value)}/>
              <br/><br/>
              <label>*Github:</label><input type="url" placeholder="Enter your GitHub URL Eg: https://github.com/username" onChange={(e)=>setGithub(e.target.value)}/>
              <br/><br/>
              <label>*Portfolio:</label><input type="url" placeholder="Enter your Portfolio URL Eg: https://yourportfolio.com" onChange={(e)=>setPortfolio(e.target.value)}/>
       </label>
       <br/><br/>
       <button type="submit">Submit</button>
       </form>
       </>
       );
}

export default Organiserform;