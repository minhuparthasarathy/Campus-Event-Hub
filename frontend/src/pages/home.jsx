import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
    Sparkles, 
    ArrowRight, 
    Play, 
    Calendar, 
    Users, 
    Award, 
    Shield, 
    Search, 
    CheckCircle2, 
    CreditCard, 
    Bell,
    Layers,
    ChevronRight,
    TrendingUp
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import EventCard from '../components/EventCard';
import EventDetailsModal from '../components/EventDetailsModal';

function Home() {
    const navigate = useNavigate();
    const [featuredEvents, setFeaturedEvents] = useState([]);
    const [loadingEvents, setLoadingEvents] = useState(true);
    const [featuredEventsError, setFeaturedEventsError] = useState("");
    const [activeEvent, setActiveEvent] = useState(null);
    const [activeCategoryTab, setActiveCategoryTab] = useState('all');
    const [availabilityNow] = useState(() => new Date());
    const [availabilityToday] = useState(() => new Date().toISOString().slice(0, 10));
    const [stats, setStats] = useState({
        totalEvents: '26+',
        totalRegistrations: '1,200+',
        satisfaction: '4.9/5'
    });

    useEffect(() => {
        const loadFeaturedEvents = async () => {
            try {
                const { data, error } = await supabase
                    .from('events')
                    .select('*')
                    .eq('status', 'published')
                    .order('date', { ascending: true })
                    .limit(6);

                if (error) {
                    setFeaturedEventsError(error.message);
                    setFeaturedEvents([]);
                } else if (data && data.length > 0) {
                    setFeaturedEvents(data);
                    setStats(prev => ({
                        ...prev,
                        totalEvents: `${data.length}+`
                    }));
                } else {
                    setFeaturedEvents([]);
                }
            } catch (err) {
                setFeaturedEventsError(err instanceof Error ? err.message : 'Unable to load featured events.');
                setFeaturedEvents([]);
            } finally {
                setLoadingEvents(false);
            }
        };

        loadFeaturedEvents();
    }, []);

    // Filter events based on selected category tab
    const filteredEvents = featuredEvents.filter(event => {
        const deadlinePassed = event.registration_deadline
            && new Date(event.registration_deadline).getTime() < availabilityNow.getTime();
        const maxParticipants = Number(event.max_participants);
        const currentRegistrations = Number(event.current_registrations) || 0;
        const capacityFull = Number.isFinite(maxParticipants) && maxParticipants > 0
            && currentRegistrations >= maxParticipants;
        if (deadlinePassed || capacityFull) return false;
        if (event.date && event.date < availabilityToday) return false;
        if (activeCategoryTab === 'all') return true;
        if (activeCategoryTab === 'hackathons') return (event.category || '').toLowerCase().includes('hackathon');
        if (activeCategoryTab === 'workshops') return (event.category || '').toLowerCase().includes('workshop') || (event.category || '').toLowerCase().includes('tech');
        if (activeCategoryTab === 'meetups') return (event.category || '').toLowerCase().includes('meetup') || (event.mode || '').toLowerCase() === 'offline';
        return true;
    });

    return (
        <main className="home-page">
            {/* Small Glowing Announcement Badge */}
            <div className="hero-announcement">
                <Sparkles size={14} />
                <span>Next-Gen Campus Event Management Platform</span>
            </div>

            {/* Hero Main Heading & Caption */}
            <h1 className="hero-title">
                Where Campus Ideas <br />
                <span className="text-gradient">Become Experiences.</span>
            </h1>

            <p className="home-caption">
                Discover exciting campus events, connect with passionate communities, 
                participate in hackathons, and turn your ambitious ideas into reality.
            </p>

            {/* Hero CTAs matching Reference Button Styles */}
            <div className="home-auth-links">
                <Link to="/signup" className="button button-primary" style={{ padding: '14px 32px', fontSize: '1rem' }}>
                    <span>Explore Events Now</span>
                    <ArrowRight size={18} />
                </Link>
                <Link to="/login" className="button button-secondary" style={{ padding: '14px 28px', fontSize: '1rem' }}>
                    <Play size={16} fill="currentColor" />
                    <span>Host an Event</span>
                </Link>
            </div>

            {/* Frosted Glass Stat Cards (Reference 50K+, 99.9%, 4.8/5) */}
            <div className="hero-stats-row">
                <div className="hero-stat-card">
                    <div className="hero-stat-number">{stats.totalEvents}</div>
                    <div className="hero-stat-label">Active Campus Events</div>
                </div>
                <div className="hero-stat-card">
                    <div className="hero-stat-number">{stats.totalRegistrations}</div>
                    <div className="hero-stat-label">Student Registrations</div>
                </div>
                <div className="hero-stat-card">
                    <div className="hero-stat-number">{stats.satisfaction}</div>
                    <div className="hero-stat-label">Community Satisfaction</div>
                </div>
            </div>

            {/* Glowing Horizon Accent Line */}
            <div className="hero-horizon-glow" />

            {/* SaaS Interactive Dashboard Window Preview (Benchmark from Reference Image) */}
            <div className="dashboard-preview-window">
                <div className="dashboard-preview-header">
                    <div className="window-dots">
                        <span className="window-dot window-dot--red" />
                        <span className="window-dot window-dot--yellow" />
                        <span className="window-dot window-dot--green" />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        <Sparkles size={14} color="var(--accent-magenta)" />
                        <span>Campus Event Hub — Live Organiser & Student Interface</span>
                    </div>
                    <div style={{ width: 44 }} />
                </div>

                <div className="dashboard-preview-body">
                    {/* Mocked Sleek Sidebar */}
                    <div className="preview-sidebar">
                        <div className="preview-nav-item active">
                            <Layers size={16} />
                            <span>Overview</span>
                        </div>
                        <div className="preview-nav-item">
                            <Calendar size={16} />
                            <span>All Events</span>
                        </div>
                        <div className="preview-nav-item">
                            <Users size={16} />
                            <span>Participants</span>
                        </div>
                        <div className="preview-nav-item">
                            <CreditCard size={16} />
                            <span>Revenue</span>
                        </div>
                        <div className="preview-nav-item">
                            <Bell size={16} />
                            <span>Alerts</span>
                        </div>
                    </div>

                    {/* Mocked SaaS Dashboard Content */}
                    <div className="preview-content">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <h3 style={{ fontSize: '1.2rem', marginBottom: 2 }}>Platform Overview</h3>
                                <p style={{ fontSize: '0.85rem' }}>Real-time attendee engagement and ticket registrations</p>
                            </div>
                            <span style={{ fontSize: '0.78rem', padding: '4px 12px', background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', borderRadius: '9999px', border: '1px solid rgba(34, 197, 94, 0.3)' }}>
                                Live System Active
                            </span>
                        </div>

                        <div className="preview-metrics-grid">
                            <div className="preview-metric-card">
                                <span>Upcoming Hackathons</span>
                                <strong>12 Active</strong>
                            </div>
                            <div className="preview-metric-card">
                                <span>Total Revenue</span>
                                <strong style={{ color: '#4ade80' }}>Rs. 48,500</strong>
                            </div>
                            <div className="preview-metric-card">
                                <span>Verified Certificates</span>
                                <strong style={{ color: 'var(--accent-magenta)' }}>850+ Issued</strong>
                            </div>
                        </div>

                        <div style={{ background: 'rgba(33, 22, 55, 0.45)', borderRadius: '12px', padding: '16px', border: '1px solid var(--border)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: '0.88rem' }}>
                                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Annual AI & Web3 Hackathon 2026</span>
                                <span style={{ color: 'var(--accent-magenta)', fontWeight: 600 }}>92% Capacity Filled</span>
                            </div>
                            <div style={{ width: '100%', height: 6, background: 'rgba(255, 255, 255, 0.08)', borderRadius: 4, overflow: 'hidden' }}>
                                <div style={{ width: '92%', height: '100%', background: 'var(--gradient-cta)', borderRadius: 4 }} />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Featured Events Section */}
            <section id="featured-events" style={{ width: '100%', maxWidth: 1100, marginBottom: 80, textAlign: 'left' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
                    <div>
                        <span className="section-tag">Explore Opportunities</span>
                        <h2 className="section-heading" style={{ margin: '4px 0' }}>Featured Campus Events</h2>
                        <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Browse high-impact hackathons, masterclasses, and workshops.</p>
                    </div>

                    <div style={{ display: 'flex', gap: 8, background: 'rgba(22, 15, 44, 0.7)', padding: 4, borderRadius: '9999px', border: '1px solid var(--border)' }}>
                        <button
                            type="button"
                            onClick={() => setActiveCategoryTab('all')}
                            style={{
                                padding: '6px 16px',
                                fontSize: '0.84rem',
                                borderRadius: '9999px',
                                background: activeCategoryTab === 'all' ? 'var(--gradient-cta)' : 'transparent',
                                color: activeCategoryTab === 'all' ? '#FFFFFF' : 'var(--text-secondary)',
                                border: 'none',
                                cursor: 'pointer'
                            }}
                        >
                            All Events
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveCategoryTab('hackathons')}
                            style={{
                                padding: '6px 16px',
                                fontSize: '0.84rem',
                                borderRadius: '9999px',
                                background: activeCategoryTab === 'hackathons' ? 'var(--gradient-cta)' : 'transparent',
                                color: activeCategoryTab === 'hackathons' ? '#FFFFFF' : 'var(--text-secondary)',
                                border: 'none',
                                cursor: 'pointer'
                            }}
                        >
                            Hackathons
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveCategoryTab('workshops')}
                            style={{
                                padding: '6px 16px',
                                fontSize: '0.84rem',
                                borderRadius: '9999px',
                                background: activeCategoryTab === 'workshops' ? 'var(--gradient-cta)' : 'transparent',
                                color: activeCategoryTab === 'workshops' ? '#FFFFFF' : 'var(--text-secondary)',
                                border: 'none',
                                cursor: 'pointer'
                            }}
                        >
                            Workshops
                        </button>
                    </div>
                </div>

                {loadingEvents ? (
                    <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>Loading events...</p>
                ) : featuredEventsError ? (
                    <div className="glass-card" style={{ padding: 40, textAlign: 'center' }}>
                        <Calendar size={36} color="var(--accent-magenta)" style={{ margin: '0 auto 12px' }} />
                        <h4 style={{ marginBottom: 6 }}>Unable to load featured events</h4>
                        <p style={{ maxWidth: 440, margin: '0 auto' }}>
                            Please refresh the page and try again.
                        </p>
                    </div>
                ) : filteredEvents.length > 0 ? (
                    <div className="event-grid">
                        {filteredEvents.map(event => (
                            <EventCard
                                key={event.id}
                                event={event}
                                onView={() => setActiveEvent(event)}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="glass-card" style={{ padding: 40, textAlign: 'center' }}>
                        <Calendar size={36} color="var(--accent-magenta)" style={{ margin: '0 auto 12px' }} />
                        <h4 style={{ marginBottom: 6 }}>Ready for upcoming events</h4>
                        <p style={{ maxWidth: 440, margin: '0 auto 20px' }}>
                            Events will be published by student clubs and faculty organizers. Check back soon or create your own!
                        </p>
                        <Link to="/signup" className="button button-primary">
                            Get Started as Student or Organiser
                        </Link>
                    </div>
                )}
            </section>

            {/* Why Campus Event Hub Features Section */}
            <section id="features" className="features-section">
                <span className="section-tag">Why Campus Event Hub</span>
                <h2 className="section-heading">Built for Campus Communities</h2>
                <p className="section-subheading">
                    Streamlining event discovery, instant registration, and automated participant workflows in one cohesive platform.
                </p>

                <div className="features-grid">
                    <div className="feature-box">
                        <div className="feature-icon-wrapper">
                            <Sparkles size={24} />
                        </div>
                        <h4>Instant Event Discovery</h4>
                        <p>Search and filter campus events across technical hackathons, workshops, cultural summits, and club meetups effortlessly.</p>
                    </div>

                    <div className="feature-box">
                        <div className="feature-icon-wrapper">
                            <CreditCard size={24} />
                        </div>
                        <h4>Seamless Razorpay Checkout</h4>
                        <p>Securely register for paid flagship competitions and masterclasses with instant payment confirmations.</p>
                    </div>

                    <div className="feature-box">
                        <div className="feature-icon-wrapper">
                            <Bell size={24} />
                        </div>
                        <h4>Real-Time Notifications</h4>
                        <p>Receive immediate alerts on venue changes, registration deadlines, and capacity updates straight to your dashboard.</p>
                    </div>

                    <div className="feature-box">
                        <div className="feature-icon-wrapper">
                            <Award size={24} />
                        </div>
                        <h4>Verified Certificates</h4>
                        <p>Earn and track verifiable certificates of participation and accomplishment for your resume and LinkedIn portfolio.</p>
                    </div>

                    <div className="feature-box">
                        <div className="feature-icon-wrapper">
                            <Users size={24} />
                        </div>
                        <h4>Organiser Cockpit</h4>
                        <p>Full suite participant management, revenue tracking, check-in validation, and event management tools.</p>
                    </div>

                    <div className="feature-box">
                        <div className="feature-icon-wrapper">
                            <Shield size={24} />
                        </div>
                        <h4>Secure Role Isolation</h4>
                        <p>Protected by PostgreSQL Row-Level Security policies to keep student records and organizer analytics safe.</p>
                    </div>
                </div>
            </section>

            {/* Capabilities Pill Groups */}
            <section id="categories" className="home-capabilities" aria-label="Campus Event Hub capabilities">
                <div className="home-capability-group">
                    <h2 className="home-capability-label" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Users size={22} color="var(--primary-violet)" />
                        <span>For Students</span>
                    </h2>
                    <p style={{ fontSize: '0.9rem', marginBottom: 20 }}>
                        Discover your passions, build teamwork, and elevate your campus journey.
                    </p>
                    <div className="home-capability-pills">
                        <span className="home-capability-pill"><span aria-hidden="true" />Register for Hackathons</span>
                        <span className="home-capability-pill"><span aria-hidden="true" />Join Online Workshops</span>
                        <span className="home-capability-pill"><span aria-hidden="true" />Explore Offline Meetups</span>
                        <span className="home-capability-pill"><span aria-hidden="true" />Track Participation Certificates</span>
                    </div>
                </div>

                <div className="home-capability-group">
                    <h2 className="home-capability-label" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Sparkles size={22} color="var(--accent-magenta)" />
                        <span>For Organizers</span>
                    </h2>
                    <p style={{ fontSize: '0.9rem', marginBottom: 20 }}>
                        Launch flagship events, manage ticket capacities, and track revenues in real time.
                    </p>
                    <div className="home-capability-pills">
                        <span className="home-capability-pill"><span aria-hidden="true" />Host Hackathons & Summits</span>
                        <span className="home-capability-pill"><span aria-hidden="true" />Organize Technical Workshops</span>
                        <span className="home-capability-pill"><span aria-hidden="true" />Automate Registration Limits</span>
                        <span className="home-capability-pill"><span aria-hidden="true" />Track Revenue & Attendees</span>
                    </div>
                </div>
            </section>

            {/* High-Impact Bottom CTA Banner */}
            <section className="glass-card" style={{ width: '100%', maxWidth: 1100, padding: '50px 32px', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'relative', zIndex: 1 }}>
                    <h2 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.6rem)', marginBottom: 14 }}>
                        Ready to Transform Your Campus Journey?
                    </h2>
                    <p style={{ maxWidth: 540, margin: '0 auto 28px', color: 'var(--text-secondary)' }}>
                        Join hundreds of students and faculty organizers creating memorable experiences together.
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 16, flexWrap: 'wrap' }}>
                        <Link to="/signup" className="button button-primary" style={{ padding: '14px 32px' }}>
                            <span>Create Your Account</span>
                            <ArrowRight size={18} />
                        </Link>
                        <Link to="/login" className="button button-secondary" style={{ padding: '14px 28px' }}>
                            Sign In to Portal
                        </Link>
                    </div>
                </div>
            </section>

            {/* Event Details Modal if an event is clicked */}
            {activeEvent && (
                <EventDetailsModal
                    event={activeEvent}
                    onClose={() => setActiveEvent(null)}
                    onRegister={() => {
                        setActiveEvent(null);
                        navigate('/login');
                    }}
                />
            )}

            {/* Sleek SaaS Footer */}
            <footer className="landing-footer">
                <div>
                    <strong style={{ color: 'var(--text-primary)' }}>Campus Event Hub</strong>
                    <span style={{ margin: '0 8px' }}>•</span>
                    <span>Where Campus Ideas Become Experiences</span>
                </div>
                <div>
                    <span>© {new Date().getFullYear()} Campus Event Hub. All rights reserved.</span>
                </div>
            </footer>
        </main>
    );
}

export default Home;
