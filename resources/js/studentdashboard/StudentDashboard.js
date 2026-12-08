import StudentRequest from "./StudentRequest";
import { Link } from "react-router-dom";
import StudentProfilePage from "./StudentProfile";
import { useEffect, useState, useRef } from "react";
import api from "../Api/axios";
import AssignmentLibrary from "../assignment/AssignmentLibrary";
import AssignmentResults from "../assignment/AssignmentResults";
import ExamResults from "../exam/ExamResults";
import ExamLibrary from "../exam/ExamLibrary";
import Setting from "./Setting";
import CreatePost from "../pages/post/CreatePost";
import PostLibrary from "../pages/post/PostLibrary";
import Order from "../pages/sales/order/Order";
import SaveOrder from "../pages/sales/order/SaveOrder";
import { useAuth } from "../layout/AuthProvider";
import { LayoutDashboard, Home, Library, PlusSquare, Settings,  Users, FileText, ClipboardList, CheckCircle,
  BarChart3, ShoppingCart, Bookmark, Projector,
  Workflow,
  History,
  Proportions,
  Video, FilePlus, Clipboard, MessageSquare,
MessageCircle,
UserCheck2Icon} from "lucide-react";
import ChatPage from "../chat/chatbox/Chatpage";
import CreateProposal from "../pages/mentor/CreateProposal";
import ProposalTeacherRequests from "../pages/mentor/ProposalTeacherRequests";
import StudentProposalHistory from "../pages/mentor/StudentProposalHistory"; 
import AcceptedTeacher from "../pages/mentor/AcceptedTeacher";
import MyAdvertisements from "../advertisement/MyAdvertisements";
import ReelViewerModal from "../pages/reel/ReelViewerModal";
import GoLiveModal from "../live/GoLiveModal";
import LiveBroadcaster from "../live/LiveBroadcaster";
import CreateProduct from "../pages/sales/CreateProduct";
import MyProducts from "../pages/sales/MyProduct";
import MyProductReviews from "../pages/sales/MyProductReviews";
import MyQuestionPage from "../components/MyQuestionPage";
import AuthorDashboard from "../pages/Author/AuthorDashboard";

