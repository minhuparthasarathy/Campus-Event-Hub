import {Link} from 'react-router-dom';

function Navbar(){
    return(
        <nav>
            <ul>
                <li><Link to="/">Home</Link></li>
                <li><Link to="/login">Login</Link></li>
                <li><Link to="/signup">Signup</Link></li>
                <li><Link to="/organiserDashboard">Organiser Dashboard</Link></li>
                <li><Link to="/studentDashboard">Student Dashboard</Link></li>
                <li><Link to="/studentform">Student Registration form</Link></li>
                <li><Link to="/organiserform">Organiser Registration form</Link></li>
                <li><Link to="/profile">Profile</Link></li>
            </ul>
        </nav>
    )
}

export default Navbar;