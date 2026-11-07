import { Link } from 'react-router-dom';

function Navbar({ isDarkMode, onToggleTheme, authState }) {
    const avatarUrl = authState.user?.user_metadata?.avatar_url
        || authState.user?.user_metadata?.picture
        || '';
    const dashboardPath = authState.role === 'student'
        ? '/studentDashboard'
        : authState.role === 'organiser'
            ? '/organiserDashboard'
            : null;

    return (
        <nav className="navbar" aria-label="Main navigation">
            <ul className="nav-links">
                <li><Link to="/">Home</Link></li>
                {dashboardPath && (
                    <li>
                        <Link to={dashboardPath}>
                            {authState.role === 'student' ? 'Student Dashboard' : 'Organizer Dashboard'}
                        </Link>
                    </li>
                )}
            </ul>
            <div className="navbar-actions">
                {authState.user ? (
                    <Link className="profile-link" to="/profile" aria-label="Go to profile" title="Profile">
                        {avatarUrl ? (
                            <img className="profile-avatar" src={avatarUrl} alt="" />
                        ) : (
                            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="8" r="4" />
                                <path d="M5 21a7 7 0 0 1 14 0" />
                            </svg>
                        )}
                    </Link>
                ) : !authState.loading ? (
                    <div className="auth-links">
                        <Link to="/login">Log in</Link>
                        <Link to="/signup">Sign up</Link>
                    </div>
                ) : null}
                <button
                    type="button"
                    className="theme-toggle"
                    onClick={onToggleTheme}
                    aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                    title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                >
                    {isDarkMode ? (
                        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="4" />
                            <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
                        </svg>
                    ) : (
                        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />
                        </svg>
                    )}
                </button>
            </div>
        </nav>
    );
}

export default Navbar;
