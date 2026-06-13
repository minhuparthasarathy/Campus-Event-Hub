import {useNavigate} from 'react-router-dom';

function Profile(){
    const navigate=useNavigate();
    const user={
        username:"Katie",
        email:"katie@citchennai.net",
        role:"Student",
        college:"CIT",
        dept:"ECE",
        year:"II",
        linkedin: "https://linkedin.com/in/katie",
        github: "https://github.com/katie",
        portfolio: "https://katieportfolio.com"
    }
    return(
        <>
        <h2>Your Profile</h2>
        <h3>Basic Info</h3><button onClick={()=>navigate("/editProfile")}>Edit profile</button>
        <img src="https://images.icon-icons.com/2483/PNG/512/user_icon_149851.png" alt="userimage" height="200" width="200"/>
        <p><strong>Username:</strong>{user.username}</p>
        <p><strong>Email:</strong>{user.email}</p>
        <p><strong>Role:</strong>{user.role}</p>

        <h3>Additional info</h3>
        <p><strong>College:</strong>{user.college}</p>
        <p><strong>Department:</strong>{user.dept}</p>
        <p><strong>Year:</strong>{user.year}</p>

        <h3>Social Handles</h3>
        <p><strong>LinkedIn:</strong> <a href={user.linkedin} target="_blank" rel="noreferrer">{user.linkedin}</a></p>
        <p><strong>GitHub:</strong> <a href={user.github} target="_blank" rel="noreferrer">{user.github}</a></p>
        <p><strong>Portfolio:</strong> <a href={user.portfolio} target="_blank" rel="noreferrer">{user.portfolio}</a></p>

        <button onClick={()=>navigate("/login")}>Logout</button>

        <p><i>Keep your account details updated</i></p>
        <p>Campus Connect Hub @2026 all rights reserved</p>

        </>
    )
}
export default Profile;