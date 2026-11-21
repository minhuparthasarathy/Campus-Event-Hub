import { useNavigate, Link } from 'react-router-dom';
import { Compass, Sparkles, ArrowRight, ArrowLeft } from 'lucide-react';

function NotFound() {
    const navigate = useNavigate();

    return (
        <div className="auth-wrapper" style={{ textAlign: 'center' }}>
            <div className="auth-card" style={{ maxWidth: 520, padding: '48px 36px' }}>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
                    <div className="brand-icon-box" style={{ width: 56, height: 56 }}>
                        <Compass size={28} />
                    </div>
                </div>

                <span className="section-tag" style={{ fontSize: '1rem', marginBottom: 8 }}>404 Error</span>
                <h1 style={{ fontSize: '2.4rem', margin: '4px 0 12px' }}>Page Not Found</h1>

                <p style={{ color: 'var(--text-secondary)', marginBottom: 32, lineHeight: 1.6 }}>
                    The page or resource you are looking for may have been moved, deleted, or does not exist in the universe.
                </p>

                <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
                    <Link to="/" className="button button-primary" style={{ padding: '12px 28px' }}>
                        <span>Return to Home</span>
                        <ArrowRight size={16} />
                    </Link>
                    <button
                        type="button"
                        className="button button-secondary"
                        onClick={() => navigate(-1)}
                        style={{ padding: '12px 24px' }}
                    >
                        <ArrowLeft size={16} />
                        <span>Go Back</span>
                    </button>
                </div>
            </div>
        </div>
    );
}

export default NotFound;
