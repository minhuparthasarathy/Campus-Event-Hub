import {useState, useEffect} from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { getDefaultEventImage } from '../utils/eventImages';

function CreateEvent(){
     const navigate = useNavigate();
     
     const [email, setEmail]= useState("");
     const [num,setNum]=useState("");
     const [stime,setStime]=useState("");
     const [etime,setEtime]=useState("");
     const [image,setImage]=useState(null);
     const [url,setUrl]=useState("");
     const [hasOwnWebsite, setHasOwnWebsite] = useState(false);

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
     const [type, setType] = useState("");
     const [price, setPrice] = useState("");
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
             setBannerFile(file);
             setImage(URL.createObjectURL(file));
         }
     };

     const handleform = async (e) => {
               e.preventDefault();

                const cleanEmail = email.trim().toLowerCase();
                if(!cleanEmail.endsWith("@citchennai.net") && !cleanEmail.endsWith("@gmail.com") && !cleanEmail.endsWith("@email.com")){
                 alert('Enter a valid email/gmail');
                 return;
                }
               else if(num.length>10 || num.length<10){
               alert("A valid phone number contains 10 digits");
               return;
               }
               else if(etime<=stime){
                 alert("Enter valid Start and End time to the event");
                 return;
               }
                else if (hasOwnWebsite && url && !url.startsWith("https://")) {
                 alert("URL must start with https://");
                 return;
                }
               
               setLoading(true);

               try {
                   const eventCategory = category === "1" ? "Workshop" : category === "2" ? "Hackathon" : category === "3" ? "Cultural" : category === "4" ? "Technical" : category === "5" ? "Sports" : category === "6" ? "Seminar" : "Tech Talk";
                   const eventMode = mode === "1" ? "online" : mode === "2" ? "offline" : "hybrid";
                   let bannerUrl = getDefaultEventImage({ category: eventCategory, mode: eventMode });
                   if (bannerFile) {
                       const compressed = await compressImage(bannerFile);
                       const fileName = `${Date.now()}-${compressed.name}`;
                       const { error: uploadError } = await supabase.storage
                           .from('event-banners')
                           .upload(fileName, compressed);

                       if (uploadError) throw uploadError;

                       const { data: { publicUrl } } = supabase.storage
                           .from('event-banners')
                           .getPublicUrl(fileName);
                       bannerUrl = publicUrl;
                   }

                   const { error: insertError } = await supabase
                       .from('events')
                       .insert([
                           {
                               title,
                               description,
                               category: eventCategory,
                               organiser_id: userId,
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
                               type: type === "1" ? "free" : "paid",
                               price: type === "2" ? parseFloat(price) || 0.0 : 0.0,
                               certificate_provided: certificate === "1",
                               certificate_available: certificate === "1"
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
      }
    return(
        <>
        <h2>Create An Event</h2>
         <form onSubmit={handleform}>
             <label><span>*</span>Event Title: 
             <input type="text" placeholder="Enter Event Title" value={title} required onChange={(e) => setTitle(e.target.value)}/>
             </label>
             <br/><br/>
             <label><span>*</span>Event Description: 
             <textarea placeholder="Enter Event Description" minLength={50} maxLength={255} required value={description} onChange={(e) => setDescription(e.target.value)}/>
             </label>
             <br/><br/>
             <label><span>*</span>Event Category:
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
             </label>
             <br/><br/>
             <label><span>*</span>Event Organiser Name:
             <input type="text" placeholder="Enter Event Organiser Name" required value={organiserName} onChange={(e) => setOrganiserName(e.target.value)}/>
             </label>
             <br/><br/>
             <label>Clubs/Organisations (if any): 
             <input type="text" placeholder="Enter Clubs/Organisations Name" value={clubs} onChange={(e) => setClubs(e.target.value)}/>
             </label>
             <br/><br/>
             <label><span>*</span>Event Date:
             <input type="date" required min={new Date().toISOString().split("T")[0]} value={date} onChange={(e) => setDate(e.target.value)}/>
             </label>
             <br/><br/>
             <label><span>*</span>Event Start Time:
             <input type="time" required value={stime} onChange={(e)=>setStime(e.target.value)}/>
             </label>
             <br/><br/>
             <label><span>*</span>Event End Time:
             <input type="time" required value={etime} onChange={(e)=>setEtime(e.target.value)}/>
             </label>
             <br/><br/>
             <label><span>*</span>Event Mode:
             <select required value={mode} onChange={(e) => setMode(e.target.value)}>
                 <option value="">Select</option>
                 <option value="1">Online</option>
                 <option value="2">Offline</option>
                 <option value="3">Hybrid</option>
             </select>
             </label>
             <br/><br/>
             <label>*Event Venue(Type 'meet' if it is an online event): 
             <input type="text" placeholder="Enter Event Venue" required value={venue} onChange={(e) => setVenue(e.target.value)}/>
             </label>
             <br/><br/>
             <label><span>*</span>Maximum Participants: 
             <input type="number" min="1" placeholder="Enter Maximum Participants" required value={maxParticipants} onChange={(e) => setMaxParticipants(e.target.value)}/>
             </label>
             <br/><br/>
             <label><span>*</span>Event Registration Deadline:
             <input type="datetime-local" required value={deadline} onChange={(e) => setDeadline(e.target.value)}/>
             </label>
             <br/><br/>
             <label><span>*</span>Contact Email:
             <input type="email" placeholder="Enter Contact Email" required value={email} onChange={(e)=>setEmail(e.target.value)}/>
             </label>
             <br/><br/>
             <label><span>*</span>Contact Phone:
             <input type="tel" placeholder="Enter Contact Phone Number" required value={num} onChange={(e)=>setNum(e.target.value)}/>
             </label>
             <br/><br/>
             <label>Event Banner:
             <input type="file" accept='image/*' onChange={handleFileChange}/>
             </label>
             <br/><br/>
             {image && (<img src={image} alt="preview" width="200"/>)}
             <br/><br/>
             <label><span>*</span>Event Type:
             <select required value={type} onChange={(e) => setType(e.target.value)}>
                 <option value="">Select</option>
                 <option value="1">Free</option>
                 <option value="2">Paid</option>
             </select>
             </label>
             <br/><br/>
             {type === "2" && (
                 <>
                 <label><span>*</span>Event Price (Rs.):
                 <input type="number" min="1" placeholder="Enter Event Price" required value={price} onChange={(e) => setPrice(e.target.value)}/>
                 </label>
                 <br/><br/>
                 </>
             )}
             <label><span>*</span>Certificate Available?:
             <select required value={certificate} onChange={(e) => setCertificate(e.target.value)}>
                 <option value="">Select</option>
                 <option value="1">Certificate Provided</option>
                 <option value="2">No Certificate</option>
             </select>
             </label>
             <br/><br/>
              <div style={{ marginBottom: "15px" }}>
                  <label>Do you have your own website for registration?</label>
                  <button 
                      type="button" 
                      onClick={() => {
                          const val = !hasOwnWebsite;
                          setHasOwnWebsite(val);
                          if (!val) setUrl("");
                      }}
                      style={{
                          marginLeft: "10px",
                          padding: "5px 15px",
                          backgroundColor: hasOwnWebsite ? "#aa3bff" : "#ccc",
                          color: "#fff",
                          border: "none",
                          borderRadius: "4px",
                          cursor: "pointer"
                      }}
                  >
                      {hasOwnWebsite ? "Yes" : "No"}
                  </button>
              </div>
              {hasOwnWebsite && (
                  <>
                  <label><span>*</span>Event URL:
                  <input 
                      type="url" 
                      placeholder="Enter Event URL" 
                      value={url} 
                      required={hasOwnWebsite} 
                      onChange={(e)=>setUrl(e.target.value)}
                  />
                  </label>
                  <br/><br/>
                  </>
              )}
             <button type="submit" disabled={loading}>
                 {loading ? "Creating..." : "Submit"}
             </button>
        </form>
        </>
    )
}
export default CreateEvent;