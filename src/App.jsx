import {Routes,Route} from 'react-router-dom';
import Home from "./pages/home";
import Login from "./pages/login";
import Signup from "./pages/signup";
import OrganiserDashboard from "./pages/organiserDashboard";
import StudentDashboard from "./pages/studentDashboard";
import Navbar from "./components/navbar";
import ForgotPassword from "./pages/forgot-password";
import Studentform from "./pages/studentform";
import Organiserform from "./pages/organiserform";
import CreateEvent from "./pages/createEvent";
import Profile from './pages/profile';
import EditProfile from './pages/editProfile';
import NotFound from './pages/notFound';
import ResetPassword from './pages/resetPassword';
import EventDetailsforstudent from './pages/eventDetailsforstudent';
import EventDetailsfororganiser from './pages/eventDetailsfororganiser';
import EditEvent from './pages/editEvent';


function App(){
return(
    <>
    <h1>Campus Connect Hub</h1>
    <Navbar/>

<Routes>
  <Route path='/' element={<Home/>} />
  <Route path='/login' element={<Login/>}/>
  <Route path='/signup' element={<Signup/>}/>
  <Route path='/organiserDashboard' element={<OrganiserDashboard/>}/>
  <Route path='/studentDashboard' element={<StudentDashboard/>}/>
  <Route path='/forgot-password' element={<ForgotPassword/>}/>
  <Route path='/studentform' element={<Studentform/>}/>
  <Route path='/organiserform' element={<Organiserform/>}/>
  <Route path='/createEvent' element={<CreateEvent/>}/>
  <Route path='/profile' element={<Profile/>}/>
  <Route path='/editProfile' element={<EditProfile/>}/>
  <Route path='/*' element={<NotFound/>}/>
  <Route path='/resetPassword' element={<ResetPassword/>}/>
  <Route path='/eventDetailsforstudent' element={<EventDetailsforstudent/>}/>
  <Route path='/eventDetailsfororganiser' element={<EventDetailsfororganiser/>}/>
  <Route path='/editEvent' element={<EditEvent/>}/>
 

</Routes>


</>)
}

export default App;
