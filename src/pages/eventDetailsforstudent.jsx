import {useNavigate} from 'react-router-dom';

function EventDetailsforstudent(){
       const event = {
            title: "AI WORKSHOP",
            type: "Online",
            status: "Live",
            date: "9/6/2026",
            time: "8 a.m",
            mode: "Google Meet",
            description: "Introductory AI workshop for beginners.",
            rules: ["Must join 5 min early", "Camera optional"],
            organizer: {
                name: "Tech Club",
                phone: "9876543210"
             }
            }
            ;
        const navigate=useNavigate();

       const HandleRegister=()=>{
             alert("Registration Successful!");
             navigate("/");

       }
      return(
        <>
          <h2>Event Details</h2>
          <h4>Event: {event.title}</h4>
          <p>Event Type: {event.type}</p>
          <p>Status : {event.status}</p>

          <h3>Info About Event</h3>
          <p>Date: {event.date}</p>
          <p>Time : {event.time}</p>
          <p>Mode: {event.mode}</p>

          <p>About The Event:{event.description}</p>

          <h2>RULES:</h2>
          <ul>
           {event.rules.map((rule,index) => (
              <li key={index}>{rule}</li>
            ))}
          </ul>

          <h3>Organizer Info:</h3>
          <p>Organizer Name: {event.organizer.name} </p>
          <p>Phone Number: {event.organizer.phone}</p>
    

          <button onClick={HandleRegister}>Register/Join</button>



        </>
      )
}
export default EventDetailsforstudent;