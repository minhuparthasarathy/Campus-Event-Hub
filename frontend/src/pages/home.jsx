
import {Link} from 'react-router-dom';
function Home(){
    return(
        <>
        <h1>Welcome to Campus Connect Hub</h1>
        <p className="home-caption">
            Manage campus event registrations, student and organizer dashboards, and event
            planning in one place.
        </p>
        <Link to="/login"><button>Log In</button></Link>
        <br/><br/>
        <Link to="/signup"><button>Sign Up</button></Link>
        </>
    )
}

export default Home;