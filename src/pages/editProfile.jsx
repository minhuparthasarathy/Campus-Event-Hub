function EditProfile(){
    return(
        <>
        <h2>Edit Profile</h2>
        <h2>Basic Info</h2>
        <label>New Username:
            <input type="text" placeholder="Enter new name here"/>
        </label>
        <br/><br/>
        <label>New email:
            <input type="email" placeholder="Enter new name here"/>
        </label>
        <br/><br/>
        <label>New Role:
            <select>
                <option value="">Select</option>
                <option value="1">Student</option>
                <option value="2">Organiser</option>
            </select>
        </label>
        <h2>Additional details</h2>
        <label>College Name:
            <input type="text" placeholder="Enter your college name"/>
        </label>
        <br/><br/>
        <label>Year:
       <select required>
              <option value="">Select</option>
              <option value="1">I</option>
              <option value="2">II</option>
              <option value="3">III</option>
              <option value="4">IV</option>
       </select>
       </label>
       <br/><br/>
        </>
    )
}
export default EditProfile;