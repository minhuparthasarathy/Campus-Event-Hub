import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { parseAuthCallbackUrl } from './utils/authVerification';
import BackgroundEffects from './components/BackgroundEffects';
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
const navigate = useNavigate();
const location = useLocation();
const [authState, setAuthState] = useState({ user: null, role: null, loading: true });
const rootCallback = location.pathname === '/'
  ? parseAuthCallbackUrl(location.search, location.hash)
  : null;
const [notifications, setNotifications] = useState(() => {
  const cachedNotifications = sessionStorage.getItem('campus-event-hub-notifications');
  if (!cachedNotifications) return [];

  try {
    const parsedNotifications = JSON.parse(cachedNotifications);
    return Array.isArray(parsedNotifications) ? parsedNotifications : [];
  } catch (error) {
    console.error('Failed to restore session notifications:', error);
    return [];
  }
});
const [isDarkMode, setIsDarkMode] = useState(() => {
  const savedTheme = localStorage.getItem('campus-event-hub-theme');
  return savedTheme ? savedTheme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
});
const visibleNotifications = authState.loading || !authState.user
  ? []
  : notifications.filter((notification) => notification.ownerId === authState.user.id);

const toggleTheme = useCallback(() => {
  setIsDarkMode((darkMode) => !darkMode);
}, []);

const handleLogout = useCallback(async () => {
  const { error } = await supabase.auth.signOut();
  setAuthState({ user: null, role: null, loading: false });
  setNotifications([]);
  sessionStorage.removeItem('campus-event-hub-notifications');
  if (error) {
    console.error('Failed to sign out:', error.message);
  }
  navigate('/login', { replace: true });
}, [navigate]);

const addNotification = useCallback(({ type, title, message, key }) => {
  const notification = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    type,
    title,
    message,
    createdAt: new Date().toISOString(),
    dismissed: false,
    read: false,
    key,
    ownerId: authState.user?.id || null
  };
  setNotifications((current) => (
    key && current.some((existing) => existing.key === key)
      ? current
      : [...current, notification]
  ));
}, [authState.user?.id]);

const markNotificationAsRead = useCallback((notificationId) => {
  const notificationToRead = notifications.find((notification) => notification.id === notificationId);
  if (notificationToRead?.serverId) {
    supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', notificationToRead.serverId)
      .then(({ error }) => {
        if (error) console.error('Failed to mark notification as read:', error.message);
      });
  }
  setNotifications((current) => current.map((notification) => (
    notification.id === notificationId
      ? { ...notification, read: true }
      : notification
  )));
}, [notifications]);

const markAllNotificationsAsRead = useCallback(() => {
  const unreadServerIds = notifications
    .filter((notification) => (
      notification.ownerId === authState.user?.id
      && !notification.read
      && notification.serverId
    ))
    .map((notification) => notification.serverId);
  if (unreadServerIds.length > 0) {
    supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .in('id', unreadServerIds)
      .then(({ error }) => {
        if (error) console.error('Failed to mark all notifications as read:', error.message);
      });
  }
  setNotifications((current) => current.map((notification) => (
    notification.ownerId === authState.user?.id
      ? { ...notification, read: true }
      : notification
  )));
}, [authState.user?.id, notifications]);

useEffect(() => {
  sessionStorage.setItem('campus-event-hub-notifications', JSON.stringify(notifications));
}, [notifications]);

