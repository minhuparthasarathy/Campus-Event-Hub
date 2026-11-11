import { Link } from 'react-router-dom';

function Home() {
    return (
        <main className="home-page">
            <h1>Welcome to Campus Connect Hub</h1>
            <p className="home-caption">
                Discover upcoming campus events, explore new interests and connect with your community
            </p>
            <section className="home-capabilities" aria-label="Campus Connect Hub capabilities">
                <div className="home-capability-group home-capability-group--students">
                    <h2 className="home-capability-label">For students</h2>
                    <div className="home-capability-pills">
                        <span className="home-capability-pill"><span aria-hidden="true" />Register for Hackathons</span>
                        <span className="home-capability-pill"><span aria-hidden="true" />Join Online Workshops</span>
                        <span className="home-capability-pill"><span aria-hidden="true" />Explore Offline Meetups</span>
                    </div>
                </div>
                <div className="home-capability-group home-capability-group--organizers">
                    <h2 className="home-capability-label">For organizers</h2>
                    <div className="home-capability-pills">
                        <span className="home-capability-pill"><span aria-hidden="true" />Host Hackathons</span>
                        <span className="home-capability-pill"><span aria-hidden="true" />Organize Tech Talks</span>
                        <span className="home-capability-pill"><span aria-hidden="true" />Manage Registrations</span>
                    </div>
                </div>
            </section>
            <div className="home-auth-links">
                <Link className="button button-primary" to="/login">Login</Link>
                <Link className="button button-secondary" to="/signup">Sign up</Link>
            </div>
        </main>
    );
}

export default Home;
