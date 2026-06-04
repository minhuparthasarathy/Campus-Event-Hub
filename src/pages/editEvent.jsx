import {useState} from 'react';
function EditEvent(){
     const [email, setEmail]= useState("");
     const [num,setNum]=useState("");
     const [stime,setStime]=useState("");
     const [etime,setEtime]=useState("");
     const [image,setImage]=useState(null);

     const handleform=(e)=>{
              e.preventDefault();

              if(!email.endsWith('@gmail.com') && !email.endsWith('@email.com')){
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
              else{
               alert("Event Updated Successfully!");
              }
     }
    return(
        <>
        <h2>Edit An Event</h2>
        <form onSubmit={handleform}>
            <label>Event Title: 
            <input type="text" placeholder="Enter Event Title" />
            </label>
            <br/><br/>
            <label>Event Description: 
            <textarea placeholder="Enter Event Description" minLength={50} maxLength={255} />
            </label>
            <br/><br/>
            <label>Event Category:
            <select>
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
            <label>Event Organiser Name:
            <input type="text" placeholder="Enter Event Organiser Name" />
            </label>
            <br/><br/>
            <label>Clubs/Organisations (if any): 
            <input type="text" placeholder="Enter Clubs/Organisations Name"/>
            </label>
            <br/><br/>
            <label>Event Date:
            <input type="date" min={new Date().toISOString().split("T")[0]}/>
            </label>
            <br/><br/>
            <label>Event Start Time:
            <input type="time" onChange={(e)=>setStime(e.target.value)}/>
            </label>
            <br/><br/>
            <label>Event End Time:
            <input type="time" onChange={(e)=>setEtime(e.target.value)}/>
            </label>
            <br/><br/>
            <label>Event Mode:
            <select>
                <option value="">Select</option>
                <option value="1">Online</option>
                <option value="2">Offline</option>
                <option value="3">Hybrid</option>
            </select>
            </label>
            <br/><br/>
            <label>Event Venue(Type 'meet' if it is an online event): 
            <input type="text" placeholder="Enter Event Venue"/>
            </label>
            <br/><br/>
            <label>Maximum Participants: 
            <input type="number" min="1" placeholder="Enter Maximum Participants" />
            </label>
            <br/><br/>
            <label>Event Registration Deadline:
            <input type="datetime-local"/>
            </label>
            <br/><br/>
            <label>Contact Email:
            <input type="email" placeholder="Enter Contact Email" onChange={(e)=>setEmail(e.target.value)}/>
            </label>
            <br/><br/>
            <label>Contact Phone:
            <input type="tel" placeholder="Enter Contact Phone Number" onChange={(e)=>setNum(e.target.value)}/>
            </label>
            <br/><br/>
            <label>Event Banner:
            <input type="file" accept='image/*' onChange={(e)=>setImage(URL.createObjectURL(e.target.files[0]))}/>
            </label>
            <br/><br/>
            {image && (<img src={image} alt="preview" width="200"/>)}
            <br/><br/>
            <label>Event Type:
            <select>
                <option value="">Select</option>
                <option value="1">Free</option>
                <option value="2">Paid</option>
            </select>
            </label>
            <br/><br/>
            <label>Certificate Available?:
            <select>
                <option value="">Select</option>
                <option value="1">Yes</option>
                <option value="2">No</option>
            </select>
            </label>
            <br/><br/>
            <button type="submit">Save Changes</button>
        </form>
        </>
    )
}
export default  EditEvent;