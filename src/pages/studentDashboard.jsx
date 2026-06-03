import {useNavigate} from 'react-router-dom';
function StudentDashboard(){
    const navigate=useNavigate();

    return(
        <>
        <h3>Welcome back user!</h3>
        <div className="search-bar">
            <input type="text" placeholder="Search for courses..." />
        </div>
        <div className="info">
            <p>Events Registered : 3</p>
            <p>Upcoming Events : 2</p>
        </div>
        <h1>Upcoming Events</h1>
        <div className="Events">
            <h3>AI workshop</h3>
            <img src="https://static.vecteezy.com/system/resources/previews/066/726/161/non_2x/generic-image-placeholder-icon-mountains-sun-vector.jpg" alt="event img" height="200" width="200"/>
            <p>Join our 24-hour Hackathon and collaborate with innovators to build creative tech solutions, showcase your skills, and win exciting prizes!</p>
            <button>Register now!</button>
            <button onClick={()=>navigate("/eventDetailsforstudent")}>View Details</button>
        </div>
        <div className="Events">
            <h3>UI/UX workshop</h3>
            <img src="https://static.vecteezy.com/system/resources/previews/066/726/161/non_2x/generic-image-placeholder-icon-mountains-sun-vector.jpg" alt="event img" height="200" width="200"/>
            <p>Join our 24-hour Hackathon and collaborate with innovators to build creative tech solutions, showcase your skills, and win exciting prizes!</p>
            <button>Register now!</button>
            <button onClick={()=>navigate("/eventDetailsforstudent")}>View Details</button>
        </div>
        <div className="Events">
            <h3>ML workshop</h3>
            <img src="https://static.vecteezy.com/system/resources/previews/066/726/161/non_2x/generic-image-placeholder-icon-mountains-sun-vector.jpg" alt="event img" height="200" width="200"/>
            <p>Join our 24-hour Hackathon and collaborate with innovators to build creative tech solutions, showcase your skills, and win exciting prizes!</p>
            <button>Register now!</button>
            <button onClick={()=>navigate("/eventDetailsforstudent")}>View Details</button>
        </div>

        <h1>Registered Events</h1>
        <div className="Events">
            <h3>Gen AI workshop</h3>
            <img src="https://static.vecteezy.com/system/resources/previews/066/726/161/non_2x/generic-image-placeholder-icon-mountains-sun-vector.jpg" alt="event img" height="200" width="200"/>
            <p>Join our 24-hour Hackathon and collaborate with innovators to build creative tech solutions, showcase your skills, and win exciting prizes!</p>
            <button>Withdraw</button>
            <button onClick={()=>navigate("/eventDetailsforstudent")}>View Details</button>
        </div>
        <div className="Events">
            <h3>DBMS workshop</h3>
            <img src="https://static.vecteezy.com/system/resources/previews/066/726/161/non_2x/generic-image-placeholder-icon-mountains-sun-vector.jpg" alt="event img" height="200" width="200"/>
            <p>Join our 24-hour Hackathon and collaborate with innovators to build creative tech solutions, showcase your skills, and win exciting prizes!</p>
            <button>Withdraw</button>
            <button onClick={()=>navigate("/eventDetailsforstudent")}>View Details</button>
        </div>
        <div className="Events">
            <h3>JS workshop</h3> 
            <img src="https://static.vecteezy.com/system/resources/previews/066/726/161/non_2x/generic-image-placeholder-icon-mountains-sun-vector.jpg" alt="event img" height="200" width="200"/>
            <p>Join our 24-hour Hackathon and collaborate with innovators to build creative tech solutions, showcase your skills, and win exciting prizes!</p>
             <button>Withdraw</button>
             <button onClick={()=>navigate("/eventDetailsforstudent")}>View Details</button>
        </div>

        <div className="Notifications">
            <h1>Notifications</h1>
            <h3>Gen AI workshop reminder</h3>
        </div>
        </>
    )
}
export default StudentDashboard;