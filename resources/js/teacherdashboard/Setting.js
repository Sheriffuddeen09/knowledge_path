import { useEffect, useState } from "react";
import api from "../Api/axios";
import { Mail, Phone, MapPin, Calendar, Eye, EyeOff, User, UserX2, Download, Settings, BookOpen, 
  TrafficCone, LogOut, LogInIcon, BookCheck, Palette, KeyRound, UserRound, BadgeCheck } from "lucide-react";
import TeacherFormEdit from "./TeacherFormEdit";
import TwoStepVerificationModal from "./TwoStepVerification";
import SwitchAccountModal from "./SwitchAccountModal";
import { useNavigate } from "react-router-dom";
import AppearanceModal from "../layout/ThemeSetting";
import { useAuth } from "../layout/AuthProvider";
import PasskeysModal from "./PassKeysModal";
import BiodataModal from "./BioDataModal";
import toast from "react-hot-toast";
import ProfileUpgradeModal from "../components/ProfileUpgradeModal";


export default function Setting({editingTeacher, handleClose, handleUpdate, handleEdit, setShowUpgradeModal, showUpgradeModal}) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [editVisibility, setEditVisibility] = useState(false);  
  const [loadingVisibility, setLoadingVisibility] = useState(false);
  const [visibility, setVisibility] = useState({});
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [openVisibility, setOpenVisibility] = useState(false)
  const [openProfile, setOpenProfile] = useState(false)
  const [notification, setNotification] = useState({
  show: false,
  type: "", // "success" | "error"
  message: "",
});

  const { authUser, setAuthUser } = useAuth();

  const {user} = useAuth()

  const [showTwoStep, setShowTwoStep] = useState(false);
  const [showSwitchAccount, setShowSwitchAccount] =
  useState(false);
  const navigate = useNavigate()

  const [teacher, setTeacher] = useState(null)


  const [error, setError] = useState("");

  const [openDelete, setOpenDelete] = useState(false)
  const [loadingDelete, setLoadingDelete] = useState(false)

  const [showAppearance, setShowAppearance] = useState(false);
  const [showPasskeys, setShowPasskeys] = useState(false)

  const [openModal, setOpenModal] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [bioLoading, setBioLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);

  // CHECK IF BIODATA EXISTS
  useEffect(() => {
    checkBio();
  }, []);

  const checkBio = async () => {
    try {
      setLoading(true);

      const res = await api.get("/api/biodata/me");

      setEnabled(!!res.data);

    } catch (err) {
      setEnabled(false);
    } finally {
      setBioLoading(false);
    }
  };

  // OPEN SELF BIODATA (CREATE / EDIT)
  const openMyBio = () => {
    setSelectedUserId(null);
    setOpenModal(true);
  };

  const handleDeleteAccount = async () => {

  setLoadingDelete(true);

  try {

    await api.delete("/api/delete-account");

    // CLEAR EVERYTHING
    localStorage.clear();

    sessionStorage.clear();

    delete api.defaults.headers.common["Authorization"];

    // FORCE REDIRECT
    window.location.replace("/login");

  } catch (err) {

    console.error(err);

  } finally {

    setLoadingDelete(false);

  }
};


  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await api.get("/api/teacher-single");

        if (!res.data.status) {
          setError(res.data.message);
        } else {
          setTeacher(res.data.teacher);
        }
      } catch (err) {
        if (err.response?.status === 403) {
          setError("Teacher profile not completed");
        } else {
          setError("Failed to load profile");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

const handleOpenVisibility = () =>{

  setOpenVisibility(!openVisibility)
}





const showNotification = (type, message) => {
  setNotification({ show: true, type, message });

  setTimeout(() => {
    setNotification({ show: false, type: "", message: "" });
  }, 3000);
};


const fetchProfile = async () => {
  try {
    const res = await api.get("/api/profile");
    setProfile(res.data);
    setVisibility(res.data.visibility || {
        dob: false,
        location: false,
        email: false,
        gender: false,
        phone: false
      });

  } catch (err) {
    console.error(err);
  } finally {
    setLoading(false);
  }
};

  useEffect(() => {

    fetchProfile();
  }, []);

  const handleToggleVisibility = (field) => {
    setVisibility((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const saveVisibility = async () => {
  setLoadingVisibility(true);
  try {
    await api.put("/api/profile/visibility", { visibility });

    setEditVisibility(false);
    toast.success("Profile visibility updated 👁️");
  } catch (err) {
    toast.error(
      err.response?.data?.message || "Failed to update visibility ❌"
    );
  } finally {
    setLoadingVisibility(false);
  }
};


  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setEditForm((prev) => ({ ...prev, [name]: value }));
  };

  const saveProfile = async () => {

  setLoadingProfile(true);

  try {
    await api.put("/api/profile", editForm);

    await fetchProfile();

    toast.success(
      "Profile updated successfully ✅"
    );

    // Close modal ONLY after success
    setShowEditModal(false);

  } catch (err) {
    toast.error(
      err.response?.data?.message ||
      "Failed to update profile ❌"
    );
  } finally {
    setLoadingProfile(false);
  }
};



  useEffect(() => {
  if (profile) {
    setEditForm({
      first_name: profile.first_name || "",
      last_name: profile.last_name || "",
      email: profile.email || "",
      phone: profile.phone || "",
      location: profile.location || "",
      dob: profile.dob || "",
      gender: profile.gender || "",
    });
  }
}, [profile]);

const [visibleProfile, setVisibleProfile] = useState(1)


  if (loading) return <Loader />;

  


  const profileCotent = (
  <div className="lg:ml-64">

    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 sm:gap-4 gap-2 mt-8">

      {/* 1 */}
      <button
        onClick={handleOpenVisibility}
        className="bg-[var(--primary-color)] text-[var(--text-color)] hover:scale-[1.02] transition rounded-xl cursor-pointer shadow sm:p-5 p-3 flex flex-col items-start text-left"
      >

        <div className="p-3 rounded-full bg-blue-100 text-blue-600 mb-4">
          <Settings />
        </div>

        <p className="sm:text-lg text-sm  font-semibold text-[var(--text-color)]">
          Visibility Setting
        </p>

        <p className="sm:text-sm text-xs whitespace-nowrap text-[var(--text-color)] mt-1">
          Control profile visibility
        </p>
      </button>

        <button
          onClick={() => {
              if (profile?.upgrade?.status === "approved") {
                  setShowUpgradeModal(true);
              }
          }}
          disabled={profile?.upgrade?.status !== "approved"}
          className={`bg-[var(--primary-color)] text-[var(--text-color)] transition rounded-xl shadow sm:p-5 p-3 flex flex-col items-start text-left ${
              profile?.upgrade?.status === "approved"
                  ? "hover:scale-[1.02] cursor-pointer"
                  : "opacity-50 cursor-not-allowed"
          }`}
      >
          <div className="p-3 rounded-full bg-green-100 text-green-600 mb-4">
              <BadgeCheck size={24} />
          </div>

          <p className="sm:text-lg text-sm font-semibold text-[var(--text-color)]">
              Edit Upgrade Profile
          </p>

          <p className="sm:text-sm text-xs whitespace-nowrap text-[var(--text-color)] mt-1">
              {profile?.upgrade?.status === "approved"
                  ? "Update your upgraded profile details"
                  : "Upgrade your profile to unlock this feature"}
          </p>
      </button>
      {/* 2 */}
      <button
        onClick={() => setShowEditModal(true)}
         className="bg-[var(--primary-color)] text-[var(--text-color)] hover:scale-[1.02] transition rounded-xl cursor-pointer shadow sm:p-5 p-3 flex flex-col items-start text-left"
      >

        <div className="p-3 rounded-full bg-green-100 text-green-600 mb-4">
          <UserX2 />
        </div>

        <p className="sm:text-lg text-sm  font-semibold text-[var(--text-color)]">
          Profile Setting
        </p>

        <p className="sm:text-sm text-xs whitespace-nowrap text-[var(--text-color)] mt-1">
          Edit your personal profile
        </p>
      </button>

      {/* 3 */}
       {
            user?.admin_choice === "arabic_teacher" &&
            user?.teacher_profile_completed &&
      <button
        onClick={() => handleEdit(teacher)}
         className="bg-[var(--primary-color)] text-[var(--text-color)] hover:scale-[1.02] transition rounded-xl cursor-pointer shadow sm:p-5 p-3 flex flex-col items-start text-left"
      >

        <div className="p-3 rounded-full bg-red-100 text-red-600 mb-4">
          <BookOpen />
        </div>

        <p className="sm:text-lg text-sm  font-semibold text-[var(--text-color)]">
          Teacher Profile
        </p>

        <p className="sm:text-sm text-xs whitespace-nowrap text-[var(--text-color)] mt-1">
          View teacher information
        </p>
      </button>
      }


      {/* 5 */}
      <button
        onClick={() => setOpenDelete(true)}
         className="bg-[var(--primary-color)] text-[var(--text-color)] hover:scale-[1.02] transition rounded-xl cursor-pointer shadow sm:p-5 p-3 flex flex-col items-start text-left"
      >

        <div className="p-3 rounded-full bg-red-100 text-red-600 mb-4">
          <LogOut />
        </div>

        <p className="sm:text-lg text-sm  font-semibold text-[var(--text-color)]">
          Delete Account
        </p>

        <p className="sm:text-sm text-xs whitespace-nowrap text-[var(--text-color)] mt-1">
          Permanently remove account
        </p>
      </button>

      {/* 6 */}
      <button
        onClick={() => setShowTwoStep(true)}
         className="bg-[var(--primary-color)] text-[var(--text-color)] hover:scale-[1.02] transition rounded-xl cursor-pointer shadow sm:p-5 p-3 flex flex-col items-start text-left"
      >

        <div className="p-3 rounded-full bg-orange-100 text-orange-600 mb-4">
          <LogInIcon />
        </div>

        <p className="sm:text-lg text-sm  font-semibold text-[var(--text-color)]">
          Two Step Verification
        </p>

        <p className="sm:text-sm text-xs whitespace-nowrap text-[var(--text-color)] mt-1">
          Secure your account login
        </p>
      </button>

      <button
        onClick={() =>
          setShowPasskeys(true)
        }
        className="bg-[var(--primary-color)] text-[var(--text-color)] hover:scale-[1.02] transition rounded-xl cursor-pointer shadow sm:p-5 p-3 flex flex-col items-start text-left"
      >

        <div className="p-3 rounded-full bg-yellow-100 text-yellow-600 mb-4">
          <KeyRound />
        </div>

        <p className="sm:text-lg text-sm font-semibold text-[var(--text-color)]">
          Passkeys
        </p>

        <p className="sm:text-sm text-xs text-[var(--text-color)] mt-1">
           Secure login using fingerprint, Face ID or device PIN
        </p>
      </button>


        <button
        onClick={openMyBio}
        className="bg-[var(--primary-color)] text-[var(--text-color)] hover:scale-[1.02] transition rounded-xl cursor-pointer shadow sm:p-5 p-3 flex flex-col items-start text-left"
      >

        <div className="p-3 rounded-full bg-blue-100 text-blue-600 mb-4">
          <UserRound />
        </div>

        <p className="sm:text-lg text-sm font-semibold">
          {bioLoading
            ? "Loading..."
            : enabled
              ? "Manage Biodata"
              : "Biodata"}
        </p>

        <p className="sm:text-sm text-xs mt-1 opacity-80">
          {enabled
            ? "Edit your profile, education & career"
            : "Add your personal biodata information"}
        </p>

      </button>


      {/* 7 */}
      <button
        onClick={() =>
          setShowSwitchAccount(true)
        }
         className="bg-[var(--primary-color)] text-[var(--text-color)] hover:scale-[1.02] transition rounded-xl cursor-pointer shadow sm:p-5 p-3 flex flex-col items-start text-left"
      >

        <div className="p-3 rounded-full bg-cyan-100 text-cyan-600 mb-4">
          <BookCheck />
        </div>

        <p className="sm:text-lg text-sm  font-semibold text-[var(--text-color)]">
          Switch Account
        </p>

        <p className="sm:text-sm text-xs whitespace-nowrap text-[var(--text-color)] mt-1">
          Add or switch accounts
        </p>
      </button>

      {/* 8 */}
      <button
        onClick={() =>
          setShowAppearance(true)
        }
         className="bg-[var(--primary-color)] text-[var(--text-color)] hover:scale-[1.02] transition rounded-xl cursor-pointer shadow sm:p-5 p-3 flex flex-col items-start text-left"
      >

        <div className="p-3 rounded-full bg-purple-100 text-purple-600 mb-4">
          <Palette />
        </div>

        <p className="sm:text-lg text-sm  font-semibold text-[var(--text-color)]">
          Appearance
        </p>

        <p className="sm:text-sm text-xs whitespace-nowrap text-[var(--text-color)] mt-1">
          Dark mode & theme colors
        </p>
      </button>

      {/* 9 */}
      <button
        onClick={() => setShowEditModal(true)}
         className="bg-[var(--primary-color)] text-[var(--text-color)] hover:scale-[1.02] transition rounded-xl cursor-pointer shadow sm:p-5 p-3 flex flex-col items-start text-left"
      >

        <div className="p-3 rounded-full bg-pink-100 text-pink-600 mb-4">
          <TrafficCone />
        </div>

        <p className="sm:text-lg text-sm  font-semibold text-[var(--text-color)]">
          Privacy
        </p>

        <p className="sm:text-sm text-xs whitespace-nowrap text-[var(--text-color)] mt-1">
          Manage your privacy options
        </p>
      </button>

    </div>
    {
      openVisibility && (
         <div className=" gap-4 fixed inset-0 bg-black/50 backdrop-blur-md flex items-center justify-center z-50">
          
        <div className="max-w-5xl bg-[var(--bg-color)]  rounded-xl  z-50 mt-0 mx-auto px-4 py-4">
     

     
         <div className="flex justify-between items-center gap-4  bg-opacity-50 flex items-center justify-center z-50">
        <button
          onClick={() => setEditVisibility(!editVisibility)} title="profile visibility"
          className="px-2 py-1 bg-gray-100 text-black rounded hover:bg-gray-500"
        >
          {editVisibility ? <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
            :
            <button className="inline-flex p-1 gap-2 text-sm font-bold items-center">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
            </svg>
            Visibility
            </button>
            }
        </button>
        {!editVisibility &&
         <button
          onClick={handleOpenVisibility}
          title="Edit"
           className="px-2 py-1 bg-gray-100 text-black rounded hover:bg-gray-500">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button> 
        }
      </div>
      

      {/* Profile Details */}
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
        <ProfileCard
          icon={<Calendar />}
          label="Date of Birth"
          value={visibility.dob ? profile.dob : "Hidden"}
          editable={editVisibility}
          onToggle={() => handleToggleVisibility("dob")}
          isVisible={visibility.dob}
        />
        
        <ProfileCard
          icon={<MapPin />}
          label="Location"
          value={visibility.location ? profile.location : "Hidden"}
          editable={editVisibility}
          onToggle={() => handleToggleVisibility("location")}
          isVisible={visibility.location}
        />
        <ProfileCard
          icon={<Mail />}
          label="Email"
          value={visibility.email ? profile.email : "Hidden"}
          editable={editVisibility}
          onToggle={() => handleToggleVisibility("email")}
          isVisible={visibility.email}
        />
        <ProfileCard
          icon={<Phone />}
          label="Phone"
          value={visibility.phone ? profile.phone : "Hidden"}
          editable={editVisibility}
          onToggle={() => handleToggleVisibility("phone")}
          isVisible={visibility.phone}
        />
        
        <ProfileCard
          icon={<User />}
          label="Gender"
          value={visibility.gender ? profile.gender : "Hidden"}
          editable={editVisibility}
          onToggle={() => handleToggleVisibility("gender")}
          isVisible={visibility.gender}
        />
       
      </div> 

      {editVisibility && (
        <div className="mt-6 flex justify-end">
          <button onClick={saveVisibility} className="px-2 py-2 bg-green-600 text-white rounded hover:bg-green-700">
            {loadingVisibility ? (
              <svg
                className="animate-spin h-5 w-5 text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                ></path>
              </svg>
            ) : 
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
            <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" />
            </svg>
    }

          </button>
        </div>
      )}

  

        </div>
        </div>
      )
    }


    </div>
  )

  const teacherProfile = (
    <div>
       {editingTeacher && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4">
         <TeacherFormEdit 
          teacher={editingTeacher}
          onClose={handleClose}
          onUpdate={handleUpdate}
          setTeacher={setTeacher}
           />
        </div>
      )}
      </div>
  )
  const content = (
  

      
    <div>
       {showEditModal && (
        <div className="fixed inset-0 bg-[var(--bg-color)]/50 backdrop-blur-md text-[var(--text-color)] flex items-center justify-center z-50">
          <div className="bg-[var(--bg-color)] text-[var(--text-color)] rounded-xl shadow-lg w-full max-w-lg p-6 relative">
            <h3 className="text-xl font-bold mb-4">Edit Profile</h3>
            <div className="flex flex-col gap-4">
             <input
                type="text"
                name="first_name"
                value={editForm.first_name}
                onChange={handleFormChange}
                className="border p-2 rounded w-full text-black"
                placeholder="First Name"
                />

              <input
                type="text"
                name="last_name"
                value={editForm.last_name}
                onChange={handleFormChange}
                placeholder="Last Name"
                className="border p-2 rounded w-full text-black"
              />
              <input
                type="email"
                name="email"
                value={editForm.email}
                onChange={handleFormChange}
                placeholder="Email"
                className="border p-2 rounded w-full text-black"
              />
              <input
                type="text"
                name="phone"
                value={editForm.phone}
                onChange={handleFormChange}
                placeholder="Phone"
                className="border p-2 rounded w-full text-black"
              />
              <input
                type="text"
                name="location"
                value={editForm.location}
                onChange={handleFormChange}
                placeholder="Location"
                className="border p-2 rounded w-full text-black"
              />
              <input
                type="date"
                name="dob"
                value={editForm.dob}
                onChange={handleFormChange}
                placeholder="Date of Birth"
                className="border p-2 rounded w-full text-black"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowEditModal(false)}
                className="px-2 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
              >
               <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
</svg>

              </button>
              <button
                onClick={saveProfile}
                className="px-2 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
              {loadingProfile ? (
    <svg
      className="animate-spin h-5 w-5 text-white"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      ></circle>
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
      ></path>
    </svg>
  ) : 
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
            <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" />
            </svg>
    }


              </button>
            </div>
          </div>
        </div>
      )}
    
   </div>
  );

   
  return(
    <div>
      <h1 className="text-2xl text-[var(--text-color)] lg:ml-64 font-bold border-b-2 px-2 py-3 border-blue-400">Settings</h1>
        {profileCotent}
        {content}
        {teacherProfile}

        {
          openDelete && (
             <div className="fixed inset-0 bg-[var(--bg-color)]/50 backdrop-blur-md text-[var(--text-color)] flex items-center justify-center z-50">
              <div className="bg-[var(--bg-color)] mx-auto p-6 rounded-lg w-80 sm:w-96">
              <h2 className="font-bold text-xl text-center mb-3">
                ⚠️ Delete Account
              </h2>
              <p className="text-sm font-semibold text-center text-[var(--text-color)] mb-8">
                This Action cannot be undone, you will lost your account profile and could 
                not be able to restore. are you sure, you want to 
                close your Account.
              </p>
              <div className="flex justify-around items-center">
              <button onClick={() => setOpenDelete(false)}
                className="bg-gray-800 text-white px-4 py-2 rounded"
                >
                Cancel
              </button>

              <button onClick={handleDeleteAccount}
              disabled={loadingDelete}
              className="bg-red-800 text-white px-4 py-2 rounded"
              >
                {
              loadingDelete ? <svg
      className="animate-spin h-5 w-5 text-white"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      ></circle>
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
      ></path>
    </svg> : "Delete Account"
              }
              </button>
              </div>
              </div>
            </div>
          )
        }

        <SwitchAccountModal
        open={showSwitchAccount}
        onClose={() =>
          setShowSwitchAccount(false)
        }
        navigate={navigate}
        showNotification={showNotification}
      />

      <AppearanceModal
      open={showAppearance}
      onClose={() =>
        setShowAppearance(false)
      }
    />

    {
      showPasskeys && (
        <PasskeysModal
          onClose={() =>
            setShowPasskeys(false)
          }
        />
      )
    }

        {showTwoStep && (
                <TwoStepVerificationModal
                  onClose={() =>
                    setShowTwoStep(false)
                  }
                />
              )}

        {openModal && (
        <BiodataModal
          userId={selectedUserId}
          onClose={() => {
            setOpenModal(false);
            checkBio(); // refresh status after closing
          }}
        />
      )}


      {showUpgradeModal && (
          <ProfileUpgradeModal
              onClose={() => setShowUpgradeModal(false)}
              currentUser={authUser}
              onUpgradeSaved={(updatedUser) => {
                  // Update logged-in user
                  setAuthUser((prev) => ({
                      ...prev,
                      ...updatedUser,
                      upgrade: updatedUser.upgrade,
                  }));

                  // Update displayed profile immediately
                  setProfile((prev) => ({
                      ...prev,
                      ...updatedUser,
                      upgrade: updatedUser.upgrade,
                  }));
              }}
          />
      )}

        {notification.show && (
  <div
    className={`fixed top-5 right-5 z-[9999] px-4 py-3 rounded-lg shadow-lg text-white transition-all
      ${
        notification.type === "success"
          ? "bg-green-600"
          : "bg-red-600"
      }
    `}
  >
    {notification.message}
  </div>
)}

    </div>
  )


}

function ProfileCard({ icon, label, value, editable, onToggle, isVisible }) {
  return (
    <div className="bg-white rounded-xl shadow sm:p-5 p-3 flex items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <div className="p-3 rounded-full bg-blue-100 text-blue-600">{icon}</div>
        <div>
          <p className="sm:text-sm text-xs whitespace-nowrap text-gray-500">{label}</p>
          <p className="font-semibold text-gray-800">{value}</p>
        </div>
      </div>
      {editable && (
        <button onClick={onToggle}>
          {isVisible ? <Eye className="text-green-500" /> : <EyeOff className="text-red-500" />}
        </button>
      )}
    </div>
  );
}

function Loader() {
  return (
    <div className="animate-pulse lg:ml-64 bg-gray-700 rounded-2xl p-2">

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 sm:gap-4 gap-2">

        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((item) => (
          <div
            key={item}
            className="bg-white/20 border border-white/10 rounded-xl sm:p-5 p-3"
          >

            {/* ICON */}
            <div className="w-14 h-14 rounded-full bg-white/20 mb-4" />

            {/* TITLE */}
            <div className="h-5 w-32 rounded bg-white/20 mb-3" />

            {/* TEXT */}
            <div className="space-y-2">
              <div className="h-3 w-full rounded bg-white/20" />
              <div className="h-3 w-3/4 rounded bg-white/20" />
            </div>

          </div>
        ))}
      </div>
    </div>
  );
}