export default function StudentDashboard ({ chats, image, setImage, postComments, setPostComments, myLoading, setLoading, showUsersPopup, setShowUsersPopup,
        newComment, setNewComment, showEmoji, setShowEmoji, emojiList, setEmojiList, handlePostCreated,
        togglePopup, savedCount, setSavedCount, setActiveChat, setMessages,
        setChats, activeChat, messagesMap, setMessagesMap, setUiMode, uiMode, showSettings, setShowSettings,
        incomingCall, setIncomingCall, callMode, setCallMode, meetingData, setMeetingData, commentsByPost, setCommentsByPost,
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
        video, setVideo, fetchUnreadCount, loadingChats, fetchChats,
        fetchMyRequests, myRequests, loading, proposalRequests, proposalLoading, proposalPendingCounts
      }){

 const [sidebarOpen, setSidebarOpen] = useState(false); // MOBILE SIDEBAR STATE
      
   const [visible, setVisible] = useState(1)
        
   const [pendingRequests, setPendingRequests] = useState(0);
    const [isMenuOpen, setIsMenuOpen] = useState(false);


    const [showHeader, setShowHeader] = useState(true);

    const [isScrolling, setIsScrolling] = useState(false);

    const [showLiveModal, setShowLiveModal] = useState(false);
    const [liveData, setLiveData] = useState(null);
    const [livePost, setLivePost] = useState(null);
    const [isLive, setIsLive] = useState(false);
 
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    
    const {authUser} = useAuth()

    console.log('user update ', authUser)
const scrollTimerRef = useRef(null);

const handleMessagesScroll = () => {
  setIsScrolling(true);

  clearTimeout(scrollTimerRef.current);

  scrollTimerRef.current = setTimeout(() => {
    setIsScrolling(false);
  }, 700);
};

useEffect(() => {
  return () => {
    clearTimeout(scrollTimerRef.current);
  };
}, []);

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

// Fetch notification count
useEffect(() => {
  fetchNotifications();
}, []);

const fetchNotifications = async () => {
  try {
    const res = await api.get("/api/notifications/requests");
    setPendingRequests(res.data.pending_requests);
  } catch (error) {
    console.error(error);
  }
};

const clearNotificationCount = async () => {
    try {
        await api.post("/api/notifications/requests/seen");

        setPendingRequests(0);
    } catch (error) {
        console.error("Failed to clear notification count:", error);
    }
};

// Clear notification count immediately when menu opens
useEffect(() => {
  if (isMenuOpen) {
    setPendingRequests(0);
  }
}, [isMenuOpen]);

   
const handleToggleMenu = () => {
  setIsMenuOpen(prev => !prev);
};

const [proposalCounts, setProposalCounts] = useState(0)
    const [isProposal, setIsProposal] = useState(false);


  useEffect(() => {
    fetchNotification();
}, []);

const fetchNotification = async () => {
    const res = await api.get("/api/notifications/proposals");

    setProposalCounts(res.data.pending_requests);
};

  useEffect(() => {
    if (isProposal) {
      setProposalCounts(0);
    }
  }, [isProposal]);



  const handleToggleProposal = () => {
    setIsProposal(prev => !prev);
  };
   const { user } = useAuth();
  
    
    
    
      useEffect(() => {
        api.get("/api/notifications/requests").then(res => {
          setPendingRequests(res.data.pending_requests);
        });
      }, []);


          const handleVisible = (id) => {
            setVisible(id)
          }
      
          const handleOpenModel = () =>{
            setSidebarOpen(!sidebarOpen)
            console.log('click button')
          }
          
      
         const fetchSavedCount = async () => {
                  try {
                    const res = await api.get(`/api/saved-products/count/${user?.id}`);
                    setSavedCount(res.data.count);
                  } catch (err) {
                    console.log(err);
                  }
                };
        
               useEffect(() => {
              if (!user?.id) return;
        
              fetchSavedCount();
            }, [user?.id]);

            const clearSavedCount = async () => {
              if (!user?.id) return;

              try {
                  await api.post(`/api/saved-products/count/${user.id}/clear`);

                  // Immediately remove the badge
                  setSavedCount(0);

              } catch (err) {
                  console.log("Error clearing saved count:", err);
              }
          };
        

          const hasUpgradedProfile =
          authUser?.upgrade?.status === "approved";

const upgradeRequiredItems = [16, 17, 18, 19];
      
        const menu = [
            {
              id: 6,
              label: "Create Proposal",
              icon: Workflow,
            },
            {
              id: 7,
              label: "Proposal History",
              icon: History,
            },
            {
              id: 8,
              label: "Proposal Request",
              icon: Proportions,
              proposalBadge: true,
            },
            {
              id: 9,
              label: "Teacher Request",
              icon: Users,
              showBadge: true,
            },
            {
              id: 10,
              label: "Review Teacher",
              icon: Users,
            },
            {
              id: 11,
              label: "Continue Assignment",
              icon: ClipboardList,
            },
            {
              id: 12,
              label: "Continue Examination",
              icon: FileText,
            },
            {
              id: 13,
              label: "Assignment Result",
              icon: CheckCircle,
            },
            {
              id: 14,
              label: "Examination Result",
              icon: BarChart3,
            },
            { id: 15, label: "Advertisement Status", icon: Projector},

            { id: 16, label: "Create Product", icon: FilePlus },
            { id: 17, label: "Product List", icon: Clipboard },
            {
                  id: 18,
                  label: " Promote Product Visibility",
                  icon: BarChart3,
                  path: "/dashboard/product-visibility",
              },
              {
                id: 19,
                label: "Product Reviews",
                icon: MessageSquare,
              },
            {
              id: 20,
              label: "Product Order",
              icon: ShoppingCart,
              ordershow: true,
            },
            {
              id: 21,
              label: "Saved Order",
              icon: Bookmark,
              showcount: true,
            },

            
          ];
      
      const handleMenuClick = async (item) => {
        if (item.label === "Saved Order") {
          try {
            await api.post(`/api/saved-products/count/${user.id}/clear`);
            setSavedCount(0); // update UI after backend success
          } catch (err) {
            console.error(err);
          }
        }
        };

  return (
<>

      <ChatPage
                      fetchChats={fetchChats}
                      loadingChats={loadingChats}
                      fetchUnreadCount={fetchUnreadCount}
                      chats={chats}
                      handleReelCreated={handleReelCreated}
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

    <div className="flex min-h-screen bg-[var(--bg-color)] text-[var(--text-color)] ">
      <aside
       onScroll={handleMessagesScroll}
      className={`fixed top-0 left-0 lg:block hidden h-full lg:w-64 md:w-80 md:py-10 lg:py-0 w-72 bg-[var(--bg-color)] shadow-lg py-3 md:px-8 lg:px-2 px-4 z-40
        transform transition-transform duration-300
        ${
      isScrolling
        ? "scrollbar-thumb-green-500"
        : "scrollbar-thumb-transparent"
    }
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        lg:translate-x-0
        overflow-y-auto overflow-x-hidden
        scrollbar-thumb-gray-200 scrollbar-track-transparent scrollbar-thin`}
    >
               {/* CLOSE BUTTON (Mobile Only) */}
       
       
               <div className="text-lg whitespace-nowrap font-bold flex items-center gap-2 mb-8 sm:mt-6 mt-12">
                 <span className="text-purple-900">Islam Path</span>
                 <span>Of Knowledge</span>
               </div>
       
               <h3 className="text-xs text-purple-900 font-bold mb-2">GENERAL</h3>
               <ul className="space-y-2">

              {/* DASHBOARD */}
              <li
                onClick={() => handleVisible(1)}
                className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                  visible === 1
                    ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                }`}
              >
                <LayoutDashboard size={18} />
                Dashboard
              </li>

              {/* HOME */}
              <Link to="/">
                <li className="flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer hover:bg-gray-500 hover:text-gray-100">
                  <Home size={18} />
                  Home Page
                </li>
              </Link>

              {/* LIBRARY */}
              <li
                onClick={() => handleVisible(2)}
                className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                  visible === 2
                    ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                }`}
              >
                <Library size={18} />
                Library
              </li>

              {/* CREATE POST */}
              <li
                onClick={() => handleVisible(3)}
                className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                  visible === 3
                    ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                }`}
              >
                <PlusSquare size={18} />
                Create Post
              </li>

              {/* SETTINGS */}
              <li
                onClick={() => handleVisible(4)}
                className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                  visible === 4
                    ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                }`}
              >
                <Settings size={18} />
                Setting
              </li>


               <li
                onClick={() => {handleVisible(5);  handleOpenModel(); }}
                className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                  visible === 5
                    ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                }`}
              >
                <Video size={18} />
                Live Video
              </li>

                {authUser?.upgrade?.status === "approved" && authUser.upgrade.profile_type === "question_page" && (
                  <li
                onClick={() => {handleVisible(51);  handleOpenModel(); }}
                className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                  visible === 51
                    ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                }`}
              >
                      <MessageCircle size={18} />
                      Manage Questions
                  </li>
              )}

              {authUser?.upgrade?.status === "approved" &&  authUser.upgrade.profile_type === "author" && (
                  <li
                onClick={() => {handleVisible(52);  handleOpenModel(); }}
                className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                  visible === 52
                    ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                }`}
              >
                      <UserCheck2Icon size={18} />
                      Author Profile
                  </li>
              )}
            </ul>
             {/* Actual Menu */}
             <div className= "">
               <h3 className="text-xs text-purple-900 font-bold mt-6 mb-2">SET SECTION</h3>
                    
                  <ul className="space-y-2 mb-10">
                {menu.map((item) => (
                  <li
                    key={item.id}
                    onClick={async () => {
                        if (
                            upgradeRequiredItems.includes(item.id) &&
                            !hasUpgradedProfile
                        ) {
                            setShowUpgradeModal(true);
                            return;
                        }

                        setVisible(item.id);
                        handleMenuClick(item);

                        if (item.id === 8) {
                            await clearNotificationCount();
                            handleToggleMenu();
                        }

                        if (item.id === 7) {
                            handleToggleProposal();
                        }
                    }}
                    className={`flex items-center gap-2 p-2 relative rounded-lg text-sm font-semibold cursor-pointer transition-all duration-200
                        ${
                            visible === item.id
                                ? "bg-gray-500 text-white"
                                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                        }
                        ${
                            upgradeRequiredItems.includes(item.id) &&
                            !hasUpgradedProfile
                                ? "opacity-50"
                                : ""
                        }
                    `}
                >
                    {/* ICON */}
                    {item.icon && <item.icon size={18} />}

                    {/* LABEL */}
                    <span className="flex-1">
                        {item.label}
                    </span>

                    {/* UPGRADE LABEL */}
                    {upgradeRequiredItems.includes(item.id) &&
                        !hasUpgradedProfile && (
                            <span className="text-[10px] font-bold text-green-600 bg-green-100 px-2 py-0.5 rounded-full">
                                Upgrade
                            </span>
                        )}

                    {/* BADGE */}
                    {item.showBadge && pendingRequests > 0 && (
                        <span className="absolute top-2 right-1 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                            {pendingRequests}
                        </span>
                    )}

                    {item.proposalBadge && proposalCounts > 0 && (
                        <span className="absolute top-2 right-1 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                            {proposalCounts}
                        </span>
                    )}

                    {/* PRODUCT VISIBILITY */}
                    {item.id === 18 &&(
                        <Link
                            className="text-[var(--text-color)]"
                            to="/dashboard/product-visibility"
                            onClick={(e) => e.stopPropagation()}
                        >
                           
                        </Link>
                    )}

                    {/* SAVED ORDER COUNT */}
                    {item.showcount && savedCount > 0 && (
                        <span
                            onClick={async (e) => {
                                e.stopPropagation();
                                await clearSavedCount();
                                handleMenuClick(item);
                            }}
                            className="absolute top-2 right-1 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full cursor-pointer"
                        >
                            {savedCount}
                        </span>
                    )}
                </li>
                ))}
              </ul>

             </div>
       
             </aside>

              {/* Mobile View */}
                 
      <button
          className={`
              lg:hidden
              fixed
              top-3
              right-4
              z-50
              bg-[var(--bg-color)]
              text-[var(--text-color)]
              p-2
              rounded-lg
              shadow
              transition-all
              duration-300
              ease-in-out
              ${
                  sidebarOpen || uiMode !== "closed" || !showHeader
                      ? "hidden"
                      : "block"
              }
          `}
          onClick={handleOpenModel}
      >
          ☰
      </button>

      {/* ---------------------- SIDEBAR ---------------------- */}
      {/* Desktop: always visible. Mobile: slide-in */}
                  <aside
                   onScroll={handleMessagesScroll}
                className={`fixed top-0 lg:hidden left-0 h-full lg:w-64 md:w-80 md:py-10 lg:py-0 w-72 bg-[var(--bg-color)] text-[var(--text-color)] shadow-lg py-3 md:px-8 lg:px-2 px-4 z-40
                  transform transition-transform duration-300
                  ${
                    isScrolling
                      ? "scrollbar-thumb-green-500"
                      : "scrollbar-thumb-transparent"
                  }
                  ${sidebarOpen ? " block" : "hidden"}
                  lg:translate-x-0
                  overflow-y-auto overflow-x-hidden
                  scrollbar-thumb-gray-200 scrollbar-track-transparent scrollbar-thin`}
              >
                      {/* CLOSE BUTTON (Mobile Only) */}
                      <button
                        className="lg:hidden absolute top-7 right-2 text-xl"
                        onClick={handleOpenModel}
                      >
                        ✕
                      </button>

                      <div className="text-lg whitespace-nowrap font-bold flex items-center gap-2 mb-8 sm:mt-6 mt-4">
                        <span className="text-purple-400">Al</span>
                        <span>•</span>
                        <span>Islam</span>
                      </div>

                      <h3 className="text-xs text-purple-900 font-bold mb-2">GENERAL</h3>
                      <ul className="space-y-2">

                    {/* DASHBOARD */}
                    <li
                      onClick={() => {handleVisible(1); handleOpenModel()}}
                      className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                        visible === 1
                          ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                      }`}
                    >
                      <LayoutDashboard size={18} />
                      Dashboard
                    </li>

                    {/* HOME */}
                    <Link to="/">
                      <li className="flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer hover:bg-gray-500 hover:text-gray-100">
                        <Home size={18} />
                        Home Page
                      </li>
                    </Link>

                    {/* LIBRARY */}
                    <li
                      onClick={() => {handleVisible(2); handleOpenModel()}}
                      className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                        visible === 2
                          ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                      }`}
                    >
                      <Library size={18} />
                      Library
                    </li>

                    {/* CREATE POST */}
                    <li
                      onClick={() => {handleVisible(3); handleOpenModel()}}
                      className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                        visible === 3
                          ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                      }`}
                    >
                      <PlusSquare size={18} />
                      Create Post
                    </li>

                    {/* SETTINGS */}
                    <li
                      onClick={() => {handleVisible(4); handleOpenModel()}}
                      className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                        visible === 4
                          ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                      }`}
                    >
                      <Settings size={18} />
                      Setting
                    </li>

                     <li
                    onClick={() => {handleVisible(5);  handleOpenModel(); }}
                    className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                      visible === 5
                        ? "bg-gray-500 text-white"
                    : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                    }`}
                  >
                    <Video size={18} />
                    Live Video
                  </li>

                  {authUser?.upgrade?.status === "approved" && authUser.upgrade.profile_type === "question_page" && (
                    <li
                  onClick={() => {handleVisible(51);  handleOpenModel(); }}
                  className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                    visible === 51
                      ? "bg-gray-500 text-white"
                  : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                  }`}
                >
                        <MessageCircle size={18} />
                        Manage Questions
                    </li>
                )}
  
                {authUser?.upgrade?.status === "approved" &&  authUser.upgrade.profile_type === "author" && (
                    <li
                  onClick={() => {handleVisible(52);  handleOpenModel(); }}
                  className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                    visible === 52
                      ? "bg-gray-500 text-white"
                  : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                  }`}
                >
                        <UserCheck2Icon size={18} />
                        Author Profile
                    </li>
                )}

                  </ul> {/* Actual Menu */}
                       <div className= "">
                         <h3 className="text-xs text-purple-900 font-bold mt-6 mb-2">SET SECTION</h3>
                 
                           <ul className="space-y-2 mb-10">
                {menu.map((item) => (
                  <li
                    key={item.id}
                    onClick={async () => {
                        if (
                            upgradeRequiredItems.includes(item.id) &&
                            !hasUpgradedProfile
                        ) {
                            setShowUpgradeModal(true);
                            return;
                        }

                        setVisible(item.id);
                        handleMenuClick(item);

                        if (item.id === 8) {
                            await clearNotificationCount();
                            handleToggleMenu();
                        }

                        if (item.id === 7) {
                            handleToggleProposal();
                        }
                    }}
                    className={`flex items-center gap-2 p-2 relative rounded-lg text-sm font-semibold cursor-pointer transition-all duration-200
                        ${
                            visible === item.id
                                ? "bg-gray-500 text-white"
                                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                        }
                        ${
                            upgradeRequiredItems.includes(item.id) &&
                            !hasUpgradedProfile
                                ? "opacity-50"
                                : ""
                        }
                    `}
                >
                    {/* ICON */}
                    {item.icon && <item.icon size={18} />}

                    {/* LABEL */}
                    <span className="flex-1">
                        {item.label}
                    </span>

                    {/* UPGRADE LABEL */}
                    {upgradeRequiredItems.includes(item.id) &&
                        !hasUpgradedProfile && (
                            <span className="text-[10px] font-bold text-green-600 bg-green-100 px-2 py-0.5 rounded-full">
                                Upgrade
                            </span>
                        )}

                    {/* BADGE */}
                    {item.showBadge && pendingRequests > 0 && (
                        <span className="absolute top-2 right-1 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                            {pendingRequests}
                        </span>
                    )}

                    {item.proposalBadge && proposalCounts > 0 && (
                        <span className="absolute top-2 right-1 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                            {proposalCounts}
                        </span>
                    )}

                    {/* PRODUCT VISIBILITY */}
                    {item.id === 18 && (
                        <Link
                            className="text-[var(--text-color)]"
                            to="/dashboard/product-visibility"
                            onClick={(e) => e.stopPropagation()}
                        >
                           
                        </Link>
                    )}

                    {/* SAVED ORDER COUNT */}
                    {item.showcount && savedCount > 0 && (
                        <span
                            onClick={async (e) => {
                                e.stopPropagation();
                                await clearSavedCount();
                                handleMenuClick(item);
                            }}
                            className="absolute top-2 right-1 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full cursor-pointer"
                        >
                            {savedCount}
                        </span>
                    )}
                </li>
                ))}
              </ul>
                       </div>
                 
                       </aside>
                
               
                       {/* ---------------------- MAIN CONTENT ---------------------- */}
                       <section className="flex-1 sm:p-6 p-2 transition-all">
                        
                        <div className={`${visible === 1 ? 'block' : 'hidden'}`}>
                         <StudentProfilePage togglePopup={togglePopup} setActiveChat={setActiveChat}
                         chats={chats} setMessages={setMessages}
                        image={image} setImage={setImage} video={video} setVideo={setVideo}
                        postComments={postComments} setPostComments={setPostComments} loading={loading} 
                        setLoading={setLoading} showUsersPopup={showUsersPopup} setShowUsersPopup={setShowUsersPopup}
                        newComment={newComment} setNewComment={setNewComment} commentsByPost={commentsByPost}
                    setCommentsByPost={setCommentsByPost}
                        showEmoji={showEmoji} setShowEmoji={setShowEmoji}
                        emojiList={emojiList} setEmojiList={setEmojiList}
                        setShowUpgradeModal={setShowUpgradeModal} showUpgradeModal={showUpgradeModal}
                        />
                         </div>
                         <div className={`${visible === 2 ? 'block' : 'hidden'}`}>
                         <PostLibrary />
                         </div>
                          <div className={`${visible === 3 ? 'block' : 'hidden'}`}>
                          <CreatePost handlePostCreated={handlePostCreated} />
                          </div>
                         <div className={`${visible === 4 ? 'block' : 'hidden'}`}>
                         <Setting setShowUpgradeModal={setShowUpgradeModal}
                         showUpgradeModal={showUpgradeModal} />
                         </div>

                        <div className={`${visible === 51 ? 'block' : 'hidden'}`}>
                          <MyQuestionPage />
                          </div>

                          <div className={`${visible === 52 ? 'block' : 'hidden'}`}>
                          <AuthorDashboard />
                          </div>
                    {/*  */}

                         <div className={`${visible === 5 ? 'block' : 'hidden'}`}>
                            <GoLiveModal
                            showLiveModal={showLiveModal}
                            setShowLiveModal={setShowLiveModal}
                            setLiveData={setLiveData}
                            setLivePost={setLivePost}
                            setIsLive={setIsLive}
                            />
                            </div> 

                         <div className={`${visible === 6 ? 'block' : 'hidden'}`}>
                          <CreateProposal togglePopup={togglePopup} setActiveChat={setActiveChat}
                         chats={chats} setMessages={setMessages} />
                         </div>

                         <div className={`${visible === 7 ? 'block' : 'hidden'}`}>
                          <StudentProposalHistory />
                         </div>

                         <div className={`${visible === 8 ? 'block' : 'hidden'}`}>
                          <ProposalTeacherRequests 
                          setChats={setChats} requests={proposalRequests} loading={proposalLoading}
                          togglePopup={togglePopup} proposalCounts={proposalPendingCounts}
                          chats={chats} setActiveChat={setActiveChat} setMessages={setMessages} />
                         </div>
                          <div className={`${visible === 9 ? 'block' : 'hidden'}`}>
                         <StudentRequest togglePopup={togglePopup} setActiveChat={setActiveChat}
                         chats={chats} setMessages={setMessages} fetchMyRequests={fetchMyRequests} loading={myLoading} myRequests={myRequests} />
                         </div>
                         <div className={`${visible === 10 ? 'block' : 'hidden'}`}>
                         <AcceptedTeacher  />
                         </div> 
                         <div className={`${visible === 11 ? 'block' : 'hidden'}`}>
                         <AssignmentLibrary  />
                         </div> 
                          <div className={`${visible === 12 ? 'block' : 'hidden'}`}>
                         <ExamLibrary  />
                         </div> 
                         <div className={`${visible === 13 ? 'block' : 'hidden'}`}>
                         <AssignmentResults  />
                         </div> 
                         <div className={`${visible === 14 ? 'block' : 'hidden'}`}>
                         <ExamResults  />
                         </div> 
                         <div className={`${visible === 15 ? 'block' : 'hidden'}`}>
                          <MyAdvertisements  />
                          </div> 
                           <div className={`${visible === 16 ? 'block' : 'hidden'}`}>
                            <CreateProduct  />
                            </div>
                            <div className={`${visible === 17 ? 'block' : 'hidden'}`}>
                            <MyProducts   />
                            </div>
                            <div className={`${visible === 19 ? 'block' : 'hidden'}`}>
                              <MyProductReviews  />
                              </div> 
                         <div className={`${visible === 20 ? 'block' : 'hidden'}`}>
                         <Order  setChats={setChats} 
                        togglePopup={togglePopup}
                        chats={chats} setActiveChat={setActiveChat} setMessages={setMessages}  />
                         </div> 
                         <div className={`${visible === 21 ? 'block' : 'hidden'}`}>
                         <SaveOrder  />
                         </div> 

                         

                       </section>
       
    </div>

    {isLive && liveData && livePost && ( 
          <LiveBroadcaster
              liveData={liveData} post={livePost} 
              onEnded={() => { setIsLive(false); 
              setLiveData(null); 
              setLivePost(null); }} 
              /> 
              )}
    </>
  )
}