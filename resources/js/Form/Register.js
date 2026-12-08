import { useRef, useState, useEffect, useMemo } from "react";
import api from "../Api/axios";
import { Home, Menu, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import dua_success from "./image/dua_success.png";
import success from "./image/path_islam.png";
import dua from "./image/dua.png";
import knowledge from "./image/dua_beneficial.png";
import ImageSlider from "./ImageSlider";
import TextSlider from "./TextSlider";
import Select from "react-select";
import countryList from "react-select-country-list";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import toast from "react-hot-toast";


// Islam
const texts = [
    {
      id: 1,
      title: "O Allah benefit me with what you taught me, and teach me that which will benefit me, and grant me knowledge which will benefit me",
    },
    {
      id: 2,
      title: "O Allah, I ask you for beneficiary knowledge, goodly provision and acceptable deeds",
    },
    {
      id: 3,
      title: "My Lord, truly I am in need of whatever good you bestow upon me",
    },
    {
      id: 4,
      title: "My Lord, Increase me in Knowledge",
    }
  ]

export default function RegisterPage() {
 
  const [menuOpen, setMenuOpen] = useState(false)
  const [ steps, setSteps] = useState(1)

   // Step 1
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [role, setRole] = useState('');

  // Step 2
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [phonenumber, setPhonenumber] = useState('');
  const [location, setLocation] = useState('');
  const [privacy, setPrivacy] = useState('');

  // OTP
  const [otpSent, setOtpSent] = useState(false);
  const [otpBoxes, setOtpBoxes] = useState(['','','','','','']);
  const inputsRef = useRef([]);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  // Step 4
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [phoneCountry, setPhoneCountry] = useState("");


  const options = useMemo(() => countryList().getData(), []);

  const getCountryNameFromCode = (code) => {

    if (!code) {
        return "";
    }

    const country = options.find(
        option =>
            option.value.toLowerCase() ===
            code.toLowerCase()
    );

    return country?.label || "";
};


  const navigate = useNavigate()


  const validateError = () => {
    const newErrors = {};

    if (!firstName) newErrors.firstName = "First name is required";
    if (!lastName) newErrors.lastName = "Last name is required";
    if (!dob) newErrors.dob = "Date of birth is required";
    if (!gender) newErrors.gender = "gender is required";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;

  }

 const handleNext = async () => {
  // Run local validation first
  if (!validateError()) return;

  setLoading(true);
  setErrors({});
  try {
    // Example API call to check something before next step
    const res = await api.post("/api/check", {
      firstName,
      lastName,
      dob,
      gender,
    });

    // If API responds without error, move to next step
  setSteps(2);

  } catch (err) {
    console.log("FULL ERROR:", err);
    console.log("SERVER RESPONSE:", err.response?.data);

    let msg = "Something went wrong";

    if (err.response) {
      const serverMsg = err.response.data.message || "";

      // Detect SQLSTATE or connection errors
      if (
        serverMsg.includes("SQLSTATE") ||
        serverMsg.toLowerCase().includes("connection") ||
        serverMsg.toLowerCase().includes("refused")
      ) {
        msg = "Server down, please try later";
      } else {
        msg = serverMsg || msg;
      }
    } else if (err.request) {
      msg = "Server not reachable, please try later";
    }

    setErrors({ general: msg });
}
 finally {
    setLoading(false);
  }
};

const autoSentOtp = async () =>{

  try{
    const response = await api.post("/api/send-otp", {email})
    setOtpSent(true)
  }
  catch(err){
    setErrors({errors: "Failed to send OTP. Try again."})
    return false;
  }
  
}

// The route api/check could not be found

  const handleNextRole = () =>{
    const newErrors = {}
    if (!role) newErrors.role = "role checked is required"

    if (Object.keys(newErrors).length > 0){
      return setErrors(newErrors)
    }

  setSteps(3)
    
  }

 const handleNextPassword = () => {
  const newErrors = {}

  // Check if fields are empty
  if (!password) newErrors.password = "Password is required";
  if (!passwordConfirm) newErrors.passwordConfirm = "Confirm password is required";

  // Strong password regex: min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char
  const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

  if (password && !strongPassword.test(password)) {
    newErrors.password = "least 8, include upper & lower case, num, and special character";
  }

  // Passwords match check
  if (password && passwordConfirm && password !== passwordConfirm) {
    newErrors.passwordConfirm = "Passwords do not match";
  }

  if (Object.keys(newErrors).length > 0) {
    return setErrors(newErrors);
  }

  // Clear errors and proceed
  setErrors({});
  setSteps(6);
};


const handleContactNext = async () => {
  const newErrors = {};
  setLoading(true);
    if (!email) {
      newErrors.email = "Email is required";
    }

    if (!location) {
      newErrors.location = "Please select your country";
    }

    if (location && phoneCountry) {

    const phoneCountryName =
        getCountryNameFromCode(phoneCountry);

    if (
        location.trim().toLowerCase() !==
        phoneCountryName.trim().toLowerCase()
    ) {

        newErrors.location =
            "Phone number does not match the selected country.";

    }
}

    const phoneNumber = parsePhoneNumberFromString(`+${phonenumber}`);

    if (!phoneNumber || !phoneNumber.isValid()) {
      newErrors.phonenumber = "Please enter a valid phone number.";
    }
  if (Object.keys(newErrors).length > 0) {
    setLoading(false);
    return setErrors(newErrors);
  }

  try {

    const emailCheck = await api.post("/api/check-email", { email });

    if (emailCheck.data.exists) {
      setErrors({ email: "Email already exists. Please login." });
      setLoading(false);
      return;
    }

    const phoneCheck = await api.post("/api/check-phone", {
      phone: phonenumber.slice(countryCode.length),
      phone_country_code: `+${countryCode}`,
    });

    if (phoneCheck.data.exists) {
      setErrors({ phonenumber: "Phone number already exists." });
      setLoading(false);
      return;
    }

    const sent = autoSentOtp();
    if (sent) setSteps(4);

  } catch (err) {
    console.log(err);

    const apiErrors = err.response?.data?.errors;

    if (apiErrors?.email) {
      setErrors(prev => ({ ...prev, email: apiErrors.email[0] }));
    }

    if (apiErrors?.phone) {
      setErrors(prev => ({
        ...prev,
        phonenumber: apiErrors.phone[0],
      }));
    }

  } finally {
    setLoading(false);
  }
};
  
  const verifyOtp = async () =>{

    const otp = otpBoxes.join('');
    if (otp.length !== 6){
      setErrors({ otp: 'Enter full 6-digit code' })
      return;
    }

    try {
    setLoading(true)
      await api.post('/api/verify-otp', {email, otp})
      setSteps(5);
    }
    catch(err){
      setErrors({ otp: "Invalid code. Try again." })
    }
    finally{
      setLoading(false)
    }

  }


const resendOtp = async () => {
  try {
    const response = await api.post("/api/send-otp", { email });
    setOtpSent(true);

    setResendTimer(30);
    const interval = setInterval(() => {
      setResendTimer(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

  } catch (err) {
    setErrors({ errors: "Failed to send OTP. Try again." });
  }
};


const handleOtpPaste = (e) => {

  e.preventDefault();

  const pastedData = e.clipboardData
    .getData("text")
    .replace(/\D/g, "")
    .slice(0, 6);

  if (!pastedData) return;

  const newOtp = [...otpBoxes];

  pastedData.split("").forEach((char, index) => {
    newOtp[index] = char;
  });

  setOtpBoxes(newOtp);

  // focus last filled input
  const lastIndex = pastedData.length - 1;

  if (inputsRef.current[lastIndex]) {
    inputsRef.current[lastIndex].focus();
  }
};


  const handleOtpChange = (value, index) => {
    if (!/^\d*$/.test(value)) return;

    const updated = [...otpBoxes];
    updated[index] = value;
    setOtpBoxes(updated);

    if (value && index < 5) {
      inputsRef.current[index + 1].focus();
    }
  };

  const handleOtpKeyDown = (e, index) => {
    if (e.key === "Backspace" && !otpBoxes[index] && index > 0) {
      inputsRef.current[index - 1].focus();
    }
  };

    const prevButton = () => setSteps((prev) => prev -1)
const clearError = (field) =>{

  setErrors(prev => ({...prev, [field]: ''}))

}

const handleRegister = async () => {

  setLoading(true);

  const phoneWithoutCode =
    phonenumber.slice(countryCode.length);

  const payload = {
    first_name: firstName,
    last_name: lastName,
    dob,
    gender,
    phone: phoneWithoutCode,
    phone_country_code: `+${countryCode}`,
    location,
    email,
    password,
    password_confirmation: passwordConfirm,
    privacy,
    role,
  };

  try {

    await api.post("/api/register", payload);

    localStorage.clear();

    sessionStorage.clear();

    delete api.defaults.headers.common["Authorization"];

    toast.success(
      "Registration successful. Please login."
    );

    navigate("/login");

  } catch (err) {

    if (err.response?.status === 422) {

      const validationErrors =
        err.response.data.errors;

      const firstError =
        Object.values(validationErrors)[0][0];

      toast.error(firstError);
    }

    else if (err.response?.data?.message) {

      toast.error(
        err.response.data.message
      );
    }

    else {

      toast.error(
        "Something went wrong. Try again.",
        "error"
      );
    }

  } finally {

    setLoading(false);
  }
};


    return (
    <div className="min-h-screen  flex flex-col bg-[var(--bg-color)] text-[var(--text-color)]">
      {/* Top Navigation */}
    <header className="flex justify-between items-center shadow-md py-4 px-8 md:px-16 lg:px-24 border-b relative">
      {/* Left - Homepage */}
      <Link
        to="/"
        className="hidden md:flex items-center font-bold gap-2 text-[var(--text-color)] border border-blue-600 px-4 py-2 rounded-full text-sm hover:bg-gray-400 transition"
      >
        <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth="1.5"
            stroke="currentColor"
            className="size-4"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18"
            />
          </svg> Homepage
      </Link>

      {/* Center Logo */}
      <p className="font-bold text-[var(--text-color)] text-sm sm:text-lg font-serif flex items-center gap-3">
        <Home /> An-Nuvia
      </p>

      {/* Right - About Us (desktop) */}
      <Link
        to="/about"
        className="hidden md:flex text-sm font-bold items-center gap-2 bg-blue-900 text-white px-5 py-2 rounded-full text-sm hover:bg-blue-700 transition"
      >
        About Us <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth="1.5"
            stroke="currentColor"
            className="size-4 rotate-180"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18"
            />
          </svg>
      </Link>

      {/* Mobile Menu Button */}
      <button
        className="md:hidden  text-[var(--text-color)]"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        {menuOpen ? <X size={28} className="hidden" /> : <Menu size={28} />}
      </button>

      {/* Mobile Menu Overlay */}
      {menuOpen && (
        <div className="fixed inset-0 bg-[var(--bg-color)]/40 backdrop-blur-md flex justify-center items-center z-50">
          <div className=" rounded-xl shadow-lg p-6 w-64 bg-[var(--bg-color)]  space-y-6 text-center">
            <X size={28} className=" text-[var(--text-color)] cursor-pointer" onClick={() => setMenuOpen(!menuOpen)} />
             <Link
              to="/"
              className="flex items-center font-bold justify-center gap-2 text-[var(--text-color)] border border-blue-600 px-3 py-3 rounded-full text-sm hover:bg-gray-400 transition"
            >
              Homepage
              <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth="1.5"
                  stroke="currentColor"
                  className="size-4 rotate-180"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18"
                  />
                </svg> 
            </Link>
            <Link
              to="/about"
              className="flex text-sm justify-center font-bold items-center gap-2 bg-blue-900 text-white px-3 py-3 rounded-full text-sm hover:bg-blue-700 transition"
            >
              About Us <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth="1.5"
                  stroke="currentColor"
                  className="size-4 rotate-180"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18"
                  />
                </svg>
            </Link>
          </div>
        </div>
      )}
    </header>


      {/* Main Content */}



  <div className=" text-[var(--text-color)] lg:hidden block pb-3 -md:mb-60 md:translate-y-28 mx-auto w-80 md:w-[600px] md:px-8 shadow-2xl rounded-2xl">
          <TextSlider texts={texts} />
        </div>
    <div className="flex flex-1 sm:-mt-5 flex-col lg:flex-row mb-10 justify-around items-center sm:p-3 gap-10">
        {/* Left Section - Form */}
        <div className=" flex justify-end float-left">
       
        </div>
         <div className="lg:w-5/12 md:w-[600px] w-80 mx-auto p-6 border border-1 border-blue-200 shadow-2xl rounded-lg">
         
          {
            steps === 1 && (
              <>
              <button
          className="px-4 py-2  -mb-5 bg-[var(--bg-color)] text-[var(--text-color)] font-bold rounded opacity-60 "
          
        >
          <Link to={'/login'}>
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6 bg-[var(--bg-color)] text-[var(--text-color)]">
  <path stroke-linecap="round" stroke-linejoin="round" d="M6.75 15.75 3 12m0 0 3.75-3.75M3 12h18" />
</svg>
</Link>
        </button>

          <h2 className="text-2xl font-bold text-center sm:py-5 bg-[var(--bg-color)] text-[var(--text-color)] mb-10">Tell us about yourself</h2>

          <div className="mt-6 sm:px-4">
            <div className="relative mb-7">
              <label className="absolute -top-3 left-3 bg-[var(--bg-color)] text-[var(--text-color)] px-1 text-sm  font-bold">First Name</label>
              <input value={firstName} onChange={(e)=>{setFirstName(e.target.value); clearError("firstName")} }  
              className="w-full text-black border border-blue-200 rounded px-4 py-3 border border-blue-200"/>
              <div>
                {errors.firstName && (
                  <p className="text-red-600 text-xs mt-1">{errors.firstName}</p>
                )}
              </div>
            </div>

             <div className="relative mt-7">
              <label className="absolute -top-3 left-3 bg-[var(--bg-color)] text-[var(--text-color)] px-1 text-sm  font-bold">Last Name</label>
              <input value={lastName} onChange={(e)=>{setLastName(e.target.value); clearError('lastName')} } 
              className="w-full border text-black rounded px-4 py-3 border border-blue-200"/>
                <div>
                  {
                    errors && (
                      <p className="text-red-600 text-xs mt-1">{errors.lastName}</p>
                    )
                  }
                </div>
            </div>
              <div className="sm:inline-flex gap-3 items-center">
             <div className="relative mt-7 sm:w-52 w-full">
              <label className="absolute -top-3 left-3 bg-[var(--bg-color)] text-[var(--text-color)] px-1 text-sm  font-bold">Date of Birth</label>
                <input
                  type="date"
                  value={dob}
                  required
                  onChange={(e) => {
                    setDob(e.target.value);
                    clearError("dob");
                  }}
                  className="hide-date-text w-full border text-black rounded px-4 py-3 cursor-pointer border 
                  border-blue-200 "
                />
            <div>
                  {
                    errors && (
                      <p className="text-red-600 text-xs mt-1">{errors.dob}</p>
                    )
                  }
                </div>
            </div>

             <div className="relative mt-7 sm:w-52 w-full">
              <label className="absolute -top-3 left-3 bg-[var(--bg-color)] text-[var(--text-color)] px-1 text-sm  font-bold">Gender</label>
              <select value={gender} onChange={(e)=>{setGender(e.target.value); clearError('gender')}} 
              className="w-full border text-black rounded px-4 py-3 border border-blue-200">
                <option value="">Select</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
              <div>
                  {
                    errors && (
                      <p className="text-red-600 text-xs mt-1">{errors.gender}</p>
                    )
                  }
                </div>
            </div>
            </div>
                <br />
                 {errors.general && (
              <div className="text-red-700 text-xs p-3 rounded mb-3">
                {errors.general}
              </div>
            )}

            <button  onClick={handleNext} className="px-4 py-2 bg-blue-700 mt-8 rounded float-right hover:bg-blue-800  hover:scale-105">
            {loading ? (
    <svg
      className="animate-spin h-5 w-5"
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
  ) : (
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
  <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
</svg>
  )}

            </button>
          </div>
        </>
            )
          }
          {steps === 2 && (
  <>
   <button
          className="px-4 py-2  text-[var(--text-color)] rounded opacity-60 "
          onClick={prevButton}
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
  <path stroke-linecap="round" stroke-linejoin="round" d="M6.75 15.75 3 12m0 0 3.75-3.75M3 12h18" />
</svg>

        </button>
    <h2 className="text-2xl font-bold text-center text-[var(--text-color)]">Choose Account Type</h2>

    <p className="text-center text-sm text-[var(--text-color)] mt-2">
      Select how you want to use the platform
    </p>

    <div className="mt-6 space-y-4">

      {/* Student */}
      <label
        className={`block border rounded-lg p-4 cursor-pointer transition text-sm ${
          role === "student"
            ? "border-blue-700 bg-blue-700 text-white"
            : "border-gray-800 text-[var(--text-color)]"
        }`}
      >
        <div className="flex items-center gap-3">
          <input
            type="radio"
            value="student"
            checked={role === "student"}
            onChange={(e) => {
              setRole(e.target.value);
              clearError("role");
            }}
          />
          <span className="font-medium">
            User
          </span>

          </div>

          <p className="text-sm leading-6  ml-7 opacity-80">
            Access Online Arabic Teachers, Order Halal products, Explore Educational Resources,
            and Connect with the Muslim Friends.
          </p>
          </label>

      {/* Admin */}
      <label
        className={`block border rounded-lg p-4 cursor-pointer transition text-sm ${
          role === "admin"
             ? "border-blue-700 bg-blue-700 text-white"
            : "border-gray-600 text-[var(--text-color)]"
        }`}
      >
        <div className="flex items-center gap-3">
          <input
            type="radio"
            value="admin"
            checked={role === "admin"}
            onChange={(e) => {
              setRole(e.target.value);
              clearError("role");
            }}
          />
          <span className="font-medium">
            Admin
          </span>

          </div>

          <p className="text-sm leading-6  ml-7 opacity-80">
            Teach Arabic Online, Sell Online Products of any Categories, Manage Platform Activities,
            and Help Grow The Islamic Learning.
          </p>  
          </label>

      {/* Error */}
      {errors.role && (
        <p className="text-red-600 text-sm font-semibold">{errors.role}</p>
      )}

      <div className="flex justify-end mt-6">

        <button
        onClick={handleNextRole}
          className="px-4 py-2 bg-blue-700 mt-8 text-white rounded flex justify-end items-end float-right hover:bg-blue-800  hover:scale-105"
        >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
  <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
</svg>

        </button>
      </div>
    </div>
  </>
)}

   {/* ------------------------ STEP 3 ------------------------ */}
      {steps === 3 && (
        <>
  <button
          className="px-4 py-2  bg-[var(--bg-color)] text-[var(--text-color)] rounded opacity-60 "
          onClick={prevButton}
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
  <path stroke-linecap="round" stroke-linejoin="round" d="M6.75 15.75 3 12m0 0 3.75-3.75M3 12h18" />
</svg>

        </button>
          <h2 className="text-2xl font-bold text-center text-[var(--text-color)] mb-7">What's your contact info?</h2>

          <div className="mt-6 space-y-4">

            {/* Email */}
           <div className="relative mt-7 sm:px-4 py-3">
              <label className="absolute -top-0 left-6 bg-[var(--bg-color)] text-[var(--text-color)] px-1 text-sm  font-bold">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e)=>{setEmail(e.target.value); clearError('email')}}
                className="w-full border text-black rounded px-4 py-3"
              />
              {errors.email && <p className="text-red-600 text-xs mt-1">{errors.email}</p>}
            </div>

         {/* Location */}
            <div className="relative mt-8 sm:px-4">
              <label className="absolute -top-2 left-8 bg-[var(--bg-color)] px-1 text-sm font-bold z-10">
                  Location
              </label>

              <Select
                    options={options}
                    value={options.find(option => option.label === location)}
                    onChange={(selected) => {
                      setLocation(selected.label); // Store "Nigeria"
                      clearError("location");
                    }}
                    placeholder="Select Location"
                    isSearchable
                    menuPortalTarget={document.body}
                    className="cursor-pointer"
                    styles={{
                        control: (base) => ({
                            ...base,
                            minHeight: 48,
                            paddingTop: "0.25rem",
                            paddingBottom: "0.25rem",
                            borderRadius: "0.5rem",
                        }),

                        singleValue: (base) => ({
                            ...base,
                            color: "#000",
                        }),

                        input: (base) => ({
                            ...base,
                            color: "#000",
                        }),

                        placeholder: (base) => ({
                            ...base,
                            color: "#6b7280",
                        }),

                        option: (base, state) => ({
                            ...base,
                            color: "#000",
                            backgroundColor:
                                state.isSelected
                                    ? "#e5e7eb"
                                    : state.isFocused
                                    ? "#f3f4f6"
                                    : "#fff",
                        }),

                        menuPortal: (base) => ({
                            ...base,
                            zIndex: 9999,
                        }),
                    }}
                  />

              {errors.location && (
                  <p className="text-red-600 text-xs mt-2">
                      {errors.location}
                  </p>
              )}
            </div>

            
           <div className="relative mt-7 sm:px-4 py-3">
            <label className="absolute z-50 top-1 left-6 bg-[var(--bg-color)] text-[var(--text-color)] px-1 text-sm  font-bold">
              Phone Number
            </label>

            <PhoneInput
            country={"ng"}
            value={phonenumber}
            onChange={(value, country) => {
              setPhonenumber(value);
              setCountryCode(country.dialCode);
              setPhoneCountry(country.countryCode.toUpperCase()); // NG, US, GB...
              clearError("phonenumber");
              clearError("location");
            }}
              inputProps={{
                required: true,
              }}
              containerClass="w-full"
              inputClass="!w-full !h-[48px] !py-1 !bg-white !text-black !pl-14"
              buttonClass="!bg-white !border-r !border-gray-300"
            />

            {errors.phonenumber && (
              <p className="text-red-600 text-xs mt-1">
                {errors.phonenumber}
              </p>
            )}
          </div>

           

            <button
              onClick={handleContactNext}
             className="px-4 py-2 bg-blue-700 mt-8 rounded flex justify-end 
             items-end float-right hover:bg-blue-800  hover:scale-105 text-white"
        >
          
              {loading ?  <svg
      className="animate-spin h-5 w-5"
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
    </svg> : <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
  <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
</svg>  }
            </button>
          </div>
        </>
      )}

 {steps === 4 && (
        <>
        <button
          className="px-4 py-2  text-[var(--text-color)] rounded opacity-60 "
          onClick={prevButton}
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
  <path stroke-linecap="round" stroke-linejoin="round" d="M6.75 15.75 3 12m0 0 3.75-3.75M3 12h18" />
</svg>

        </button>
          <h2 className="text-2xl font-bold text-[var(--text-color)] text-center">Verify your login</h2>
          <p className=" text-[var(--text-color)] mt-2 text-center">Enter the 6-digit code sent to your email</p>

          <div className="mt-6 flex gap-3 mx-auto justify-center">
            {otpBoxes.map((val, i) => (
              <input
                key={i}
                ref={(el) => (inputsRef.current[i] = el)}
                value={val}
                maxLength={1}
                onChange={(e) => {
                  handleOtpChange(e.target.value, i);
                  clearError("otp");
                }}
                onKeyDown={(e) =>
                  handleOtpKeyDown(e, i)
                }
                onPaste={handleOtpPaste}
                className="sm:w-14 sm:h-14 w-10 h-10 text-center text-black border rounded text-xl"
              />
            ))}
          </div>
             <div className="mt-4 text-center">
      <button
      onClick={resendOtp}
      disabled={resendTimer > 0}
      className={`px-4 py-2 rounded mx-auto font-bold transition
        ${resendTimer > 0
          ? "text-[var(--text-color)] cursor-not-allowed"
          : "text-blue-900 hover:text-blue-800 cursor-pointer"
        }
      `}
    >
      {resendTimer > 0
        ? `Resend OTP in ${resendTimer}s`
        : "Resend OTP"}
    </button>

    </div>
          {errors.otp && <p className="text-red-600 sm:translate-x-8 translate-x-2 text-xs mt-2">{errors.otp}</p>}

          <button
            className="mt-6 px-4 py-3 bg-blue-700 text-white text-sm float-right rounded  hover:bg-blue-800  hover:scale-105"
            onClick={verifyOtp}
          >
            {loading ? (
    <svg
      className="animate-spin h-5 w-5 "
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
  ) : (
    "Verify OTP"
  )}
          </button>
        </>
      )}

      {steps === 5 && (
  <>
    <button
      className="px-4 py-2 text-[var(--text-color)] rounded opacity-60"
      onClick={prevButton}
    >
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="size-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 15.75 3 12m0 0 3.75-3.75M3 12h18" />
      </svg>
    </button>

    <h2 className="text-2xl font-bold text-[var(--text-color)] text-center">Create a password</h2>

    <div className="mt-4 space-y-3">
      {/* Password field */}
      <div className="relative mt-7 sm:px-4 py-3">
        <label className=" text-[var(--text-color)] bg-[var(--bg-color)] absolute text-[13px] font-bold top-1 sm:left-6 left-2">
          Password
        </label>
        <input
          type={showPassword ? "text" : "password"}
          value={password}
          onChange={(e) => { setPassword(e.target.value); clearError('password') }}
          className="w-full border rounded px-4 py-3 text-black"
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-6 top-5 text-gray-500"
        >
          {showPassword ? (
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M10.5 10.5a3 3 0 104.5 4.5M9.75 14.25l4.5-4.5" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 5c-7 0-10 7-10 7s3 7 10 7 10-7 10-7-3-7-10-7zM12 9a3 3 0 100 6 3 3 0 000-6z" />
            </svg>
          )}
        </button>
        {errors.password && <p className="text-red-600 text-xs mt-2">{errors.password}</p>}
      </div>

      {/* Confirm Password */}
      <div className="relative mt-7 sm:px-4 py-3">
        <label className=" text-[var(--text-color)] bg-[var(--bg-color)] absolute text-[13px] font-bold top-1 sm:left-6 left-2">
          Confirm password
        </label>
        <input
          type={showPasswordConfirm ? "text" : "password"}
          value={passwordConfirm}
          onChange={(e) => { setPasswordConfirm(e.target.value); clearError('passwordConfirm') }}
          className="w-full border rounded px-4 py-3 text-black"
        />
        <button
          type="button"
          onClick={() => setShowPasswordConfirm(!showPasswordConfirm)}
          className="absolute right-6 top-6 text-gray-500"
        >
          {showPasswordConfirm ? (
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M10.5 10.5a3 3 0 104.5 4.5M9.75 14.25l4.5-4.5" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 5c-7 0-10 7-10 7s3 7 10 7 10-7 10-7-3-7-10-7zM12 9a3 3 0 100 6 3 3 0 000-6z" />
            </svg>
          )}
        </button>
        {errors.passwordConfirm && <p className="text-red-600 text-xs mt-1">{errors.passwordConfirm}</p>}
      </div>
    </div>

    <button
      onClick={handleNextPassword}
      className="px-4 py-2 bg-blue-700 text-white mt-8 rounded flex justify-end items-end float-right hover:bg-blue-800 hover:scale-105"
    >
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="size-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
      </svg>
    </button>
  </>
)}



{steps === 6 && (
  <>
  <button
          className="px-4 py-2  text-[var(--text-color)] rounded opacity-60 "
          onClick={prevButton}
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
  <path stroke-linecap="round" stroke-linejoin="round" d="M6.75 15.75 3 12m0 0 3.75-3.75M3 12h18" />
</svg>

        </button>
    <h2 className="sm:text-2xl text-sm font-bold text-[var(--text-color)] text-center">⚠️ Terms and Conditions</h2>

    <div className="mt-4 space-y-3">

      {/* ⚠️ Privacy Agreement Added Here */}
      <div className="mt-6">
        <div className="flex items-start gap-2">
          <input
            type="checkbox"
            id="agree"
            checked={privacy}
            onChange={(e) => setPrivacy(e.target.checked)}
            className="mt-1 w-5 h-5 cursor-pointer text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />

          <label htmlFor="agree" className="text-sm bg-[var(--bg-color)] text-[var(--text-color)] leading-relaxed">
            I have read and agree to the{" "}
            <span className="font-semibold text-blue-500">Terms and Islamic Privacy Policy</span>,
            which ensures that this platform —
            <span className="font-semibold text-blue-500">An-Nuvia</span> — operates
            according to Islamic values and principles. By continuing, I acknowledge that:
            <ul className="list-disc ml-6 mt-2  text-[var(--text-color)]">
              <li>All shared content must be respectful and within the bounds of Islamic teachings.</li>
              <li>Publishing or promoting haram, inappropriate, or misleading material is strictly prohibited.</li>
              <li>There must be no involvement in exam malpractice, dishonesty, or any unethical activity.</li>
              <li>Knowledge shared should benefit others sincerely for the sake of Allah.</li>
              <li>Privacy, modesty, and integrity of all users will be respected.</li>
            </ul>

            {errors.privacy && (
              <p className="text-red-800 mt-2 font-semibold text-xs">{errors.privacy}</p>
            )}
          </label>
        </div>
      </div>

      {/* Buttons */}
      <div className="flex justify-end mt-6">
        <button
          onClick={handleRegister}
          className="px-4 py-3 text-sm bg-green-600 mt-4 rounded text-white"
          disabled={loading}
        >
          {loading ? (
    <svg
      className="animate-spin h-5 w-5"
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
  ) : (
    "Register"
  )}
        </button>

        {/* {notify.message && (
          <Notification
            message={notify.message}
            type={notify.type} // "success" = green, "error" = red
            onClose={() => setNotify({ message: "", type: "" })}
          />
        )} */}

      </div>
    </div>
  </>
)}

         </div>
        {/* Right Section - Image */}
        <div className="flex-1 hidden rounded-2xl lg:flex">
         <ImageSlider images={[success,knowledge, dua, dua_success]}  />
        </div>
      </div>
  
    </div>
  );
}