useEffect(() => {
  const userId = authState.user?.id;
  if (!userId) return undefined;

  let isActive = true;
  const addDatabaseNotification = (row) => {
    const notification = {
      id: `database-${row.id}`,
      serverId: row.id,
      key: `database-${row.id}`,
      type: row.notification_type,
      title: row.title,
      message: row.message,
      createdAt: row.created_at,
      dismissed: Boolean(row.dismissed_at),
      read: Boolean(row.read_at),
      ownerId: userId
    };
    setNotifications((current) => (
      current.some((existing) => existing.serverId === row.id)
        ? current.map((existing) => existing.serverId === row.id ? notification : existing)
        : [...current, notification]
    ));
  };

  const loadNotifications = async () => {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, notification_type, title, message, created_at, dismissed_at, read_at')
      .eq('recipient_id', userId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Failed to load account notifications:', error.message);
    } else if (isActive) {
      (data || []).forEach(addDatabaseNotification);
    }
  };

  loadNotifications();
  const channel = supabase
    .channel(`notifications-${userId}`)
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'notifications',
      filter: `recipient_id=eq.${userId}`
    }, ({ new: row }) => {
      if (isActive) addDatabaseNotification(row);
    })
    .subscribe((status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.error(`Notification realtime subscription failed: ${status}`);
      }
    });

  return () => {
    isActive = false;
    supabase.removeChannel(channel);
  };
}, [authState.user?.id]);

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
    <div className="app-layout">
    <BackgroundEffects />
    <Navbar
      isDarkMode={isDarkMode}
      onToggleTheme={toggleTheme}
      authState={authState}
      notifications={visibleNotifications}
      onMarkAllNotificationsAsRead={markAllNotificationsAsRead}
      onMarkNotificationAsRead={markNotificationAsRead}
      onLogout={handleLogout}
    />
    {!isSupabaseConfigured && (
      <aside
        style={{
          background: 'rgba(234, 179, 8, 0.15)',
          borderBottom: '1px solid rgba(234, 179, 8, 0.4)',
          color: 'var(--text-color, #854d0e)',
          padding: '10px 16px',
          textAlign: 'center',
          fontSize: '0.875rem',
          lineHeight: '1.4'
        }}
        role="alert"
      >
        ⚠️ <strong>Supabase credentials not configured:</strong> Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to <code>frontend/.env.local</code> to connect your database and enable authentication.
      </aside>
    )}

<Routes>
  <Route path='/' element={
    rootCallback?.isRecovery
      ? <Navigate to={`/resetPassword${location.search}${location.hash}`} replace />
      : (rootCallback?.isExpiredOrInvalid || rootCallback?.isConfirmationCallback)
        ? <Navigate to={`/login${location.search}${location.hash}`} replace />
        : authState.loading
          ? <p className="session-loading" role="status">Checking your session...</p>
          : authState.user
            ? !authState.user.email_confirmed_at
              ? <Navigate to="/login" replace />
              : authState.role === 'student'
                ? <Navigate to="/student-dashboard" replace />
                : authState.role === 'organiser'
                  ? <Navigate to="/organiser-dashboard" replace />
                  : <Navigate to="/login" replace />
            : <Home />
  } />
  <Route path='/login' element={<Login/>}/>
  <Route path='/signup' element={<Signup/>}/>
  <Route path='/organiser-dashboard' element={<OrganiserDashboard addNotification={addNotification} />}/>
  <Route path='/student-dashboard' element={<StudentDashboard addNotification={addNotification} />}/>
  <Route path='/organiserDashboard' element={<Navigate to='/organiser-dashboard' replace />}/>
  <Route path='/studentDashboard' element={<Navigate to='/student-dashboard' replace />}/>
  <Route path='/forgot-password' element={<ForgotPassword/>}/>
  <Route path='/studentform' element={<Studentform/>}/>
  <Route path='/organiserform' element={<Organiserform/>}/>
  <Route path='/createEvent' element={<CreateEvent/>}/>
  <Route path='/profile' element={<Profile onLogout={handleLogout}/>}/>
  <Route path='/editProfile' element={<EditProfile/>}/>
  <Route path='/*' element={<NotFound/>}/>
  <Route path='/resetPassword' element={<ResetPassword/>}/>
  <Route path='/eventDetailsforstudent' element={<EventDetailsforstudent/>}/>
  <Route path='/eventDetailsfororganiser' element={<EventDetailsfororganiser/>}/>
  <Route path='/editEvent' element={<EditEvent/>}/>
 

</Routes>


</div>)
}

export default App;
