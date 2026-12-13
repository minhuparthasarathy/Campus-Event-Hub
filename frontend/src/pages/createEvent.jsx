import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Calendar, Tag, Users, Award, Image as ImageIcon, ArrowLeft, ArrowRight, Sparkles, IndianRupee } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { getDefaultEventImage } from '../utils/eventImages';
import { isValidUpiId } from '../utils/eventPayments';

function CreateEvent() {
    const navigate = useNavigate();
    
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
    const [pocName, setPocName] = useState("");
    const [pocUpiId, setPocUpiId] = useState("");
    const [status, setStatus] = useState("published");
    const [certificate, setCertificate] = useState("");
    const [bannerFile, setBannerFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [userId, setUserId] = useState("");

    useEffect(() => {
        const getSession = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                setUserId(user.id);
                setEmail(user.email || "");

                // Check user role in database profiles table
                const { data: profile, error } = await supabase
                    .from('profiles')
                    .select('role')
                    .eq('id', user.id)
                    .single();

                if (error || !profile || profile.role !== 'organiser') {
                    alert("Access denied: Only accounts registered with the 'organiser' role are allowed to create events.");
                    navigate('/login');
                    return;
                }

                const { data: payoutAccount } = await supabase
                    .from('organiser_payout_accounts')
                    .select('account_holder_name, upi_id')
                    .eq('profile_id', user.id)
                    .maybeSingle();
                if (payoutAccount) {
                    setPocName((current) => current || payoutAccount.account_holder_name || "");
                    setPocUpiId((current) => current || payoutAccount.upi_id || "");
                }
            } else {
                alert("Please log in to create events");
                navigate('/login');
            }
        };
        getSession();
    }, [navigate]);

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
                        resolve(new File([blob], file.name.replace(/\.[^/.]+$/, ".webp"), {
                            type: 'image/webp'
                        }));
                    }, 'image/webp', 0.8);
                };
            };
        });
    };

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (file) {
            const compressed = await compressImage(file);
            setBannerFile(compressed);
            setImage(URL.createObjectURL(compressed));
        }
    };

    const handleform = async (e) => {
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
                alert("Enter a valid POC UPI ID (e.g., clubpoc@okicici) so students can scan & pay directly.");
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

        setLoading(true);
        try {
            let bannerUrl = getDefaultEventImage({ category: eventCategory, mode: eventMode });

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

            const { error: insertError } = await supabase
                .from('events')
                .insert([
                    {
                        organiser_id: userId,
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
                        type: isPaid ? "paid" : "free",
                        price: isPaid ? Number(parsedPrice.toFixed(2)) : 0.0,
                        poc_name: isPaid ? cleanPocName : null,
                        poc_upi_id: isPaid ? cleanPocUpi : null,
                        certificate_provided: certificate === "1",
                        certificate_available: certificate === "1",
                        status
                    }
                ]);

            if (insertError) {
                console.error("Detailed Event Insert Error:", insertError);
                throw insertError;
            }

            alert("Event Created Successfully!");
            navigate('/organiserDashboard');
        } catch (err) {
            console.error("Error catch block:", err);
            alert("Failed to create event: " + err.message);
        } finally {
            setLoading(false);
        }
    };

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

                <h2>Publish New Event</h2>
                <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginBottom: 28 }}>
                    Create and publish your campus competition, workshop, or tech conference.
                </p>

                <form onSubmit={handleform}>
                    {/* Section 1: Basic Information */}
                    <div className="form-section-title">
                        <Tag size={18} />
                        <span>Basic Information</span>
                    </div>

                    <div className="form-group">
                        <label><span>*</span>Event Title</label>
                        <input
                            type="text"
                            placeholder="e.g. Genesis 2026: Annual AI Hackathon"
                            value={title}
                            required
                            onChange={(e) => setTitle(e.target.value)}
                        />
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Event Category</label>
                            <select required value={category} onChange={(e) => setCategory(e.target.value)}>
                                <option value="">Select Category</option>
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
                            <label><span>*</span>Lead Organiser / Host Name</label>
                            <input
                                type="text"
                                placeholder="e.g. John Doe / Faculty Coordinator"
                                required
                                value={organiserName}
                                onChange={(e) => setOrganiserName(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label><span>*</span>Event Description (50 to 255 characters)</label>
                        <textarea
                            placeholder="Provide a comprehensive summary of the event, eligibility, rounds, and what attendees will learn..."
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
                        <label>Affiliated Clubs / Department (Optional)</label>
                        <input
                            type="text"
                            placeholder="e.g. Google Developer Student Club, CSE Dept"
                            value={clubs}
                            onChange={(e) => setClubs(e.target.value)}
                        />
                    </div>

                    {/* Section 2: Date, Time & Format */}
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
                                <option value="1">Online (Virtual)</option>
                                <option value="2">Offline (Campus In-Person)</option>
                                <option value="3">Hybrid</option>
                            </select>
                        </div>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Start Time</label>
                            <input
                                type="time"
                                required
                                value={stime}
                                onChange={(e) => setStime(e.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label><span>*</span>End Time</label>
                            <input
                                type="time"
                                required
                                value={etime}
                                onChange={(e) => setEtime(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label><span>*</span>Venue / Meeting Link</label>
                        <input
                            type="text"
                            placeholder="e.g. Auditorium 2 or Google Meet Link"
                            required
                            value={venue}
                            onChange={(e) => setVenue(e.target.value)}
                        />
                    </div>

                    {/* Section 3: Capacity & Registration Deadlines */}
                    <div className="form-section-title">
                        <Users size={18} />
                        <span>Seat Capacity & Deadlines</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Maximum Participant Capacity</label>
                            <input
                                type="number"
                                min="1"
                                placeholder="e.g. 150"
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

                    {/* Section 4: Access & Certificate */}
                    <div className="form-section-title">
                        <Award size={18} />
                        <span>Event Access & Certificate</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Event Pricing</label>
                            <select required value={type} onChange={(e) => setType(e.target.value)}>
                                <option value="1">Free Event (Rs. 0)</option>
                                <option value="2">Paid Ticket Event (Direct UPI QR)</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label><span>*</span>Certificate Award</label>
                            <select required value={certificate} onChange={(e) => setCertificate(e.target.value)}>
                                <option value="">Select Certificate Policy</option>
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
                                            style={{ paddingLeft: 38 }}
                                            value={price}
                                            onChange={(e) => setPrice(e.target.value)}
                                        />
                                    </div>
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
                                <small style={{ color: 'var(--text-muted)', display: 'block', marginTop: 6 }}>
                                    A dynamic UPI QR code for Rs. {price || '0'} will be generated automatically for students, and you verify their UTR in Organiser Cockpit.
                                </small>
                            </div>
                        </>
                    )}

                    {/* Section 5: Contact Info & Media */}
                    <div className="form-section-title">
                        <ImageIcon size={18} />
                        <span>Contact Info & Event Banner</span>
                    </div>

                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Contact Email</label>
                            <input
                                type="email"
                                placeholder="organiser@citchennai.net"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label><span>*</span>Contact Phone</label>
                            <input
                                type="tel"
                                placeholder="10-digit phone number"
                                required
                                value={num}
                                onChange={(e) => setNum(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label>Upload Event Banner (Optional WebP Compression)</label>
                        <input type="file" accept="image/*" onChange={handleFileChange} />
                        {image && (
                            <div style={{ marginTop: 12, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)' }}>
                                <img src={image} alt="Preview" style={{ width: '100%', maxHeight: 220, objectFit: 'cover' }} />
                            </div>
                        )}
                    </div>

                    <div className="form-group">
                        <label><span>*</span>Publish Status</label>
                        <select value={status} onChange={(e) => setStatus(e.target.value)}>
                            <option value="published">Publish Immediately (Visible to Students)</option>
                            <option value="draft">Save as Draft (Hidden from Students)</option>
                        </select>
                    </div>

                    <div className="form-actions-row">
                        <Link to="/organiserDashboard" className="button button-secondary">
                            Cancel
                        </Link>
                        <button
                            type="submit"
                            className="button button-primary"
                            disabled={loading}
                            style={{ padding: '14px 36px' }}
                        >
                            <span>{loading ? "Saving Event..." : status === 'draft' ? "Save Draft" : "Publish Event"}</span>
                            {!loading && <ArrowRight size={18} />}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default CreateEvent;
