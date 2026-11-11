import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Bell, Moon, Sun, UserRound, X } from 'lucide-react';

function Navbar({
    isDarkMode,
    onToggleTheme,
    authState,
    notifications,
    notificationsReady,
    onMarkAllNotificationsAsRead,
    onMarkNotificationAsRead,
}) {
    const [isNotificationOpen, setIsNotificationOpen] = useState(false);
    const [isInitialDialogOpen, setIsInitialDialogOpen] = useState(false);
    const [hasClosedInitialDialog, setHasClosedInitialDialog] = useState(false);
    const [initialDialogUserIdState, setInitialDialogUserIdState] = useState(null);
    const initialDialogUserId = useRef(null);
    const location = useLocation();
    const dashboardPath = authState.role === 'student'
        ? '/student-dashboard'
        : authState.role === 'organiser'
            ? '/organiser-dashboard'
            : null;
    const unreadCount = notifications.filter((notification) => !notification.read).length;
    const avatarUrl = authState.user?.user_metadata?.avatar_url
        || authState.user?.user_metadata?.picture
        || '';
    const isBellGlowing = hasClosedInitialDialog
        && initialDialogUserIdState === authState.user?.id
        && unreadCount > 0;

    useEffect(() => {
        const userId = authState.user?.id;
        if (!userId) {
            initialDialogUserId.current = null;
            return;
        }

        if (notificationsReady && initialDialogUserId.current !== userId) {
            initialDialogUserId.current = userId;
            setInitialDialogUserIdState(userId);
            setHasClosedInitialDialog(false);
            setIsInitialDialogOpen(true);
        }
    }, [authState.user?.id, notificationsReady]);

    const closeInitialDialog = () => {
        setIsInitialDialogOpen(false);
        setHasClosedInitialDialog(true);
    };

    return (
        <header className={`app-header${dashboardPath ? ' app-header--dashboard' : ''}`}>
            {dashboardPath && <h1 className="app-title">Campus Connect Hub</h1>}
            {dashboardPath && (
                <nav className="primary-navigation" aria-label="Dashboard navigation">
                    <NavLink
                        to={`${dashboardPath}?tab=events`}
                        className={location.search.includes('tab=events') ? 'active' : ''}
                    >
                        Events
                    </NavLink>
                    <NavLink
                        to={`${dashboardPath}?tab=dashboard`}
                        className={!location.search.includes('tab=events') ? 'active' : ''}
                    >
                        Dashboard
                    </NavLink>
                </nav>
            )}
            <nav className="navbar" aria-label="Utility navigation">
                <div className="navbar-actions">
                    <button
                        type="button"
                        className="icon-button theme-toggle"
                        onClick={onToggleTheme}
                        aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                        title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                    >
                        {isDarkMode ? <Sun aria-hidden="true" size={20} /> : <Moon aria-hidden="true" size={20} />}
                    </button>
                    <div className="notification-menu">
                        <button
                            type="button"
                            className={`icon-button notification-toggle${isBellGlowing ? ' notification-toggle--glowing' : ''}`}
                            onClick={() => setIsNotificationOpen((open) => !open)}
                            aria-label={`Notifications${unreadCount ? ` (${unreadCount} unread)` : ''}`}
                            aria-expanded={isNotificationOpen}
                            aria-controls="notification-drawer"
                        >
                            <Bell aria-hidden="true" size={20} />
                            {unreadCount > 0 && <span className="notification-count">{unreadCount}</span>}
                        </button>
                        {isNotificationOpen && (
                            <section className="notification-drawer" id="notification-drawer" aria-label="Notifications">
                                <div className="notification-drawer-header">
                                    <h2>Notifications</h2>
                                    <button
                                        type="button"
                                        className="notification-drawer-close"
                                        aria-label="Close notifications"
                                        title="Close notifications"
                                        onClick={() => setIsNotificationOpen(false)}
                                    >
                                        <X aria-hidden="true" size={18} />
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    className="mark-notifications-read"
                                    onClick={onMarkAllNotificationsAsRead}
                                    disabled={unreadCount === 0}
                                >
                                    Mark all as read
                                </button>
                                {notifications.length === 0 ? (
                                    <p className="notification-empty">No notifications yet.</p>
                                ) : (
                                    <ul>
                                        {notifications.slice().reverse().map((notification) => (
                                            <li key={notification.id} className={`notification-drawer-item notification-drawer-item--${notification.type}`}>
                                                <button
                                                    type="button"
                                                    className="notification-item-dismiss"
                                                    aria-label={`Mark ${notification.title} as read`}
                                                    title="Mark as read"
                                                    onClick={() => onMarkNotificationAsRead(notification.id)}
                                                >
                                                    <X aria-hidden="true" size={16} />
                                                </button>
                                                <strong>{notification.title}</strong>
                                                <p>{notification.message}</p>
                                                <time dateTime={notification.createdAt}>
                                                    {new Date(notification.createdAt).toLocaleTimeString([], {
                                                        hour: 'numeric',
                                                        minute: '2-digit'
                                                    })}
                                                </time>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        )}
                    </div>
                    <Link className="profile-link" to="/profile" aria-label="Go to profile" title="Profile">
                        {avatarUrl ? (
                            <img className="profile-avatar" src={avatarUrl} alt="" />
                        ) : (
                            <UserRound aria-hidden="true" size={21} />
                        )}
                    </Link>
                </div>
            </nav>
            {isInitialDialogOpen
                && notificationsReady
                && initialDialogUserIdState === authState.user?.id && (
                <div className="notification-summary-backdrop">
                    <section
                        className="notification-summary-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="notification-summary-title"
                        aria-describedby="notification-summary-message"
                    >
                        <button
                            type="button"
                            className="notification-summary-close"
                            onClick={closeInitialDialog}
                            aria-label="Close notification summary"
                            title="Close notification summary"
                        >
                            <X aria-hidden="true" size={20} />
                        </button>
                        <h2 id="notification-summary-title">Notification summary</h2>
                        <p id="notification-summary-message">
                            You have {unreadCount} unread {unreadCount === 1 ? 'notification' : 'notifications'}.
                        </p>
                        <button
                            type="button"
                            className="button button-primary notification-summary-action"
                            onClick={closeInitialDialog}
                        >
                            Close
                        </button>
                    </section>
                </div>
            )}
        </header>
    );
}

export default Navbar;
