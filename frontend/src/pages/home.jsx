import { Link } from 'react-router-dom';

function Home() {
    return (
        <main className="home-page">
            <h1>Welcome to Campus Connect Hub</h1>
            <p className="home-caption">
                Discover upcoming campus events, explore new interests and connect with your community
            </p>
            <div className="home-auth-links">
                <Link className="button button-primary" to="/login">Login</Link>
                <Link className="button button-secondary" to="/signup">Sign up</Link>
            </div>
        </main>
    );
}

export default Home;
