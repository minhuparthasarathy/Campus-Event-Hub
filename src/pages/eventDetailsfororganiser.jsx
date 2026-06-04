import {useNavigate} from 'react-router-dom';

function EventDetailsfororganiser(){
       const event = {
            title: "AI WORKSHOP",
            type: "Online",
            status: "Upcoming",
            date: "9/6/2026",
            time: "8 a.m",
            mode: "Google Meet",
            description: "Introductory AI workshop for beginners.",
            registration_count: "1000",
            seats_left:"389",
            }
            ;
        const navigate=useNavigate();

       const HandleDelete=()=>{
             const isConfirmed=confirm("Are you sure to delete the event? changes cannot be undone..");
            
             if(isConfirmed){
                alert("Event Deleted Successfully!");
                navigate('/organiserDashboard');
             }

       }

       const HandleEdit=()=>{
            navigate('/editEvent');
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

          <h3>Registration Count</h3>
          <p>Total Registrations : {event.registration_count}</p>
          <p>Seats left : {event.seats_left}</p>
    

          <button onClick={HandleDelete}>Delete Event</button>
          <button onClick={HandleEdit}>Edit Event</button>



        </>
      )
}
export default EventDetailsfororganiser;