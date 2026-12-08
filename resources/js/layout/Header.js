import { useEffect, useState, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom' 
import {Bell, BookTemplateIcon, Briefcase,
    Search,
    PlusCircle,
    ClipboardList, EggFried, Home, LayoutDashboard, MessageCircleIcon, PlaySquare, User2, Workflow, 
    ChevronDown,
    Smartphone, Download, X ,
    AlertCircle,
    CarFront} from "lucide-react";
import { useAuth } from './AuthProvider';
import { linkList, islamicApps } from '../pages/homepageComponent/LinkDataHeader';
import SearchUser from './SearchUser';
import ChatPage from '../chat/chatbox/Chatpage';
import CreateAdvertisementModal from '../advertisement/CreateAdvertisementModal';
import CreateJobModal from '../job/CreateJobModal';
import api from '../Api/axios';
import useApplicationNotification from '../job/useApplicationNotification';
import toast from 'react-hot-toast';
import ReelViewerModal from '../pages/reel/ReelViewerModal';
import { createPortal } from "react-dom";


function Navbar({messageOpen, activeChat, setActiveChat,
  chats, setChats, handleMessageOpenHeader, unreadCount,  friendCount, homeCount, reelCount,
  handleFriendClick, handleHomeClick, handleReelClick, handleMessageClick,
  handleNotification, unreadNotification, messagesMap, setMessagesMap, setUiMode, uiMode, togglePopup,
  showSettings, setShowSettings, setMessages, incomingCall, setIncomingCall, callMode, setCallMode,
  showAdvertisement, setShowAdvertisement, showJobCreate, setShowJobCreate,
  meetingData, setMeetingData, setShow, jobProfile, handleVideoClick, videoCount,
  reelUsers, openUserReels,
  sending, setSending, closeViewer, nextReel, 
  previousReel, selectedReel, selectedUser,
  markReelViewed, open, setOpen, openReport,
  setOpenReport, showImagePicker, setShowImagePicker,
  messageOpenShare, setMessageOpenShare, shares,
  setShares, setMyReels, setReelUsers,
  selectedReelIndex, selectedUserIndex,
  setMediaIndex,
  mediaIndex, setProgress, progress, setMessage,
  message, setReaction, reaction, setShowOptions, showOptions, handleReelCreated,
  loadingChats, fetchChats }) {

      const [menu, setMenu] = useState(false)
      const homepage = useLocation().pathname
      
      const { isLoggedin, user } = useAuth()
      const [showProfileRequiredModal, setShowProfileRequiredModal] = useState(false);
      const [showApp, setShowApp] = useState(false);
      const navigate = useNavigate()

      const {
            applicationCount,
            markApplicationsAsRead
        } = useApplicationNotification();


  const [showAppDownload, setShowAppDownload] = useState(false);
  const [seeMoreApps, setSeeMoreApps] = useState(false);
  const authUser = useAuth()


        const [reelVideos, setReelVideos] = useState([]);
        const [reelsLoading, setReelsLoading] = useState(true);

        useEffect(() => {
            const fetchReelVideos = async () => {
                try {
                    const response = await api.get("/api/reels-get");

                    const reels = Array.isArray(response.data?.posts)
                        ? response.data.posts.filter(
                            reel => reel?.post_type === "reel"
                        )
                        : [];

                    setReelVideos(reels);
                } catch (error) {
                    console.error(
                        "REEL LOAD ERROR:",
                        error.response?.data || error
                    );
                } finally {
                    setReelsLoading(false);
                }
            };

            fetchReelVideos();
        }, []);

    
    
    const filteredLinks = linkList.filter((item) => {
    if (item.admin_choice && item.admin_choice !== authUser?.admin_choice) {
        return false;
    }

    return true;
});


const [showHeader, setShowHeader] = useState(true);

const lastScrollY = useRef(0);
const scrollTimeout = useRef(null);

useEffect(() => {
    const handleScroll = () => {
        const currentScrollY = window.scrollY;

        // Always show header at the top
        if (currentScrollY <= 10) {
            setShowHeader(true);
            lastScrollY.current = currentScrollY;
            return;
        }

        // Scrolling down
        if (currentScrollY > lastScrollY.current) {
            setShowHeader(false);
        }

        // Scrolling up
        if (currentScrollY < lastScrollY.current) {
            setShowHeader(true);
        }

        lastScrollY.current = currentScrollY;

        // If user stops scrolling, show header
        clearTimeout(scrollTimeout.current);

        scrollTimeout.current = setTimeout(() => {
            setShowHeader(true);
        }, 500);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
        window.removeEventListener("scroll", handleScroll);
        clearTimeout(scrollTimeout.current);
    };
}, []);
   
    const dashboardLink =
    user?.role === "admin" ? "/admin/dashboard" : "/student/dashboard";

// login

    const check = (
        <div className='relative'>
        <Link
          to={dashboardLink}
          className="bg-gray-800 uppercase text-2xl font-bold text-white px-2 w-10 h-10 py-2 rounded-full  hover:bg-gray-900"
        >
          {user?.first_name[0]}{user?.last_name[0]}
          
        </Link>
       
        </div>
    );

    const checkMobile = (
        <div className='flex flex-row bg-gray-900 h-24 md:h-32 justify-between items-center p-3 rounded-lg'>
          <div className='inline-flex gap-2 md:gap-4 items-start'>
          <Link
            to={dashboardLink}
            className="bg-gray-800 uppercase text-4xl uppercase font-bold text-white px-2 w-16 h-16 py-2 rounded-full  hover:bg-gray-900"
          >
            {user?.first_name[0]}{user?.last_name[0]}
            
          </Link>
          <div>

          <p className='text-white uppercase text-xl font-bold uppercase whitespace-wrap'>{user?.first_name} • {user?.last_name}</p>
         <Link to={dashboardLink} className='inline-flex items-center md:mt-1 text-white mt-2 rounded gap-1
          font-bold text-sm md:text-xl'>
              <LayoutDashboard width={18}/> Dashboard
          </Link>
          </div>
          </div>
        </div>
    );

   


    const handlemenu = () => {
      setMenu(!menu)
  }

    return (
      <>
       <header
            className={`
                fixed top-0 left-0 w-full
                z-50
                bg-white
                border-b
                shadow
                px-1
                sm:py-2
                py-2
                -mb-12 lg:mb-0
                transition-transform
                duration-300
                ease-in-out
                ${showHeader ? "translate-y-0" : "-translate-y-full"}
            `}
        >
          
{/*  */}
          <nav className='flex flex-row justify-between items-center lg:mx-7'>
                     <div className='hidden sm:block'>
                        <div className='inline-flex items-center gap-6'>
                          <Link to={'/'}>
                          <img className='' src="/images/favicon.png" alt='logo' width={120} height={80}/>
                          </Link>
          
                          <div className="lg:block hidden">
                          <SearchUser  />
                        </div>
                        </div>
                        </div>
                      <div className=''> 
                        <div className='sm:gap-6 gap-4 font-bold inline-flex '> 
                        
                          <Link
                          to="/"
                          onClick={() => {handleHomeClick(); togglePopup()}}
                          className={`${
                            homepage === "/" && !messageOpen
                              ? "text-blue-600"
                              : "text-gray-600 hover:text-gray-800"
                          }
                          sm:text-[13px] text-[8px]
                          rounded lg:p-2 px-1 py-2
                          flex flex-col items-center gap-1 relative`}
                        >
                          <Home />
          
                          {homeCount > 0 && (
                            <span className="absolute top-5 right-1 bg-red-500 text-white
                            text-[10px] px-1.5 rounded-full">
                              {homeCount > 15 ? "15+" : homeCount}
                            </span>
                          )}
          
                          Home
                        </Link>
                          {/* Friend */}
                          <Link
                          to="/friend"
                          onClick={() => {handleFriendClick(); togglePopup()}}
                          className={`${
                            homepage === "/friend" && !messageOpen
                              ? "text-blue-600"
                              : "text-gray-600 hover:text-gray-800"
                          }
                          sm:text-[13px] text-[8px]
                          rounded lg:p-2 px-1 py-2
                          flex flex-col items-center gap-1 relative`}
                        >
                          <EggFried />
          
                          {friendCount > 0 && (
                            <span className="absolute top-5 right-1 bg-red-500
                            text-white text-[10px] px-1.5 rounded-full">
                              {friendCount}
                            </span>
                          )}
          
                          Friend
                        </Link>
                          {/* Message */}
                           

                           <button
                            onClick={() => {handleMessageOpenHeader(); handleMessageClick(); togglePopup()}}
                            className={`${
                              messageOpen
                                ? "text-blue-600"
                                : "text-gray-600 hover:text-gray-800"
                            } sm:text-[13px] text-[8px]
                            rounded lg:p-2 px-1 py-2
                            flex flex-col items-center gap-1 relative block sm:hidden`}
                          >
                            <MessageCircleIcon />
          
                            {/* ✅ Notification badge */}
                            {unreadCount > 0 && (
                              <span className="absolute top-5 right-1 bg-red-500 text-white 
                              text-[10px] px-1.5 rounded-full">
                                {unreadCount}
                              </span>
                            )}
          
                            Message
                          </button>


                          {/* Video Islami */}
                    
                
                    <button
                        type="button"
                        onClick={() => {
                            if (reelsLoading) {
                                return;
                            }

                            if (!reelVideos.length) {
                                toast.error("No reels available.");
                                return;
                            }

                            const firstUnviewedReel = reelVideos.find(
                                reel => reel?.has_viewed === false || reel?.viewed === false
                            );
 
                            const reelToOpen =
                                firstUnviewedReel || reelVideos[0];

                            navigate(`/reel/video/${reelToOpen.id}`);

                            handleReelClick?.();
                            togglePopup()
                        }}
                        className={`${
                            homepage === "/reel/video" && !messageOpen
                                ? "text-blue-600"
                                : "text-gray-600 hover:text-gray-800"
                        }
                        sm:text-[13px] text-[8px]
                        rounded lg:p-2 px-1 py-2
                        flex flex-col items-center gap-1 relative`}
                    >
                        <PlaySquare />

                        {reelCount > 0 && (
                            <span
                                className="absolute top-4 right-2 bg-red-500 text-white
                                text-[10px] px-1.5 rounded-full"
                            >
                                {reelCount > 15 ? "15+" : reelCount}
                            </span>
                        )}

                        Reel Video
                    </button>

                         
                         
          
                             {/* Notification */}
                          <Link to={'/notifications'} 
                          onClick={() => {handleNotification(); togglePopup()}}
                          className={`${
                            homepage === "/notifications" && !messageOpen
                              ? "text-blue-600"
                              : "text-gray-600 hover:text-gray-800"
                          }
                          sm:text-[13px] text-[8px]
                          rounded lg:p-2 px-1 py-2
                          flex flex-col items-center gap-1 relative`}> 
                            
                            <Bell />
                             {unreadNotification > 0 && (
                            <span className="absolute top-4 right-6 bg-red-500 text-white
                            text-[10px] px-1.5 rounded-full">
                              {unreadNotification}
                            </span>
                          )}
                            Notification
                          </Link>
          

                            <Link onClick={() => {togglePopup()}} to={'/online-sale'} className={`${homepage === '/online-sale' & !messageOpen ? 'text-blue-600 hover:text-b-500' : 'text-gray-600 hover:text-gray-800'} sm:text-[13px] text-[8px]  rounded lg:p-2 px-1 py-2 
                            transition-all  duration-500 whitespace-nowrap ease-in-out cursor-pointer about flex-col flex items-center gap-1`}> 
                            
                            <BookTemplateIcon />
                             Market 
                          </Link>
                         
                      </div>
                    </div>
                      
          <div className=''>
                    <div className='flex gap-3 flex-row items-center font-bold'>
                        <div className=' sm:block hidden'>
                         <button
                            onClick={() => {handleMessageOpenHeader(); handleMessageClick(); togglePopup()}}
                            className={`${
                              messageOpen
                                ? "text-blue-600"
                                : "text-gray-600 hover:text-gray-800"
                            } sm:text-[13px] text-[8px]
                            rounded lg:p-2 px-1 py-2
                            flex flex-col items-center gap-1 relative`}
                          >
                            <MessageCircleIcon />
          
                            {/* ✅ Notification badge */}
                            {unreadCount > 0 && (
                              <span className="absolute top-5 right-1 bg-red-500 text-white 
                              text-[10px] px-1.5 rounded-full">
                                {unreadCount}
                              </span>
                            )}
          
                            Message
                          </button>
                     </div>
                            
                            <div className='hidden lg:block'>
                             {jobProfile?.type &&
              jobProfile && (
                  <Link
                    onClick={() => {togglePopup(); markApplicationsAsRead()}}
                    to={
                        jobProfile?.type === "creator"
                            ? "/applicate/job-create"
                            : "/applicate/job-finder"
                    } 
                    className={`${
                        homepage ===
                            (jobProfile?.type === "creator"
                                ? "/applicate/job-create"
                                : "/applicate/job-finder") &&
                        !messageOpen
                            ? "text-blue-600 hover:text-blue-500"
                            : "text-gray-600 hover:text-gray-800"
                    }
                    sm:text-[13px]
                    text-[8px]
                    rounded
                    lg:p-2
                    px-1
                    py-2
                    transition-all
                    duration-500
                    whitespace-nowrap
                    ease-in-out
                    cursor-pointer
                    about
                    flex
                    flex-col
                    items-center
                    gap-1
                    relative`}
                >
                    
                    {/* ICON + COUNT */}

                    <div className="relative">

                        {jobProfile?.type === "creator" ? (
                            <ClipboardList size={22} />
                        ) : (
                            <Workflow size={22} />
                        )}

                        {jobProfile?.type === "creator" &&
                            applicationCount > 0 && (

                            <span
                                className="
                                    absolute
                                    -top-2
                                    -right-3
                                    min-w-[18px]
                                    h-[18px]
                                    px-1
                                    flex
                                    items-center
                                    justify-center
                                    rounded-full
                                    bg-red-500
                                    text-white
                                    text-[10px]
                                    font-bold
                                    border-2
                                    border-white
                                "
                            >
                                {applicationCount > 99
                                    ? "99+"
                                    : applicationCount}
                            </span>

                        )}

                    </div>

                    Application

                </Link>
                  )}
          
                  {!jobProfile?.type &&
               (
                  <button
                      onClick={() => setShowProfileRequiredModal(true)}
                      className={`${
                          homepage === showProfileRequiredModal &&
                          !messageOpen
                              ? "text-blue-600 hover:text-blue-500"
                              : "text-gray-600 hover:text-gray-800"
                      } sm:text-[13px] text-[8px] rounded lg:p-2 px-1 py-2 
                      transition-all duration-500 whitespace-nowrap ease-in-out cursor-pointer about flex flex-col items-center gap-1`}
                  >
                      {jobProfile?.type === "creator" ? (
                          <ClipboardList size={22} />
                      ) : (
                          <Workflow size={22} />
                      )}
          
                      Application
                  </button>
                  )}
          
                  
                  </div>

                  <div className='hidden lg:block'>
          
                  <button
                        onClick={() => setShowApp(true)}
                        className={`${
                            homepage === showApp && !messageOpen
                                ? "text-blue-600 hover:text-blue-500"
                                : "text-gray-600 hover:text-gray-800"
                        } sm:text-[13px] text-[8px] rounded lg:p-2 px-1 py-2
                        transition-all duration-500 whitespace-nowrap ease-in-out cursor-pointer
                        about flex flex-col items-center gap-1`}
                    >
                        <Smartphone
                            size={20}
                            className="sm:w-5 sm:h-5 w-4 h-4"
                        />

                        <span>App</span>
                    </button>
                  </div>
                        <div className="lg:block hidden">
                            {check}
                        </div>
          
                          
                            <button
                                onClick={handlemenu}
                                className="lg:hidden flex items-center justify-center text-black 
                                p-0.5 rounded-full"
                              >
                            <div
                            className="
                              bg-gray-800
                              md:w-12 md:h-12 w-9 h-9
                              rounded-full 
                              flex items-center justify-center
                              text-white
                              md:text-2xl text-xl
                              font-bold
                              uppercase
                              hover:bg-gray-900
                            "
                          >
                            {user?.first_name?.[0]}
                            {user?.last_name?.[0]}
                          </div>
                          </button>
                    </div>                
                    </div>                
                    </nav>
          
                      {/* Mobile Menu */}
                      {menu &&
    createPortal(
        <div
            className="
                fixed
                inset-0
                z-[999999]
                w-full
                h-screen
                bg-[var(--bg-color)]
            "
        >
                          <section
                              className="
                                  z-[9999]
                                  text-[var(--text-color)]
                                  flex
                                  flex-col
                                  w-full
                                  h-screen
                                  min-h-0
                                  p-4
                                  bg-[var(--bg-color)]
                                  text-start
                                  overflow-hidden
                              "
                          >
                                     <div className="flex px-2 py-3 flex-row justify-between items-center mb-2 shrink-0">
                                  <button
                                      className="text-[var(--text-color)] text-2xl inline-flex items-center gap-2 font-bold"
                                      onClick={handlemenu}
                                  >
                                      <svg
                                          xmlns="http://www.w3.org/2000/svg"
                                          fill="none"
                                          viewBox="0 0 24 24"
                                          strokeWidth="1.5"
                                          stroke="currentColor"
                                          className="size-6"
                                      >
                                          <path
                                              strokeLinecap="round"
                                              strokeLinejoin="round"
                                              d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18"
                                          />
                                      </svg>
                      
                                      Menu
                                  </button>
                                  { menu &&
                                        <SearchUser />
                                        } 
                                    </div>
                                    
                                    {checkMobile}
                      
                                      <div
                                  className="
                                      flex-1
                                      min-h-0
                                      grid
                                      grid-cols-2
                                      gap-3
                                      p-3
                                      mt-2
                                      text-sm
                                      md:text-xl
                                      overflow-y-auto
                                      scroll-smooth
                                      scrollbar
                                      scrollbar-thin
                                      scrollbar-thumb-blue-300
                                      scrollbar-track-white
                                  "
                              >
 
          
              <div
                  onClick={() => {
          
                      if (!jobProfile) {
                          setShow(true);
                      } else if (jobProfile.type === "creator") {
                        setShowJobCreate(true);
                        setMenu(false)
                        return
                      } else {
                          navigate("/job-finder");
                      }
          
                  }}
                  className="
                      shadow-md
                      border
                      rounded-lg
                      p-3
                      cursor-pointer
                      hover:shadow-lg
                      transition-all
                      flex
                      flex-col
                      items-center
                      text-center
                  "
              >
          
                  <div
                      className="
                          w-10
                          h-10
                          rounded-full
                          flex
                          items-center
                          justify-center
                      "
                  >
                      {!jobProfile ? (
                          <Briefcase size={22} />
                      ) : jobProfile.type === "creator" ? (
                          <PlusCircle size={22} />
                      ) : (
                          <Search size={22} />
                      )}
                  </div>
          
                  <p className="mt-2 text-sm font-semibold">
                      {!jobProfile
                          ? "Post / Find Halal Job"
                          : jobProfile.type === "creator"
                          ? "Post Job"
                          : "Find Job"}
                  </p>
          
              </div>
          
          
              {jobProfile && (
          
                  <Link
    to={
        jobProfile?.type === "creator"
            ? "/applicate/job-create"
            : "/applicate/job-finder"
    }
    onClick={markApplicationsAsRead}
    className="
        shadow-md
        border
        rounded-lg
        p-3
        hover:shadow-lg
        transition-all
        flex
        flex-col
        items-center
        text-center
        relative
    "
>

    <div
        className="
            w-10
            h-10
            rounded-full
            flex
            items-center
            justify-center
            relative
        "
    >

        {jobProfile?.type === "creator"
            ? <ClipboardList size={22} />
            : <Workflow size={22} />
        }


        {jobProfile?.type === "creator" &&
            applicationCount > 0 && (

            <span
                className="
                    absolute
                    -top-2
                    -right-3
                    min-w-[19px]
                    h-[19px]
                    px-1
                    flex
                    items-center
                    justify-center
                    rounded-full
                    bg-red-500
                    text-white
                    text-[10px]
                    font-bold
                    border-2
                    border-white
                "
            >
                {applicationCount > 99
                    ? "99+"
                    : applicationCount}
            </span>

        )}

    </div>


    <p className="mt-2 text-sm font-semibold">
        Application
    </p>

</Link>
          
              )}
          
              {/* ================= Other Cards ================= */}
          
              {filteredLinks.map((list) => {

    // ================= APP =================
    if (list.appSite) {
        return (
            <div
                key={list.id}
                onClick={() => setShowApp(true)}
                className="
                    shadow-md
                    border
                    rounded-lg
                    p-3
                    hover:shadow-lg
                    transition-all
                    cursor-pointer
                    flex
                    flex-col
                    items-center
                    text-center
                "
            >
                <div
                    className="
                        w-10
                        h-10
                        rounded-full
                        flex
                        items-center
                        justify-center
                    "
                >
                    {list.icon}
                </div>

                <p className="mt-2 text-sm font-semibold">
                    {list.name}
                </p>
            </div>
        );
    }

    // ================= APPLICATION DOWNLOAD login Dashboard=================
    if (list.id === 7) {
        return (
            <div
                key={list.id}
                onClick={() =>
                    setShowAppDownload(!showAppDownload)
                }
                className="
                    shadow-md
                    border
                    rounded-lg
                    p-3
                    hover:shadow-lg
                    transition-all
                    cursor-pointer
                    flex
                    flex-col
                    items-center
                    text-center
                "
            >
                <div
                    className="
                        w-10
                        h-10
                        rounded-full
                        flex
                        items-center
                        justify-center
                    "
                >
                    {list.icon}
                </div>

                <p className="mt-2 text-sm font-semibold">
                    {list.name}
                </p>

                <ChevronDown
                    size={18}
                    className={`mt-2 transition-transform ${
                        showAppDownload ? "rotate-180" : ""
                    }`}
                />
            </div>
        );
    }

    // ================= OTHER ITEMS =================
    return (
        <div
            key={list.id}
            className="
                shadow-md
                border
                rounded-lg
                p-3
                hover:shadow-lg
                transition-all
            "
        >
            <button
                onClick={() => {

                    if (list.toggle) {
                        setShowAdvertisement(true);
                        setMenu(false);
                        return;
                    }

                    if (list.id === 5) {
                        handleVideoClick();
                        navigate(list.link);
                        return;
                    }

                    navigate(list.link);
                }}
                className="
                    w-full
                    flex
                    flex-col
                    items-center
                    text-center
                "
            >
                <div
                    className="
                        relative w-10 h-10 flex items-center
                        justify-center rounded-full
                        text-[var(--text-color)]
                        hover:text-white
                        text-lg font-semibold
                    "
                >
                    {list.icon}

                    {list.id === 5 && videoCount > 0 && (
                        <span
                            className="
                                absolute -top-2 -right-2
                                min-w-[18px] h-[18px]
                                flex items-center justify-center
                                bg-red-500 text-white
                                text-[10px] font-bold
                                px-1 rounded-full
                            "
                        >
                            {videoCount > 15 ? "15+" : videoCount}
                        </span>
                    )}
                </div>

                <p className="mt-2 text-sm font-semibold">
                    {list.name}
                </p>
            </button>
        </div>
    );
})}
          </div>
          
                      {showAppDownload && (
          
          <div
              className="
                  border
                  rounded-xl
                  shadow-lg
                  p-4
                  bg-[var(--bg-color)]
                  border-green-400
                  scrollb scroll-p-0 scroll-smooth scrollbar scrollbar-thumb-blue-300 
                       scrollbar-thin scrollbar-track-white ease-in-out overflow-y-auto
              "
          >
          
              <div className="flex items-center justify-between mb-4">
          
                  <h2 className="font-bold text-lg">
                       Applications
                  </h2>
          
                  <button
                      onClick={() =>
                          setShowAppDownload(false)
                      }
                  >
                      <X size={18} />
                  </button>
          
              </div>
          
              <div
                  className="
                      grid
                      grid-cols-2
                      md:grid-cols-2
                      gap-3
                  "
              >
          
                  {(seeMoreApps
                      ? islamicApps
                      : islamicApps.slice(0, 6)
                  ).map((app) => (
          
                      <button
                          key={app.id}
                          className="
                              border
                              rounded-lg
                              p-4
                              hover:bg-gray-700
                              flex
                              flex-col
                              items-center
                              justify-center
                          "
                      >
          
                          <div className="text-3xl">
                              {app.icon}
                          </div>
          
                          <span className="mt-2 text-sm font-semibold">
                              {app.name}
                          </span>
          
                      </button>
          
                  ))}
          
              </div>
          
              <div className="flex justify-center mt-5">
          
                  <button
                      onClick={() =>
                          setSeeMoreApps(!seeMoreApps)
                      }
                      className="
                          px-5
                          py-2
                          rounded-full
                          bg-blue-600
                          text-white
                      "
                  >
                      {seeMoreApps
                          ? "See Less"
                          : "See More"}
                  </button>
          
              </div>
          
          </div>
          
          )}          
          
                  </section>
                  </div>,
                        document.body
                  )}
                  </header>
          
                  <ChatPage
                                  fetchChats={fetchChats}
                                  loadingChats={loadingChats}
                                  handleReelCreated={handleReelCreated}
                                  chats={chats}
                                  setChats={setChats}
                                  activeChat={activeChat}
                                  setActiveChat={setActiveChat}
                                  messagesMap={messagesMap}
                                  setMessagesMap={setMessagesMap}
                                  setUiMode={setUiMode}
                                  uiMode={uiMode}
                                  togglePopup={togglePopup}
                                  showSettings={showSettings}
                                  setShowSettings={setShowSettings}
                                  setMessages={setMessages}
                                  setCallMode={setCallMode}
                                  callMode={callMode}
                                  setIncomingCall={setIncomingCall}
                                  incomingCall={incomingCall}
                                  setMeetingData={setMeetingData}
                                  meetingData={meetingData}
                                  openUserReels={openUserReels}
                                  reelUsers={reelUsers}
                                
                                />

                                  {
                                              showAdvertisement && (
                                                  <div>
                                                  <CreateAdvertisementModal
                                                  onClose={() => setShowAdvertisement(false)}
                                                  isOpen={showAdvertisement}
                                                  />      
                                                  </div>
                                              )
                                            }
                    
            
        {selectedReel && (
            <ReelViewerModal
                chats={chats}
                user={selectedUser.user}
                reel={selectedReel}
                reelIndex={
                    selectedReelIndex
                }
                totalReels={
                    selectedUser.reels
                        .length
                }
                onClose={closeViewer}
                onNext={nextReel}
                onPrevious={
                    previousReel
                }
                showOptions={
                    showOptions
                }
                setShowOptions={
                    setShowOptions
                }
                message={message}
                setMessage={setMessage}
                
                sending={sending}
                setSending={setSending}
                reaction={reaction}
                setReelUsers={setReelUsers}
                setMyReels={setMyReels}
                setReaction={
                    setReaction
                }

                currentUserIndex={selectedUserIndex}
                reelUsers={reelUsers}
                currentUser={user}

                selectedReel={selectedReel}
                mediaIndex={mediaIndex}
                setMediaIndex={setMediaIndex}
                progress={progress}
                setProgress={setProgress}
                nextReel={nextReel}

                markReelViewed={markReelViewed}
                open={open}
                setOpen={setOpen}
                showImagePicker={showImagePicker}
                setShowImagePicker={setShowImagePicker}
                messageOpenShare={messageOpenShare}
                setMessageOpenShare={setMessageOpenShare}
                openReport={openReport}
                setOpenReport={setOpenReport}
                shares={shares}
                setShares={setShares}
                
            />
        )}
                 <CreateJobModal
                            open={showJobCreate}
                            onClose={() => setShowJobCreate(false)}
                        />
          
          {showApp && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
                    <div className="bg-[var(--bg-color)] text-[var(--text-color)] w-full max-w-md rounded-2xl shadow-2xl p-6 relative">

                        {/* Close button */}
                        <button
                            onClick={() => setShowApp(false)}
                            className="absolute top-4 right-4 w-9 h-9 rounded-full
                            flex items-center justify-center
                            bg-gray-100 dark:bg-gray-800
                            hover:bg-gray-200 dark:hover:bg-gray-700
                            transition"
                        >
                            <X size={20} />
                        </button>

                        {/* App Icon */}
                        <div className="flex justify-center mt-2">
                            <div className="w-20 h-20 rounded-2xl bg-blue-100 dark:bg-blue-900/30
                                flex items-center justify-center">
                                <Smartphone
                                    size={42}
                                    className="text-blue-600"
                                />
                            </div>
                        </div>

                        {/* Title */}
                        <h2 className="text-xl font-bold text-center mt-5 italic"
                            style={{
                                fontFamily: "'Brush Script MT', cursive",
                            }}>
                            An-Nuvia App
                        </h2>

                        {/* Message */}
                        <p className="text-center mt-3 leading-6">
                            Our mobile application is currently under development.
                            It is not available for download yet, but we are working
                            hard to make it available soon.
                        </p>

                        <p className="text-sm text-center mt-3">
                            We will let you know when the application is ready.
                        </p>

                        {/* Get button */}
                        <button
                            disabled
                            className="w-full mt-6 py-3 rounded-xl
                                bg-gray-300 dark:bg-gray-700
                                text-gray-500 dark:text-gray-400
                                cursor-not-allowed
                                flex items-center justify-center gap-2
                                font-semibold"
                        >
                            <Download size={19} />
                            Get App
                        </button>

                    

                    </div>
                </div>
            )}
                  {showProfileRequiredModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                  <div className="bg-white rounded-2xl shadow-xl w-[90%] max-w-md p-6">
          
                      <div className="flex justify-center">
                          <AlertCircle
                              size={55}
                              className="text-red-500"
                          />
                      </div>
          
                      <h2 className="text-xl font-bold text-center mt-4">
                          Profile Required
                      </h2>
          
                      <p className="text-gray-600 text-center mt-3">
                          You have not created a Job Profile yet.
                          Please create your profile before accessing job applications.
                      </p>
          
                      <div className="flex justify-center gap-3 mt-6">
          
                          <button
                              onClick={() =>
                                  setShowProfileRequiredModal(false)
                              }
                              className="px-5 py-2 rounded-lg border"
                          >
                              Cancel
                          </button>
          
                          <button
                              onClick={() => {
                                  setShowProfileRequiredModal(false);
                                  setShow(true); // Opens your Create Job Profile modal
                              }}
                              className="px-5 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                          >
                              Create Profile
                          </button>
          
                      </div>
          
                  </div>
              </div>
          )}
                  </>
              )
          
          }
          
          export default Navbar