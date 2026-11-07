import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';

const isActiveEvent = (event) => {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const status = String(event.status || 'published').toLowerCase();
    return status === 'published' && event.date >= today;
};

function Home({ authState }) {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');
    const [stats, setStats] = useState({ events: 0, registrations: 0, categories: 0 });

    useEffect(() => {
        const fetchPublicEvents = async () => {
            const { data, error } = await supabase
                .from('events')
                .select('*')
                .order('date', { ascending: true });

            if (error) {
                console.error('Failed to load public events:', error.message);
                setErrorMessage('Campus events are temporarily unavailable. Please try again later.');
                setLoading(false);
                return;
            }

            const activeEvents = (data || []).filter(isActiveEvent);
            setEvents(activeEvents);
            setStats({
                events: activeEvents.length,
                registrations: activeEvents.reduce(
                    (total, event) => total + (parseInt(event.current_registrations, 10) || 0),
                    0
                ),
                categories: new Set(activeEvents.map((event) => event.category).filter(Boolean)).size
            });
            setLoading(false);
        };

        fetchPublicEvents();
    }, []);

    return (
        <main className="home-page">
            <h1>Welcome to Campus Connect Hub</h1>
            <p className="home-caption">
                Discover upcoming campus events, explore new interests, and connect with your campus community.
            </p>
            {!authState.user && !authState.loading && (
                <div className="home-auth-links">
                    <Link to="/login"><button>Log In</button></Link>
                    <Link to="/signup"><button>Sign Up</button></Link>
                </div>
            )}

            <section className="home-stats" aria-label="Campus event statistics">
                <div className="home-stat"><strong>{stats.events}</strong>Upcoming events</div>
                <div className="home-stat"><strong>{stats.registrations}</strong>Registrations</div>
                <div className="home-stat"><strong>{stats.categories}</strong>Event categories</div>
            </section>

            <h2 className="home-events-heading">Discover Campus Events</h2>
            {loading ? (
                <p role="status">Loading events...</p>
            ) : errorMessage ? (
                <p role="alert">{errorMessage}</p>
            ) : events.length === 0 ? (
                <p>No upcoming campus events are available right now. Check back soon.</p>
            ) : (
                <div className="event-grid">
                    {events.map((event) => (
                        <article key={event.id} className="event-card">
                            <h3>{event.title}</h3>
                            <img
                                src={event.banner_url || 'https://static.vecteezy.com/system/resources/previews/066/726/161/non_2x/generic-image-placeholder-icon-mountains-sun-vector.jpg'}
                                alt={`${event.title} banner`}
                            />
                            <p className="event-card-description">{event.description}</p>
                            <p><strong>Date:</strong> {event.date}</p>
                            <p><strong>Category:</strong> {event.category}</p>
                            <p><strong>Format:</strong> {event.mode}</p>
                            <p>
                                <strong>Entry:</strong>{' '}
                                {event.type === 'paid' && Number(event.price) > 0
                                    ? `Paid - Rs. ${event.price}`
                                    : 'Free'}
                            </p>
                            <Link
                                className="event-details-link"
                                to={`/eventDetailsforstudent?id=${encodeURIComponent(event.id)}`}
                            >
                                View Event
                            </Link>
                        </article>
                    ))}
                </div>
            )}
        </main>
    );
}

export default Home;
