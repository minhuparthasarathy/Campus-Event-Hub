import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { getEventImage } from '../utils/eventImages';
import { isCertificateProvided } from '../utils/eventCertificates';

function EventDetailsforstudent(){
    const location = useLocation();
    const navigate = useNavigate();
    const eventId = new URLSearchParams(location.search).get('id');
    const [event, setEvent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchEvent = async () => {
            if (!eventId) {
                setError('No event was selected.');
                setLoading(false);
                return;
            }

            try {
                const { data, error: fetchError } = await supabase
                    .from('events')
                    .select('*')
                    .eq('id', eventId)
                    .single();

                if (fetchError || !data) {
                    throw fetchError || new Error('Event not found.');
                }
                setEvent(data);
            } catch (fetchError) {
                console.error('Failed to load event details:', fetchError.message);
                setError('Unable to load this event. It may have been removed.');
            } finally {
                setLoading(false);
            }
        };

        fetchEvent();
    }, [eventId]);

    if (loading) {
        return <p>Loading event details...</p>;
    }

    if (error || !event) {
        return (
            <>
                <h2>Event Details</h2>
                <p>{error || 'Event not found.'}</p>
                <button onClick={() => navigate('/studentDashboard')}>Back to Dashboard</button>
            </>
        );
    }

    const currentRegistrations = parseInt(event.current_registrations, 10) || 0;
    const seatsRemaining = Math.max(0, (parseInt(event.max_participants, 10) || 0) - currentRegistrations);

    return(
        <>
            <h2>Event Details</h2>
            <h3>{event.title}</h3>
            {isCertificateProvided(event) && (
                <span className="event-badge certificate-provided-badge">Certificate Provided</span>
            )}

            <img
                src={getEventImage(event)}
                alt={`${event.title} banner`}
                style={{maxWidth: "300px", height: "auto", borderRadius: "5px"}}
            />

            <p><strong>Category:</strong> {event.category || 'N/A'}</p>
            <p><strong>Organiser:</strong> {event.organiser_name || 'N/A'}</p>
            <p><strong>Status:</strong> {event.status || 'N/A'}</p>
            <p><strong>Mode:</strong> {event.mode || 'N/A'}</p>
            <p><strong>Venue:</strong> {event.venue || 'N/A'}</p>
            <p><strong>Date:</strong> {event.date || 'N/A'}</p>
            <p><strong>Time:</strong> {event.start_time || 'N/A'} - {event.end_time || 'N/A'}</p>
            <p><strong>Registration Deadline:</strong> {event.registration_deadline || 'N/A'}</p>
            <p><strong>Entry Type:</strong> {event.type === 'paid' ? `Paid (Rs. ${event.price})` : 'Free'}</p>
            <p><strong>Certificate Available:</strong> {isCertificateProvided(event) ? 'Yes' : 'No'}</p>
            <p><strong>Clubs:</strong> {event.clubs || 'N/A'}</p>
            <p><strong>Contact Email:</strong> {event.contact_email || 'N/A'}</p>
            <p><strong>Contact Phone:</strong> {event.contact_phone || 'N/A'}</p>
            <p><strong>Seats Remaining:</strong> {seatsRemaining}</p>
            <p><strong>About the Event:</strong> {event.description || 'No description available.'}</p>

            <button onClick={() => navigate('/studentDashboard')}>Back to Dashboard</button>
        </>
    );
}

export default EventDetailsforstudent;
