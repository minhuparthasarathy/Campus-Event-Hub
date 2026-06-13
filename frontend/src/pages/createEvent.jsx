import {useState} from 'react';
function CreateEvent(){
     const [email, setEmail]= useState("");
     const [num,setNum]=useState("");
     const [stime,setStime]=useState("");
     const [etime,setEtime]=useState("");
     const [image,setImage]=useState(null);
     const [url,setUrl]=useState("");

     const handleform=(e)=>{
              e.preventDefault();

              if(!email.endsWith("@citchennai.net")){
               alert('Enter a valid email/gmail');
               return;
              }
              else if(num.length>10 || num.length<10){
              alert("A valid phone number contains 10 digits");
              return;
              }
              else if(etime<=stime){
                alert("Enter valid Start and End time to the event");
                return;
              }
              else if (url && !url.startsWith("https://")) {
               alert("URL must start with https://");
               return;
              }
              else{
               alert("Event Created Successfully!");
              }
     }
    return(
        <>
        <h2>Create An Event</h2>
        <form onSubmit={handleform}>
            <label><span>*</span>Event Title: 
            <input type="text" placeholder="Enter Event Title" required/>
            </label>
            <br/><br/>
            <label><span>*</span>Event Description: 
            <textarea placeholder="Enter Event Description" minLength={50} maxLength={255} required/>
            </label>
            <br/><br/>
            <label><span>*</span>Event Category:
            <select required>
                <option value="">Select</option>
                <option value="1">Workshop</option>
                <option value="2">Hackathon</option>
                <option value="3">Cultural</option>
                <option value="4">Technical</option>
                <option value="5">Sports</option>
                <option value="6">Seminar</option>
            </select>
            </label>
            <br/><br/>
            <label><span>*</span>Event Organiser Name:
            <input type="text" placeholder="Enter Event Organiser Name" required/>
            </label>
            <br/><br/>
            <label>Clubs/Organisations (if any): 
            <input type="text" placeholder="Enter Clubs/Organisations Name"/>
            </label>
            <br/><br/>
            <label><span>*</span>Event Date:
            <input type="date" required min={new Date().toISOString().split("T")[0]}/>
            </label>
            <br/><br/>
            <label><span>*</span>Event Start Time:
            <input type="time" required onChange={(e)=>setStime(e.target.value)}/>
            </label>
            <br/><br/>
            <label><span>*</span>Event End Time:
            <input type="time" required onChange={(e)=>setEtime(e.target.value)}/>
            </label>
            <br/><br/>
            <label><span>*</span>Event Mode:
            <select required>
                <option value="">Select</option>
                <option value="1">Online</option>
                <option value="2">Offline</option>
                <option value="3">Hybrid</option>
            </select>
            </label>
            <br/><br/>
            <label>*Event Venue(Type 'meet' if it is an online event): 
            <input type="text" placeholder="Enter Event Venue" required/>
            </label>
            <br/><br/>
            <label><span>*</span>Maximum Participants: 
            <input type="number" min="1" placeholder="Enter Maximum Participants" required/>
            </label>
            <br/><br/>
            <label><span>*</span>Event Registration Deadline:
            <input type="datetime-local" required/>
            </label>
            <br/><br/>
            <label><span>*</span>Contact Email:
            <input type="email" placeholder="Enter Contact Email" required onChange={(e)=>setEmail(e.target.value)}/>
            </label>
            <br/><br/>
            <label><span>*</span>Contact Phone:
            <input type="tel" placeholder="Enter Contact Phone Number" required onChange={(e)=>setNum(e.target.value)}/>
            </label>
            <br/><br/>
            <label>Event Banner:
            <input type="file" accept='image/*' onChange={(e)=>setImage(URL.createObjectURL(e.target.files[0]))}/>
            </label>
            <br/><br/>
            {image && (<img src={image} alt="preview" width="200"/>)}
            <br/><br/>
            <label><span>*</span>Event Type:
            <select required>
                <option value="">Select</option>
                <option value="1">Free</option>
                <option value="2">Paid</option>
            </select>
            </label>
            <br/><br/>
            <label><span>*</span>Certificate Available?:
            <select required>
                <option value="">Select</option>
                <option value="1">Yes</option>
                <option value="2">No</option>
            </select>
            </label>
            <br/><br/>
            <label><span>*</span>Event URL:
            <input type="url" placeholder="Enter Event URL" required onChange={(e)=>setUrl(e.target.value)}/>
            </label>
            <br/><br/>
            <button type="submit">Submit</button>
        </form>
        </>
    )
}
export default CreateEvent;