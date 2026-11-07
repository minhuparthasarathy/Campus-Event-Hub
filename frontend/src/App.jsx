import { useEffect, useState } from 'react';
import {Routes,Route} from 'react-router-dom';
import { supabase } from './supabaseClient';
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
const [authState, setAuthState] = useState({ user: null, role: null, loading: true });
const [isDarkMode, setIsDarkMode] = useState(() => {
  const savedTheme = localStorage.getItem('campus-event-hub-theme');
  return savedTheme ? savedTheme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
});

useEffect(() => {
  let requestId = 0;
  let roleLookupTimeout;

  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    const user = session?.user || null;
    const currentRequestId = ++requestId;
    window.clearTimeout(roleLookupTimeout);

    const metadataRole = user?.user_metadata?.role;
    const fallbackRole = metadataRole === 'student' || metadataRole === 'organiser'
      ? metadataRole
      : null;
    setAuthState({
      user,
      role: fallbackRole,
      loading: Boolean(user && !fallbackRole)
    });

    if (!user) return;

    roleLookupTimeout = window.setTimeout(async () => {
      try {
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle();

        if (error) {
          console.error('Failed to load the signed-in user role:', error.message);
        }

        if (currentRequestId === requestId) {
          const profileRole = profile?.role;
          setAuthState({
            user,
            role: profileRole === 'student' || profileRole === 'organiser'
              ? profileRole
              : fallbackRole,
            loading: false
          });
        }
      } catch (error) {
        console.error('Unexpected error loading the signed-in user role:', error);
        if (currentRequestId === requestId) {
          setAuthState({ user, role: fallbackRole, loading: false });
        }
      }
    }, 0);
  });

  return () => {
    requestId += 1;
    window.clearTimeout(roleLookupTimeout);
    subscription.unsubscribe();
  };
}, []);

useEffect(() => {
  const theme = isDarkMode ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('campus-event-hub-theme', theme);
}, [isDarkMode]);

return(
    <>
    <h1>Campus Connect Hub</h1>
    <Navbar
      isDarkMode={isDarkMode}
      onToggleTheme={() => setIsDarkMode((darkMode) => !darkMode)}
      authState={authState}
    />

<Routes>
  <Route path='/' element={<Home authState={authState} />} />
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
