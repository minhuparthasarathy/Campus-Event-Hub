import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Calendar, Tag, Users, Image as ImageIcon, ArrowLeft, ArrowRight, Sparkles, IndianRupee, Trash2, Ban } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { getDefaultEventImage } from '../utils/eventImages';
import { isCertificateProvided } from '../utils/eventCertificates';
import { cancelEventWithRefunds, isValidUpiId } from '../utils/eventPayments';

function EditEvent() {
    const navigate = useNavigate();
    const location = useLocation();

    // Get id from search params
    const queryParams = new URLSearchParams(location.search);
    const eventId = queryParams.get('id');

    const [email, setEmail] = useState("");
    const [num, setNum] = useState("");
    const [stime, setStime] = useState("");
    const [etime, setEtime] = useState("");
    const [image, setImage] = useState(null);

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [category, setCategory] = useState("");
    const [organiserName, setOrganiserName] = useState("");
    const [clubs, setClubs] = useState("");
    const [date, setDate] = useState("");
    const [mode, setMode] = useState("");
    const [venue, setVenue] = useState("");
    const [maxParticipants, setMaxParticipants] = useState("");
    const [deadline, setDeadline] = useState("");
    const [type, setType] = useState("1");
    const [price, setPrice] = useState("");
    const [pricingLocked, setPricingLocked] = useState(false);
    const [pocName, setPocName] = useState("");
    const [pocUpiId, setPocUpiId] = useState("");
    const [status, setStatus] = useState("published");
    const [currentRegistrations, setCurrentRegistrations] = useState(0);
    const [certificate, setCertificate] = useState("");
    const [bannerFile, setBannerFile] = useState(null);
    
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!eventId) {
            alert("No event ID provided.");
            navigate('/organiserDashboard');
            return;
        }

        const fetchEvent = async () => {
            try {
                const { data: event, error } = await supabase
                    .from('events')
                    .select('*')
                    .eq('id', eventId)
                    .single();

                if (error || !event) {
                    throw new Error(error?.message || "Event not found");
                }

                setTitle(event.title || "");
                setDescription(event.description || "");
                
                const catMap = { "Workshop": "1", "Hackathon": "2", "Cultural": "3", "Technical": "4", "Sports": "5", "Seminar": "6", "Tech Talk": "7" };
                setCategory(catMap[event.category] || "");
                
                setOrganiserName(event.organiser_name || "");
                setClubs(event.clubs || "");
                setDate(event.date || "");
                setStime(event.start_time || "");
                setEtime(event.end_time || "");
                
                const modeMap = { "online": "1", "offline": "2", "hybrid": "3" };
                setMode(modeMap[event.mode] || "");
                
                setVenue(event.venue || "");
                setMaxParticipants(event.max_participants || "");
                
                if (event.registration_deadline) {
                    const localDate = new Date(event.registration_deadline);
                    const offset = localDate.getTimezoneOffset();
                    const adjustedDate = new Date(localDate.getTime() - (offset * 60 * 1000));
                    setDeadline(adjustedDate.toISOString().slice(0, 16));
                }
                
                setEmail(event.contact_email || "");
                setNum(event.contact_phone || "");
                setImage(event.banner_url || null);
                setType(event.type === 'paid' ? '2' : '1');
                setPrice(event.type === 'paid' && event.price ? String(event.price) : "");
                setPocName(event.poc_name || event.organiser_name || "");
                setPocUpiId(event.poc_upi_id || "");
                setPricingLocked(event.type === 'paid' && (Number(event.current_registrations) || 0) > 0);
                setStatus(event.status || 'published');
                setCurrentRegistrations(Number(event.current_registrations) || 0);
                setCertificate(isCertificateProvided(event) ? "1" : "2");

                const { data: { user } } = await supabase.auth.getUser();
                if (user && !event.poc_upi_id) {
                    const { data: payoutAccount } = await supabase
                        .from('organiser_payout_accounts')
                        .select('account_holder_name, upi_id')
                        .eq('profile_id', user.id)
                        .maybeSingle();
                    if (payoutAccount) {
                        if (!event.poc_name && payoutAccount.account_holder_name) {
                            setPocName(payoutAccount.account_holder_name);
                        }
                        if (payoutAccount.upi_id) {
                            setPocUpiId(payoutAccount.upi_id);
                        }
                    }
                }

            } catch (err) {
                alert("Failed to load event: " + err.message);
                navigate('/organiserDashboard');
            } finally {
                setLoading(false);
            }
        };

        fetchEvent();
    }, [eventId, navigate]);

    const compressImage = (file) => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (event) => {
                const img = new Image();
                img.src = event.target.result;
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const MAX_WIDTH = 800;
                    let width = img.width;
                    let height = img.height;
                    if (width > MAX_WIDTH) {
                        height = Math.round((height * MAX_WIDTH) / width);
                        width = MAX_WIDTH;
                    }
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);
                    canvas.toBlob((blob) => {
                        resolve(new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".webp", {
                            type: 'image/webp',
                            lastModified: Date.now()
                        }));
                    }, 'image/webp', 0.75);
                };
            };
        });
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            compressImage(file).then((compressedFile) => {
                setBannerFile(compressedFile);
                setImage(URL.createObjectURL(compressedFile));
            }).catch((err) => {
                console.error("Image compression error:", err);
                alert("Failed to compress image.");
            });
        }
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        const numRegex = /^[0-9]+$/;
        const nameRegex = /^[A-Za-z\s]+$/;

        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail.endsWith("@citchennai.net") && !cleanEmail.endsWith("@gmail.com") && !cleanEmail.endsWith("@email.com")) {
            alert('Enter a valid email (@citchennai.net, @gmail.com, or @email.com)');
            return;
        } else if (title.length < 3) {
            alert("Title should be at least 3 characters long");
            return;
        } else if (!nameRegex.test(organiserName)) {
            alert("Organiser Name must only contain letters");
            return;
        } else if (clubs && !nameRegex.test(clubs)) {
            alert("Clubs/Organisations Name must only contain letters");
            return;
        } else if (num.length !== 10 || !numRegex.test(num)) {
            alert("Contact Phone Number must contain exactly 10 digits");
            return;
        } else if (description.length < 50 || description.length > 255) {
            alert("Event Description must be between 50 and 255 characters long");
            return;
        }

        const isPaid = type === "2";
        const parsedPrice = isPaid ? Number.parseFloat(price) : 0.0;
        const cleanPocName = (pocName || organiserName).trim();
        const cleanPocUpi = pocUpiId.trim();
        if (isPaid) {
            if (!Number.isFinite(parsedPrice) || parsedPrice < 1 || parsedPrice > 50000) {
                alert("Paid event ticket price must be between Rs. 1 and Rs. 50,000.");
                return;
            }
            if (cleanPocName.length < 3) {
                alert("Enter the Event POC / Club Name receiving the UPI payment.");
                return;
            }
            if (!isValidUpiId(cleanPocUpi)) {
                alert("Enter a valid POC UPI ID (e.g., clubpoc@okicici) for direct student payments.");
                return;
            }
        }

        const categoryMap = {
            "1": "Workshop",
            "2": "Hackathon",
            "3": "Cultural",
            "4": "Technical",
            "5": "Sports",
            "6": "Seminar",
            "7": "Tech Talk"
        };
        const eventCategory = categoryMap[category] || "General";

        const modeMap = {
            "1": "online",
            "2": "offline",
            "3": "hybrid"
        };
        const eventMode = modeMap[mode] || "offline";

        setSaving(true);

        try {
            let bannerUrl = image || getDefaultEventImage({ category: eventCategory, mode: eventMode });

            if (bannerFile) {
                const fileName = `${Date.now()}-${bannerFile.name}`;
                const { error: uploadError } = await supabase.storage
                    .from('event-banners')
                    .upload(fileName, bannerFile);

                if (!uploadError) {
                    const { data: publicUrlData } = supabase.storage
                        .from('event-banners')
                        .getPublicUrl(fileName);
                    if (publicUrlData && publicUrlData.publicUrl) {
                        bannerUrl = publicUrlData.publicUrl;
                    }
                }
            }

            const { error: updateError } = await supabase
                .from('events')
                .update({
                    title,
                    description,
                    category: eventCategory,
                    organiser_name: organiserName,
                    clubs,
                    date,
                    start_time: stime,
                    end_time: etime,
                    mode: eventMode,
                    venue,
                    max_participants: parseInt(maxParticipants) || 0,
                    registration_deadline: new Date(deadline).toISOString(),
                    contact_email: email,
                    contact_phone: num,
                    banner_url: bannerUrl,
                    ...(pricingLocked ? {} : {
                        type: isPaid ? "paid" : "free",
                        price: isPaid ? Number(parsedPrice.toFixed(2)) : 0.0
                    }),
                    poc_name: isPaid ? cleanPocName : null,
                    poc_upi_id: isPaid ? cleanPocUpi : null,
                    status: status === 'cancelled' ? 'cancelled' : status,
                    certificate_provided: certificate === "1",
                    certificate_available: certificate === "1"
                })
                .eq('id', eventId);

            if (updateError) {
                throw updateError;
            }

            alert("Event updated successfully!");
            navigate('/organiserDashboard');

        } catch (err) {
            console.error("Update error:", err);
            alert("Failed to update event: " + err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleCancelEvent = async () => {
        const msg = type === "2" && currentRegistrations > 0
            ? `Cancel "${title}"? All ${currentRegistrations} paid attendee(s) will be automatically refunded via Razorpay and notified.`
            : `Cancel "${title}"? Registered attendees will be notified.`;

        if (!window.confirm(msg)) return;

        setSaving(true);
        try {
            const result = await cancelEventWithRefunds(supabase, { eventId });
            if (result.ok) {
                alert(`Event cancelled. Refunded ${result.refundedCount || 0} paid registration(s) and notified ${result.notifiedCount || 0} attendee(s).`);
                navigate('/organiserDashboard');
                return;
            }

            // Fall back to direct Supabase cancellation for free or Direct UPI events when payment server is not running
            if (type !== "2" || Boolean(pocUpiId)) {
                const { error } = await supabase
                    .from('events')
                    .update({ status: 'cancelled' })
                    .eq('id', eventId);
                if (error) throw error;
                alert(type === "2"
                    ? "Event cancelled. Please refund any verified UPI attendees directly from your POC UPI app."
                    : "Event cancelled successfully.");
                navigate('/organiserDashboard');
                return;
            }

            throw result.error || new Error('Failed to cancel paid event.');
        } catch (err) {
            alert("Failed to cancel event: " + err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteEvent = async () => {
        if (currentRegistrations > 0) {
            alert("Events with existing registrations cannot be deleted directly. Use 'Cancel Event' instead so attendees are refunded and notified.");
            return;
        }
        if (!window.confirm(`Permanently delete "${title}"? This action cannot be undone.`)) return;

        setSaving(true);
        try {
            const { error } = await supabase
                .from('events')
                .delete()
                .eq('id', eventId);
            if (error) throw error;
            alert("Event deleted permanently.");
            navigate('/organiserDashboard');
        } catch (err) {
            alert("Failed to delete event: " + err.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="dashboard-container" style={{ textAlign: 'center', padding: '60px 24px' }}>
                <p style={{ color: 'var(--text-secondary)' }}>Loading event configuration...</p>
            </div>
        );
    }

    return (
        <div className="form-page-container" style={{ maxWidth: 900 }}>
            <div style={{ marginBottom: 20 }}>
                <Link to="/organiserDashboard" className="button button-outline" style={{ padding: '8px 18px', fontSize: '0.88rem' }}>
                    <ArrowLeft size={16} />
                    <span>Back to Cockpit</span>
                </Link>
            </div>

            <div className="form-card">
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
                    <div className="brand-icon-box" style={{ width: 44, height: 44 }}>
                        <Sparkles size={22} />
                    </div>
                </div>

                <h2>Edit Event Details</h2>
                <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginBottom: 28 }}>
                    Modify your event schedule, description, or capacity restrictions.
                </p>

                <form onSubmit={handleUpdate}>
                    {/* Basic Info */}
                    <div className="form-section-title">
                        <Tag size={18} />
                        <span>Basic Information</span>
                    </div>

                    <div className="form-group">
                        <label><span>*</span>Event Title</label>
                        <input
                            type="text"
                            placeholder="Enter Event Title"
                            value={title}
                            required
                            onChange={(e) => setTitle(e.target.value)}
                        />
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Event Category</label>
                            <select required value={category} onChange={(e) => setCategory(e.target.value)}>
                                <option value="">Select</option>
                                <option value="1">Workshop</option>
                                <option value="2">Hackathon</option>
                                <option value="3">Cultural</option>
                                <option value="4">Technical</option>
                                <option value="5">Sports</option>
                                <option value="6">Seminar</option>
                                <option value="7">Tech Talk</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label><span>*</span>Event Organiser Name</label>
                            <input
                                type="text"
                                placeholder="Enter Event Organiser Name"
                                required
                                value={organiserName}
                                onChange={(e) => setOrganiserName(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label><span>*</span>Event Description (50 to 255 characters)</label>
                        <textarea
                            placeholder="Enter Event Description"
                            minLength={50}
                            maxLength={255}
                            required
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                        />
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'right' }}>
                            {description.length}/255 characters
                        </span>
                    </div>

                    <div className="form-group">
                        <label>Clubs/Organisations (if any)</label>
                        <input
                            type="text"
                            placeholder="Enter Clubs/Organisations Name"
                            value={clubs}
                            onChange={(e) => setClubs(e.target.value)}
                        />
                    </div>

                    {/* Schedule & Venue */}
                    <div className="form-section-title">
                        <Calendar size={18} />
                        <span>Schedule & Venue</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Event Date</label>
                            <input
                                type="date"
                                required
                                min={new Date().toISOString().split("T")[0]}
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label><span>*</span>Event Mode</label>
                            <select required value={mode} onChange={(e) => setMode(e.target.value)}>
                                <option value="">Select Mode</option>
                                <option value="1">Online</option>
                                <option value="2">Offline</option>
                                <option value="3">Hybrid</option>
                            </select>
                        </div>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Event Start Time</label>
                            <input
                                type="time"
                                required
                                value={stime}
                                onChange={(e) => setStime(e.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label><span>*</span>Event End Time</label>
                            <input
                                type="time"
                                required
                                value={etime}
                                onChange={(e) => setEtime(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label><span>*</span>Event Venue / Link</label>
                        <input
                            type="text"
                            placeholder="Enter Event Venue"
                            required
                            value={venue}
                            onChange={(e) => setVenue(e.target.value)}
                        />
                    </div>

                    {/* Capacity & Pricing */}
                    <div className="form-section-title">
                        <Users size={18} />
                        <span>Capacity, Deadlines & Pricing</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Maximum Participants</label>
                            <input
                                type="number"
                                min="1"
                                placeholder="Enter Maximum Participants"
                                required
                                value={maxParticipants}
                                onChange={(e) => setMaxParticipants(e.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label><span>*</span>Registration Deadline</label>
                            <input
                                type="datetime-local"
                                required
                                value={deadline}
                                onChange={(e) => setDeadline(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Event Pricing</label>
                            <select
                                required
                                value={type}
                                disabled={pricingLocked}
                                onChange={(e) => setType(e.target.value)}
                            >
                                <option value="1">Free Event (Rs. 0)</option>
                                <option value="2">Paid Ticket Event (Direct UPI QR)</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label><span>*</span>Certificate Available?</label>
                            <select required value={certificate} onChange={(e) => setCertificate(e.target.value)}>
                                <option value="">Select</option>
                                <option value="1">Certificate Provided</option>
                                <option value="2">No Certificate</option>
                            </select>
                        </div>
                    </div>

                    {type === "2" && (
                        <>
                            <div className="form-grid-2">
                                <div className="form-group">
                                    <label><span>*</span>Ticket Price (INR)</label>
                                    <div style={{ position: 'relative' }}>
                                        <IndianRupee size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                                        <input
                                            type="number"
                                            min="1"
                                            max="50000"
                                            step="1"
                                            placeholder="e.g. 500"
                                            required
                                            disabled={pricingLocked}
                                            style={{ paddingLeft: 38 }}
                                            value={price}
                                            onChange={(e) => setPrice(e.target.value)}
                                        />
                                    </div>
                                    {pricingLocked && (
                                        <small style={{ color: 'var(--text-muted)', display: 'block', marginTop: 6 }}>
                                            Ticket pricing is locked because students have already submitted registrations for this event.
                                        </small>
                                    )}
                                </div>

                                <div className="form-group">
                                    <label><span>*</span>POC / Payee Name</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. CIT Coding Club POC"
                                        required
                                        value={pocName}
                                        onChange={(e) => setPocName(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label><span>*</span>POC UPI ID (Students scan & pay directly to this UPI)</label>
                                <input
                                    type="text"
                                    placeholder="e.g. clubpoc@okicici"
                                    required
                                    value={pocUpiId}
                                    onChange={(e) => setPocUpiId(e.target.value)}
                                />
                            </div>
                        </>
                    )}

                    {/* Contact & Media */}
                    <div className="form-section-title">
                        <ImageIcon size={18} />
                        <span>Contact Info & Event Banner</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Contact Email</label>
                            <input
                                type="email"
                                placeholder="Enter Contact Email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label><span>*</span>Contact Phone</label>
                            <input
                                type="tel"
                                placeholder="Enter Contact Phone Number"
                                required
                                value={num}
                                onChange={(e) => setNum(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label>Replace Event Banner (Optional)</label>
                        <input type="file" accept="image/*" onChange={handleFileChange} />
                        {image && (
                            <div style={{ marginTop: 12, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)' }}>
                                <img src={image} alt="Banner Preview" style={{ width: '100%', maxHeight: 220, objectFit: 'cover' }} />
                            </div>
                        )}
                    </div>

                    <div className="form-group">
                        <label><span>*</span>Event Status</label>
                        <select
                            value={status}
                            disabled={status === 'cancelled'}
                            onChange={(e) => setStatus(e.target.value)}
                        >
                            <option value="published">Published (Visible to Students)</option>
                            <option value="draft">Draft (Hidden from Students)</option>
                            {status === 'cancelled' && <option value="cancelled">Cancelled</option>}
                        </select>
                    </div>

                    <div className="form-actions-row" style={{ flexWrap: 'wrap', gap: 10 }}>
                        <div style={{ display: 'flex', gap: 10, marginRight: 'auto', flexWrap: 'wrap' }}>
                            {status !== 'cancelled' && (
                                <button
                                    type="button"
                                    className="button button-outline"
                                    disabled={saving}
                                    onClick={handleCancelEvent}
                                    style={{ borderColor: 'rgba(251, 191, 36, 0.5)', color: '#fbbf24' }}
                                >
                                    <Ban size={16} />
                                    <span>Cancel Event</span>
                                </button>
                            )}
                            <button
                                type="button"
                                className="button button-outline"
                                disabled={saving}
                                onClick={handleDeleteEvent}
                                style={{ borderColor: 'rgba(239, 68, 68, 0.5)', color: '#f87171' }}
                            >
                                <Trash2 size={16} />
                                <span>Delete</span>
                            </button>
                        </div>

                        <Link to="/organiserDashboard" className="button button-secondary">
                            Back
                        </Link>
                        <button
                            type="submit"
                            className="button button-primary"
                            disabled={saving || status === 'cancelled'}
                            style={{ padding: '14px 36px' }}
                        >
                            <span>{saving ? "Saving Changes..." : "Save Event Changes"}</span>
                            {!saving && <ArrowRight size={18} />}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default EditEvent;
