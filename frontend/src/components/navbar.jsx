import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Bell, Moon, Sun, UserRound, X } from 'lucide-react';

function Navbar({
    isDarkMode,
    onToggleTheme,
    authState,
    notifications,
    onMarkAllNotificationsAsRead,
    onMarkNotificationAsRead,
}) {
    const [isNotificationOpen, setIsNotificationOpen] = useState(false);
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
                            className="icon-button notification-toggle"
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
        </header>
    );
}

export default Navbar;
