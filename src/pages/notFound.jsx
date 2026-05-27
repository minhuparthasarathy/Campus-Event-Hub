import {useNavigate} from 'react-router-dom';
function NotFound(){
    const navigate=useNavigate();
    return(
        <>
        <h1>Ooops! We couldn't find that one....😔</h1>
        <button onClick={()=>navigate("/studentDashboard")}>Go To Home</button>
        </>
    )
}
export default NotFound;