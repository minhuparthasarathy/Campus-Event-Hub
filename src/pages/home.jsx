
import {Link} from 'react-router-dom';
function Home(){
    return(
        <>
        <h1>Welcome to Home Page</h1>
        <Link to="/login"><button>Log In</button></Link>
        <br/><br/>
        <Link to="/signup"><button>Sign Up</button></Link>
        </>
    )
}

export default Home;