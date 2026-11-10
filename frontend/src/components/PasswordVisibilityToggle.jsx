import { Eye, EyeOff } from 'lucide-react';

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
            {isVisible
                ? <EyeOff aria-hidden="true" />
                : <Eye aria-hidden="true" />}
        </button>
    );
}

export default PasswordVisibilityToggle;
