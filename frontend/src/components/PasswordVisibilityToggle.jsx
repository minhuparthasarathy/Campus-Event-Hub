function PasswordVisibilityToggle({ isVisible, onToggle }) {
    return (
        <button
            type="button"
            className="password-toggle"
            onClick={onToggle}
            aria-label={isVisible ? 'Hide password' : 'Show password'}
            aria-pressed={isVisible}
            title={isVisible ? 'Hide password' : 'Show password'}
        >
            {isVisible ? (
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 3l18 18" />
                    <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                    <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5 0 9 5 9 7a10.8 10.8 0 0 1-3.1 4.5" />
                    <path d="M6.2 6.2C3.9 7.7 3 10.3 3 12c0 2 4 7 9 7 1.1 0 2.1-.2 3-.6" />
                </svg>
            ) : (
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                </svg>
            )}
        </button>
    );
}

export default PasswordVisibilityToggle;
