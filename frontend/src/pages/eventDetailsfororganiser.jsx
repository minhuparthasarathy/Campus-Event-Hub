import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../supabaseClient';

const calculateEventRevenue = (event) => {
    const registrationFee = Number(event.price) || 0;
    if (String(event.type).toLowerCase() === 'free' || registrationFee <= 0) return null;

    const participantsCount = parseInt(event.current_registrations, 10) || 0;
    return participantsCount * registrationFee;
};

function EventDetailsfororganiser(){
    const navigate = useNavigate();
    const location = useLocation();
    
    // Read event ID from query parameters
    const queryParams = new URLSearchParams(location.search);
    const eventId = queryParams.get('id');

    const [event, setEvent] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!eventId) {
            alert("No event ID provided.");
            navigate('/organiserDashboard');
            return;
        }

        const fetchEventDetails = async () => {
            try {
                const { data: eventData, error: eventError } = await supabase
                    .from('events')
                    .select('*')
                    .eq('id', eventId)
                    .single();

                if (eventError || !eventData) {
                    throw new Error("Event not found or failed to fetch event details.");
                }

                setEvent(eventData);
            } catch (err) {
                alert("Error loading event: " + err.message);
                navigate('/organiserDashboard');
            } finally {
                setLoading(false);
            }
        };

        fetchEventDetails();
    }, [eventId, navigate]);

    const HandleDelete = async () => {
        const isConfirmed = confirm("Are you sure you want to delete this event? This action cannot be undone.");
        if (isConfirmed) {
            try {
                const { error } = await supabase
                    .from('events')
                    .delete()
                    .eq('id', eventId);

                if (error) throw error;

                alert("Event Deleted Successfully!");
                navigate('/organiserDashboard');
            } catch (err) {
                alert("Failed to delete event: " + err.message);
            }
        }
    };

    const HandleEdit = () => {
        navigate(`/editEvent?id=${eventId}`);
    };

    if (loading) {
        return <p>Loading event details...</p>;
    }

    if (!event) {
        return <p>Event not found.</p>;
    }

    const seatsLeft = Math.max(0, event.max_participants - (parseInt(event.current_registrations, 10) || 0));
    const eventRevenue = calculateEventRevenue(event);

    return(
        <>
            <h2>Event Details</h2>
            <h4>Event: {event.title}</h4>
            <p><strong>Category:</strong> {event.category}</p>
            <p><strong>Mode:</strong> {event.mode}</p>
            <p><strong>Venue:</strong> {event.venue}</p>

            <h3>Info About Event</h3>
            <p><strong>Date:</strong> {event.date}</p>
            <p><strong>Time:</strong> {event.start_time} - {event.end_time}</p>
            <p><strong>Clubs:</strong> {event.clubs || "N/A"}</p>
            <p><strong>Contact Email:</strong> {event.contact_email}</p>
            <p><strong>Contact Phone:</strong> {event.contact_phone}</p>
            <p><strong>Entry Type:</strong> {event.type === 'paid' ? `Paid (Rs. ${event.price})` : 'Free'}</p>
            <p><strong>Certificate Available:</strong> {event.certificate_available ? "Yes" : "No"}</p>

            <p><strong>About The Event:</strong> {event.description}</p>

            {event.banner_url && (
                <div>
                    <p><strong>Event Banner:</strong></p>
                    <img src={event.banner_url} alt="event banner" style={{maxWidth: "300px", height: "auto", borderRadius: "5px"}}/>
                    <br/><br/>
                </div>
            )}

            <h3>Registration Stats</h3>
            <p><strong>Total Registrations:</strong> {parseInt(event.current_registrations, 10) || 0}</p>
            <p><strong>Max Limit:</strong> {event.max_participants}</p>
            <p><strong>Seats Left:</strong> {seatsLeft}</p>
            <p>
                <strong>Revenue:</strong>{' '}
                {eventRevenue === null
                    ? 'Free Event (No revenue generated)'
                    : `Rs. ${eventRevenue}`}
            </p>
            <br/>

            <button onClick={HandleDelete} style={{marginRight: "10px", backgroundColor: "#ff4d4d", color: "#fff", border: "none", padding: "10px 15px", cursor: "pointer", borderRadius: "4px"}}>Delete Event</button>
            <button onClick={HandleEdit} style={{backgroundColor: "#4caf50", color: "#fff", border: "none", padding: "10px 15px", cursor: "pointer", borderRadius: "4px"}}>Edit Event</button>
            <button onClick={() => navigate('/organiserDashboard')} style={{marginLeft: "10px", padding: "10px 15px", cursor: "pointer", borderRadius: "4px"}}>Back to Dashboard</button>
        </>
    );
}

export default EventDetailsfororganiser;