import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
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

const dismissNotification = useCallback((notificationId) => {
  const notificationToDismiss = notifications.find((notification) => notification.id === notificationId);
  if (notificationToDismiss?.serverId) {
    supabase
      .from('notifications')
      .update({ dismissed_at: new Date().toISOString() })
      .eq('id', notificationToDismiss.serverId)
      .then(({ error }) => {
        if (error) console.error('Failed to dismiss notification:', error.message);
      });
  }
  setNotifications((current) => current.map((notification) => (
    notification.id === notificationId
      ? { ...notification, dismissed: true }
      : notification
  )));
}, [notifications]);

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
      return;
    }

    if (isActive) (data || []).forEach(addDatabaseNotification);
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
    <>
    <Navbar
      isDarkMode={isDarkMode}
      onToggleTheme={() => setIsDarkMode((darkMode) => !darkMode)}
      authState={authState}
      notifications={visibleNotifications}
      onMarkAllNotificationsAsRead={markAllNotificationsAsRead}
      onMarkNotificationAsRead={markNotificationAsRead}
    />

<Routes>
  <Route path='/' element={
    authState.loading
      ? <p className="session-loading" role="status">Checking your session...</p>
      : authState.user
        ? authState.role === 'student'
          ? <Navigate to="/student-dashboard" replace />
          : authState.role === 'organiser'
            ? <Navigate to="/organiser-dashboard" replace />
            : <Navigate to="/login" replace />
        : <Home />
  } />
  <Route path='/login' element={<Login/>}/>
  <Route path='/signup' element={<Signup/>}/>
  <Route path='/organiser-dashboard' element={<OrganiserDashboard notifications={visibleNotifications} addNotification={addNotification} dismissNotification={dismissNotification} />}/>
  <Route path='/student-dashboard' element={<StudentDashboard notifications={visibleNotifications} addNotification={addNotification} dismissNotification={dismissNotification} />}/>
  <Route path='/organiserDashboard' element={<Navigate to='/organiser-dashboard' replace />}/>
  <Route path='/studentDashboard' element={<Navigate to='/student-dashboard' replace />}/>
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
