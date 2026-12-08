
import api from "../Api/axios";
import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { Home, LayoutDashboard, Library, Lock, PlusSquare, Users, FilePlus, ClipboardList, Eye,
  FileText, CheckCircle, BarChart3, ShoppingCart, Bookmark, Settings, Proportions, UserCheck,
  Workflow,
  History,
  Star, MessageSquare,
  Projector,
  Video, Clipboard,
MessageCircle,
UserCheck2Icon} from "lucide-react";
import ProfilePage from "./AdminProfile";
import TeacherLiveRequests from "./TeacherRequest";
import CreateAssignment from "../assignment/CreateAssignment";
import TeacherAssignmentPreview from "../assignment/TeacherAssignmentPreview";
import AssignmentResults from "../assignment/AssignmentResults";
import CreateExam from "../exam/CreateExam";
import TeacherExamPreview from "../exam/TeacherExamPreview";
import ExamResults from "../exam/ExamResults";
import Setting from "./Setting";
import CreatePost from "../pages/post/CreatePost";
import PostLibrary from "../pages/post/PostLibrary";
import CreateProduct from "../pages/sales/CreateProduct";
import MyProducts from "../pages/sales/MyProduct";
import Order from "../pages/sales/order/Order";
import SaveOrder from "../pages/sales/order/SaveOrder";
import { useAuth } from "../layout/AuthProvider";
import ChatPage from "../chat/chatbox/Chatpage";
import ProposalList from "../pages/mentor/ProposalList";
import TeacherProposalHistory from "../pages/mentor/TeacherProposalHistory";
import TeacherReviews from "../pages/mentor/TeacherReviews";
import MyProductReviews from "../pages/sales/MyProductReviews";
import MyAdvertisements from "../advertisement/MyAdvertisements";
import ReelViewerModal from "../pages/reel/ReelViewerModal";
import GoLiveModal from "../live/GoLiveModal";
import LiveBroadcaster from "../live/LiveBroadcaster";
import CreateProposal from "../pages/mentor/CreateProposal";
import StudentProposalHistory from "../pages/mentor/StudentProposalHistory";
import ProposalTeacherRequests from "../pages/mentor/ProposalTeacherRequests";
import StudentRequest from "../studentdashboard/StudentRequest";
import AcceptedTeacher from "../pages/mentor/AcceptedTeacher";
import AssignmentLibrary from "../assignment/AssignmentLibrary";
import ExamLibrary from "../exam/ExamLibrary";
import MyQuestionPage from "../components/MyQuestionPage";
import AuthorDashboard from "../pages/Author/AuthorDashboard";

export default function TeacherDashboardLayout({onProfileCompleted, chats, handlePostCreated, user, setUser, teachers, setTeachers,
        image, setImage, postComments, setPostComments, loading, setLoading, showUsersPopup, setShowUsersPopup,
        newComment, setNewComment, showEmoji, setShowEmoji, emojiList, setEmojiList,  orderCount, setOrderCount,
        savedCount, setSavedCount, setActiveChat, setMessages,
        togglePopup, activeChat, setChats, messagesMap,
        setMessagesMap, setUiMode, uiMode, showSettings, setShowSettings, incomingCall, setIncomingCall,
        callMode, setCallMode, meetingData, setMeetingData, commentsByPost, setCommentsByPost,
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
        video, setVideo, fetchUnreadCount, loadingChats, fetchChats, loadingProposal, setLoadingProposal,
        proposals, setProposals, fetchProposals, fetchRequests, requests, loadingRequests,
        proposalRequests, proposalLoading, proposalPendingCounts, pendingRequests
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false); // MOBILE SIDEBAR STATE
  const [savedChoice, setSavedChoice] = useState(null);
  const [choiceLoading, setChoiceLoading] = useState(true);

  const [proposalCounts, setProposalCounts] = useState(0)

   const [editingTeacher, setEditingTeacher] = useState(null);
   
     const [badges, setBadges] = useState({
       total: 0,
       assignment: 0,
       exam: 0,
     });
     
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);


     const [showHeader, setShowHeader] = useState(true);

     const [showLiveModal, setShowLiveModal] = useState(false);
      const [liveData, setLiveData] = useState(null);
      const [livePost, setLivePost] = useState(null);
      const [isLive, setIsLive] = useState(false);

const lastScrollY = useRef(0);
const scrollTimeout = useRef(null);

const [isScrolling, setIsScrolling] = useState(false);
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
   
      const { currentUser } = useAuth();
      const {authUser} = useAuth()
       const authUserId = currentUser?.id;
       const userId = user?.id

      const [studentProposal, setStudentProposal] = useState(0)
      const [isProposal, setIsProposal] = useState(false);

      const [pendingProposal, setPendingProposal] = useState(false);

        const fetchProposalNotification = async () => {
            try {
                const res = await api.get("/api/proposals/notifications");

                console.log("Proposal notification response:", res.data);

                setStudentProposal(
                    Number(res.data.pending_proposals) || 0
                );
            } catch (err) {
                console.error(
                    "Error fetching proposal notifications:",
                    err.response?.data || err.message
                );
            }
        };

        useEffect(() => {
            fetchProposalNotification();
        }, []);

      useEffect(() => {
          if (pendingProposal) {
            setStudentProposal(0);
          }
        }, [pendingProposal]);
      
      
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



      const handleCreateProposal = async () => {
        setPendingProposal(prev => !prev);
      };

      const handlePendingProposal = async () => {
          setIsProposal(prev => !prev);
    
      };
    

      const [reviewPending, setReviewPending] = useState(0);
      const [isReviewOpen, setIsReviewOpen] = useState(false);


      useEffect(() => {
      fetchReviewNotification();
      }, []);

      const fetchReviewNotification = async () => {
          try {
              const res = await api.get("/api/teacher/reviews/notifications");

              setReviewPending(res.data.pending_reviews);
          } catch (err) {
              console.log(err);
          }
      };


      useEffect(() => {
          if (isReviewOpen) {
              setReviewPending(0);
          }
      }, [isReviewOpen]);

      const handleTeacherReviews = () => {
          setIsReviewOpen(true);
      };


    const fetchOrderCount = async () => {
        

        try {
            const res = await api.get("/api/orders/count", {
                params: {
                    user_id: userId
                }
            });

            if (res.data.success) {
                setOrderCount(res.data.count);
            }
        } catch (err) {
            console.log("Error fetching order count:", err);
        }
    };

    const handleClearOrderCount = async () => {
        

        try {
            await api.post("/api/orders/seen", {
                user_id: userId
            });

            setOrderCount(0);
        } catch (err) {
            console.log("Error clearing order count:", err);
        }
    };

      useEffect(() => {

          fetchOrderCount();
      }, [userId]);
  
    // 🔹 Open modal
    const handleEdit = (teacher) => setEditingTeacher(teacher);
  
    const handleClose = () => setEditingTeacher(null);
  
    const handleUpdate = (updatedTeacher) => {

      setTeachers((prev) =>
        prev.map((t) =>
          t.id === updatedTeacher.id
            ? updatedTeacher
            : t
        )
      );

      setEditingTeacher(updatedTeacher);
    };




  useEffect(() => {
    const fetchChoice = async () => {
        setChoiceLoading(true);

        try {
            const res = await api.get("/api/user-status");

            setSavedChoice(res.data.admin_choice);
        } catch (err) {
            console.error(err);
        } finally {
            setChoiceLoading(false);
        }
    };

    fetchChoice();
}, []);




  

  const [visible, setVisible] = useState(1)
  
    const handleVisible = (id) => {
      setVisible(id)
    }

    const handleOpenModel = () =>{
      setSidebarOpen(!sidebarOpen)
    }

    
    const isLocked = !choiceLoading && !savedChoice;

  // Teacher savedChoice = Comment 1
 const isTeacher = savedChoice === "arabic_teacher";


  // Menu items for Comment 1  
  const teacherMenu = [
  { id: 5, label: "Student Proposal", icon: Workflow, studentProposal: true },
  { id: 6, label: "History Proposal", icon: History },
  { id: 7, label: "Student Request", icon: Users, studentBadge: true },
  { id: 8, label: "Student Reviews", icon: Star, showReviews: true },
  { id: 9, label: "Create Student Assignment", icon: FilePlus },
  { id: 10, label: "Create Student Examination", icon: ClipboardList },
  { id: 11, label: "View Assignment", icon: Eye },
  { id: 12, label: "View Examination", icon: FileText },
  { id: 13, label: "View Assignment Result", icon: CheckCircle },
  { id: 14, label: "View Examination Result", icon: BarChart3 },
  { id: 15, label: "Advertisement Status", icon: Projector},

  { id: 16, label: "Create Product", icon: FilePlus },
  { id: 17, label: "Product List", icon: Clipboard },
  {
      id: 18,
      label: "Promote Product Visibility",
      icon: BarChart3,
      path: "/dashboard/product-visibility",
  },
  {
    id: 19,
    label: "Product Reviews",
    icon: MessageSquare,
  },
   { id: 20, label: "Product Order", icon: ShoppingCart },
  { id: 21, label: "Saved Order", icon: Bookmark, showcount: true },
];


  const defaultMenu = [
  { id: 31, label: "Create Product", icon: FilePlus },
  { id: 32, label: "Product List", icon: Clipboard },
  { id: 33, label: "Product Order", icon: ShoppingCart, ordershow: true },
  { id: 34, label: "Saved Order", icon: Bookmark, showcount: true },
  {
      id: 35,
      label: "Promote Product Visibility",
      icon: BarChart3,
      path: "/dashboard/product-visibility",
  },
  {
    id: 36,
    label: "Product Reviews",
    icon: MessageSquare,
  },
  { id: 37, label: "Advertisement Status", icon: Projector},

  {
                id: 38,
                label: "Create Proposal",
                icon: Workflow,
              },
              {
                id: 39,
                label: "Proposal History",
                icon: History,
              },
              {
                id: 40,
                label: "Proposal Request",
                icon: Proportions,
                proposalBadge: true,
              },
              {
                id: 41,
                label: "Teacher Request",
                icon: Users,
                showBadge: true,
              },
              {
                id: 42,
                label: "Review Teacher",
                icon: UserCheck,
              },
              {
                id: 43,
                label: "Continue Assignment",
                icon: ClipboardList,
              },
              {
                id: 44,
                label: "Continue Examination",
                icon: FileText,
              },
              {
                id: 45,
                label: "Assignment Result",
                icon: CheckCircle,
              },
              {
                id: 46,
                label: "Examination Result",
                icon: BarChart3,
              },

];

  // Choose which menu

  const hasUpgradedProfile =
    authUser?.upgrade?.status === "approved";

const upgradeRequiredMenuIds = [
    16, 17, 18, 19, // teacherMenu
    38, 39, 40, 41, 42, 43, 44, 45, 46, // defaultMenu
];
  const menu = isTeacher ? teacherMenu : defaultMenu;


  const fetchSavedCount = async () => {
          try {
            const res = await api.get(`/api/saved-products/count/${user?.id}`);
            setSavedCount(res.data.count);
          } catch (err) {
            console.log(err);
          }
        };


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

       useEffect(() => {
          if (!user?.id) return;

          fetchSavedCount();
        }, [user?.id]);


  const handleMenuClick = async (item) => {
    if (item.label === "Saved Order") {
      try {
        await api.post(`/api/saved-products/count/${user.id}/clear`);
        setSavedCount(0); // update UI after backend success Teacher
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
    scrollbar-thumb-gray-200 scrollbar-track-transparent scrollbar-thin
`}
>
        {/* CLOSE BUTTON (Mobile Only) */}
        <button
          className="lg:hidden absolute top-4 right-4 text-xl"
          onClick={handleOpenModel}
        >
          ✕
        </button>

        <div className="text-lg whitespace-nowrap font-bold flex items-center gap-2 mb-8 sm:mt-6 m 5">
          <span className="text-purple-400">Al</span>
          <span>•</span>
          <span>Islam</span>
        </div>

        <h3 className="text-xs text-purple-400 font-bold mb-2">GENERAL</h3>
       <ul className="space-y-2">

            {/* Dashboard */}
            <li
              onClick={() => { handleVisible(1); handleOpenModel(); }}
              className={`flex items-center gap-2 p-2 rounded-lg mb-2 text-sm font-semibold cursor-pointer
              ${visible === 1
                ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"}`}
            >
              <LayoutDashboard size={18} />
              Dashboard
            </li>

            {/* Home */}
            <Link to="/">
              <li
                className="flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer bg-[var(--bg-color)] text-[var(--text-color)]  hover:bg-gray-500 hover:text-gray-100"
              >
                <Home size={18} />
                Home Page
              </li>
            </Link>

            {/* Library */}
            <li
              onClick={() => handleVisible(2)}
              className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer
              ${visible === 2
                ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"}`}
            >
              <Library size={18} />
              Library
            </li>

            {/* Create Post */}
            <li
              onClick={() => { handleVisible(3); handleOpenModel(); }}
              className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer
              ${visible === 3
                ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"}`}
            >
              <PlusSquare size={18} />
              Create Post
            </li>

            {/* Settings */}
            <li
              onClick={() => { handleVisible(4); handleOpenModel(); }}
              className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer
              ${visible === 4
                ? "bg-gray-500 text-white"
                : "bg-transparent hover:bg-gray-500 hover:text-gray-100"}`}
            >
              <Settings size={18} />
              Setting
            </li>

             <li
                    onClick={() => {handleVisible(50);  handleOpenModel(); } }
                    className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                      visible === 500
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
                      Author Create Profile
                  </li>
              )}
              
          </ul>
        <div className="relative">

        {/* Skeleton while loading */}
        {choiceLoading ? (

          <div className="animate-pulse mt-6">
            <div className="h-3 w-24 bg-gray-300 rounded mb-5"></div>

            <div className="space-y-3">
              {[...Array(8)].map((_, index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 p-2"
                >
                  <div className="w-5 h-5 rounded bg-gray-300"></div>

                  <div className="h-4 flex-1 rounded bg-gray-300"></div>
                </div>
              ))}
            </div>
          </div>

        ) : (

          <>
            {/* Lock Overlay */}
            {isLocked && (
              <div className="absolute inset-0 bg-white/70 backdrop-blur-sm rounded-xl flex items-center justify-center z-20">
                <div className="flex flex-col items-center gap-2 text-gray-700">
                  <Lock className="w-6 h-6" />
                  <span className="font-semibold text-sm">
                    Choose Your Option First
                  </span>
                </div>
              </div>
            )}

            {/* Actual Menu */}
            <div className={isLocked ? "opacity-40 pointer-events-none" : ""}>
              <h3 className="text-xs text-purple-400 font-bold mt-6 mb-2">
                SET SECTION
              </h3>

              <ul className="space-y-2 mb-10">
                {menu.map((item) => {
                  const requiresUpgrade =
                      upgradeRequiredMenuIds.includes(item.id) &&
                      !hasUpgradedProfile;

                  return (
                      <li
                          key={item.id}
                          onClick={() => {
                              // Restrict upgrade-required features
                              if (requiresUpgrade) {
                                  setShowUpgradeModal(true);
                                  return;
                              }

                              setVisible(item.id);
                              handleOpenModel();
                              handleMenuClick(item);
                              handleClearOrderCount(item);
                              handleCreateProposal(item);
                              handlePendingProposal(item);
                              handleTeacherReviews(item);
                          }}
                          className={`p-2 relative flex items-center gap-2 rounded-lg text-sm font-semibold cursor-pointer transition-all duration-200
                              hover:bg-gray-500 hover:text-white
                              ${
                                  visible === item.id
                                      ? "bg-gray-500 text-white"
                                      : ""
                              }
                              ${
                                  requiresUpgrade
                                      ? "opacity-50"
                                      : ""
                              }
                          `}
                      >
                          {/* ICON */}
                          {item.icon && (
                              <item.icon className="w-4 h-4 shrink-0" />
                          )}

                          {/* LABEL */}
                          <span className="flex-1">
                              {item.label}
                          </span>

                          {/* UPGRADE LABEL */}
                          {requiresUpgrade && (
                              <span className="text-[10px] font-bold text-green-600 bg-green-100 px-2 py-0.5 rounded-full">
                                  Upgrade
                              </span>
                          )}

                          {/* student send request for get mentor PENDING REQUEST BADGE */}
                          {item.studentBadge && pendingRequests > 0 && (
                              <span className="absolute top-2 right-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                                  {pendingRequests}
                              </span>
                          )}

                          {/* REVIEW BADGE */}
                          {item.showReviews && reviewPending > 0 && (
                              <span
                                  onClick={(e) => {
                                      e.stopPropagation();

                                      if (requiresUpgrade) {
                                          setShowUpgradeModal(true);
                                          return;
                                      }

                                      handleTeacherReviews(item);
                                  }}
                                  className="absolute top-2 right-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full"
                              >
                                  {reviewPending}
                              </span>
                          )}

                          {/* teacher send proposal request PROPOSAL BADGE */}
                          {item.proposalBadge && proposalCounts > 0 && (
                              <span className="absolute top-2 right-1 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                                  {proposalCounts}
                              </span>
                          )}

                          {/* STUDENT Create PROPOSAL BADGE */}
                          {item.studentProposal && studentProposal > 0 && (
                              <span className="absolute top-1 right-5 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                                  {studentProposal}
                              </span>
                          )}

                          {/* SAVED COUNT */}
                          {item.showcount && savedCount > 0 && (
                              <span
                                  onClick={async (e) => {
                                      e.stopPropagation();

                                      if (requiresUpgrade) {
                                          setShowUpgradeModal(true);
                                          return;
                                      }

                                      await clearSavedCount();
                                      handleMenuClick(item);
                                  }}
                                  className="absolute top-2 right-1 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full cursor-pointer"
                              >
                                  {savedCount}
                              </span>
                          )}

                          {/* ORDER COUNT */}
                          {item.ordershow && orderCount > 0 && (
                              <span className="absolute top-2 right-1 bg-red-500 text-white text-xs px-2 py-1 rounded-full">
                                  {orderCount}
                              </span>
                          )}

                          {/* PRODUCT VISIBILITY - DEFAULT MENU */}
                          {item.id === 35 && (
                              <Link
                                  className="text-[var(--text-color)]"
                                  to="/dashboard/product-visibility"
                                  onClick={(e) => e.stopPropagation()}
                              >
                                  
                              </Link>
                          )}

                          {/* PRODUCT VISIBILITY - TEACHER MENU */}
                          {item.id === 18 && !requiresUpgrade && (
                              <Link
                                  className="text-[var(--text-color)]"
                                  to="/dashboard/product-visibility"
                                  onClick={(e) => e.stopPropagation()}
                              >
                                  
                              </Link>
                          )}
                      </li>
                  );
              })}
              </ul>
            </div>
          </>

        )}

      </div>
      </aside>

      {/* ---------------- MOBILE MENU BUTTON ---------------- */}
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
  className={`fixed top-0 lg:hidden left-0 h-full lg:w-64 md:w-80 md:py-10 lg:py-0 w-72 bg-[var(--bg-color)] shadow-lg py-3 md:px-8 lg:px-2 px-4 z-40
    transform transition-transform duration-300
    ${
      isScrolling
        ? "scrollbar-thumb-green-500"
        : "scrollbar-thumb-transparent"
    }
    ${sidebarOpen ? " block" : "hidden"}
    lg:translate-x-0
    overflow-y-auto overflow-x-hidden
    scrollbar-thumb-gray-200 scrollbar-track-transparent scrollbar-thin
`}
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

        <h3 className="text-xs text-purple-400 font-bold mb-2">GENERAL</h3>
        <ul className="space-y-2">

            {/* DASHBOARD */}
            <li
              onClick={() => {
                handleVisible(1);
                handleOpenModel();
              }}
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
              <li className="flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer hover:bg-gray-900 hover:text-gray-200">
                <Home size={18} />
                Home Page
              </li>
            </Link>

            {/* LIBRARY */}
            <li
              onClick={() => {
                handleVisible(2);
                handleOpenModel();
              }}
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
              onClick={() => {
                handleVisible(3);
                handleOpenModel();
              }}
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
              onClick={() => {
                handleVisible(4);
                handleOpenModel();
              }}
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
                    onClick={() =>{ handleVisible(50);  handleOpenModel(); } }
                    className={`flex items-center gap-2 p-2 rounded-lg text-sm font-semibold cursor-pointer ${
                      visible === 50
                        ? "bg-gray-500 text-white"
                    : "bg-transparent hover:bg-gray-500 hover:text-gray-100"
                    }`}
                  >
                    <Video size={18} />
                    Live Video
                  </li>

                    {authUser?.upgrade?.status === "approved" &&  authUser.upgrade.profile_type === "question_page" && (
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
                      Author Create Profile
                  </li>
              )}
          </ul>
        <div className="relative">

        {/* Skeleton while loading */}
        {choiceLoading ? (

          <div className="animate-pulse mt-6">
            <div className="h-3 w-24 bg-gray-300 rounded mb-5"></div>

            <div className="space-y-3">
              {[...Array(8)].map((_, index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 p-2"
                >
                  <div className="w-5 h-5 rounded bg-gray-300"></div>

                  <div className="h-4 flex-1 rounded bg-gray-300"></div>
                </div>
              ))}
            </div>
          </div>

        ) : (

          <>
            {/* Lock Overlay */}
            {isLocked && (
              <div className="absolute inset-0 bg-white/70 backdrop-blur-sm rounded-xl flex items-center justify-center z-20">
                <div className="flex flex-col items-center gap-2 text-gray-700">
                  <Lock className="w-6 h-6" />
                  <span className="font-semibold text-sm">
                    Choose Your Option First
                  </span>
                </div>
              </div>
            )}

            {/* Actual Menu */}
            <div className={isLocked ? "opacity-40 pointer-events-none" : ""}>
              <h3 className="text-xs text-purple-400 font-bold mt-6 mb-2">
                SET SECTION
              </h3>

              <ul className="space-y-2 mb-10">
               {menu.map((item) => {
                  const requiresUpgrade =
                      upgradeRequiredMenuIds.includes(item.id) &&
                      !hasUpgradedProfile;

                  return (
                      <li
                          key={item.id}
                          onClick={() => {
                              // Restrict upgrade-required features
                              if (requiresUpgrade) {
                                  setShowUpgradeModal(true);
                                  return;
                              }

                              setVisible(item.id);
                              handleOpenModel();
                              handleMenuClick(item);
                              handleClearOrderCount(item);
                              handleCreateProposal(item);
                              handlePendingProposal(item);
                              handleTeacherReviews(item);
                          }}
                          className={`p-2 relative flex items-center gap-2 rounded-lg text-sm font-semibold cursor-pointer transition-all duration-200
                              hover:bg-gray-500 hover:text-white
                              ${
                                  visible === item.id
                                      ? "bg-gray-500 text-white"
                                      : ""
                              }
                              ${
                                  requiresUpgrade
                                      ? "opacity-50"
                                      : ""
                              }
                          `}
                      >
                          {/* ICON */}
                          {item.icon && (
                              <item.icon className="w-4 h-4 shrink-0" />
                          )}

                          {/* LABEL */}
                          <span className="flex-1">
                              {item.label}
                          </span>

                          {/* UPGRADE LABEL */}
                          {requiresUpgrade && (
                              <span className="text-[10px] font-bold text-green-600 bg-green-100 px-2 py-0.5 rounded-full">
                                  Upgrade
                              </span>
                          )}

                          {/* PENDING REQUEST BADGE */}
                          {item.studentBadge && pendingRequests > 0 && (
                              <span className="absolute top-2 right-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                                  {pendingRequests}
                              </span>
                          )}

                          {/* REVIEW BADGE */}
                          {item.showReviews && reviewPending > 0 && (
                              <span
                                  onClick={(e) => {
                                      e.stopPropagation();

                                      if (requiresUpgrade) {
                                          setShowUpgradeModal(true);
                                          return;
                                      }

                                      handleTeacherReviews(item);
                                  }}
                                  className="absolute top-2 right-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full"
                              >
                                  {reviewPending}
                              </span>
                          )}

                          {/* PROPOSAL BADGE */}
                          {item.proposalBadge && proposalCounts > 0 && (
                              <span className="absolute top-2 right-1 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                                  {proposalCounts}
                              </span>
                          )}

                          {/* STUDENT PROPOSAL BADGE */}
                          {item.studentProposal && studentProposal > 0 && (
                              <span className="absolute top-2 right-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                                  {studentProposal}
                              </span>
                          )}

                          {/* SAVED COUNT */}
                          {item.showcount && savedCount > 0 && (
                              <span
                                  onClick={async (e) => {
                                      e.stopPropagation();

                                      if (requiresUpgrade) {
                                          setShowUpgradeModal(true);
                                          return;
                                      }

                                      await clearSavedCount();
                                      handleMenuClick(item);
                                  }}
                                  className="absolute top-2 right-1 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full cursor-pointer"
                              >
                                  {savedCount}
                              </span>
                          )}

                          {/* ORDER COUNT */}
                          {item.ordershow && orderCount > 0 && (
                              <span className="absolute top-2 right-1 bg-red-500 text-white text-xs px-2 py-1 rounded-full">
                                  {orderCount}
                              </span>
                          )}

                          {/* PRODUCT VISIBILITY - DEFAULT MENU */}
                          {item.id === 35 && (
                              <Link
                                  className="text-[var(--text-color)]"
                                  to="/dashboard/product-visibility"
                                  onClick={(e) => e.stopPropagation()}
                              >
                                  
                              </Link>
                          )}

                          {/* PRODUCT VISIBILITY - TEACHER MENU */}
                          {item.id === 18 && !requiresUpgrade && (
                              <Link
                                  className="text-[var(--text-color)]"
                                  to="/dashboard/product-visibility"
                                  onClick={(e) => e.stopPropagation()}
                              >
                                   
                              </Link>
                          )}
                      </li>
                  );
              })}
              </ul>
            </div>
          </>

        )}

      </div>
      </aside>

      {/* ---------------------- MAIN CONTENT ---------------------- */}
      <section className="flex-1 sm:p-6 p-2 transition-all">
        <div className={`${visible === 1 ? 'block' : 'hidden'}`}>
        <ProfilePage chats={chats} handleVisible={handleVisible} user={user} setUser={setUser} 
        teachers={teachers} setTeachers={setTeachers} handleEdit={handleEdit} togglePopup={togglePopup}
        image={image} setImage={setImage} video={video} setVideo={setVideo} onProfileCompleted={onProfileCompleted}
        postComments={postComments} setPostComments={setPostComments} loading={loading}  commentsByPost={commentsByPost}
                    setCommentsByPost={setCommentsByPost}
        setLoading={setLoading} showUsersPopup={showUsersPopup} setShowUsersPopup={setShowUsersPopup}
        newComment={newComment} setNewComment={setNewComment}
        showEmoji={showEmoji} setShowEmoji={setShowEmoji}
        emojiList={emojiList} setEmojiList={setEmojiList} setMessages={setMessages} setActiveChat={setActiveChat}
        badges={badges} setBadges={setBadges} 
        showUpgradeModal={showUpgradeModal} setShowUpgradeModal={setShowUpgradeModal}
         />
        </div>
        <div className={`${visible === 2 ? 'block' : 'hidden'}`}>
        <PostLibrary />
        </div>
        <div className={`${visible === 3 ? 'block' : 'hidden'}`}>
        <CreatePost handlePostCreated={handlePostCreated} />
        </div>
        <div className={`${visible === 4 ? 'block' : 'hidden'}`}>
        <Setting  editingTeacher={editingTeacher}
          handleEdit={handleEdit}
          handleClose={handleClose}
          handleUpdate={handleUpdate} 
          setShowUpgradeModal={setShowUpgradeModal}
          showUpgradeModal={showUpgradeModal}
        />
        </div>

        <div className={`${visible === 51 ? 'block' : 'hidden'}`}>
        <MyQuestionPage />
        </div>

        <div className={`${visible === 52 ? 'block' : 'hidden'}`}>
          <AuthorDashboard />
          </div>
        

        <div className={`${visible === 5 ? 'block' : 'hidden'}`}>
        <ProposalList badges={badges} setBadges={setBadges} 
        fetchProposals={fetchProposals} proposals={proposals} setProposals={setProposals}
        loading={loadingProposal} setLoadingProposal={setLoadingProposal} />
        </div>
        <div className={`${visible === 6 ? 'block' : 'hidden'}`}>
        <TeacherProposalHistory setChats={setChats} 
        togglePopup={togglePopup}
        chats={chats} setActiveChat={setActiveChat} setMessages={setMessages} />
        </div>
        <div className={`${visible === 7 ? 'block' : 'hidden'}`}>
        <TeacherLiveRequests
        setChats={setChats} fetchRequests={fetchRequests} requests={requests} loadingRequests={loadingRequests}
        togglePopup={togglePopup} proposalCounts={pendingRequests}
        chats={chats} setActiveChat={setActiveChat} setMessages={setMessages} />
        </div>
        <div className={`${visible === 8 ? 'block' : 'hidden'}`}>
        <TeacherReviews 
        teacherId={authUserId} reviewPending={reviewPending} />
        </div>
        <div className={`${visible === 9 ? 'block' : 'hidden'}`}>
        <CreateAssignment  />
        </div>
        <div className={`${visible === 10 ? 'block' : 'hidden'}`}>
        <CreateExam  />
        </div>
        <div className={`${visible === 11 ? 'block' : 'hidden'}`}>
        <TeacherAssignmentPreview   />
        </div>
        <div className={`${visible === 12 ? 'block' : 'hidden'}`}>
        <TeacherExamPreview   />
        </div>
        <div className={`${visible === 13 ? 'block' : 'hidden'}`}>
        <AssignmentResults   />
        </div>
        <div className={`${visible === 14 ? 'block' : 'hidden'}`}>
        <ExamResults   />
        </div>
        <div className={`${visible === 20 ? 'block' : 'hidden'}`}>
        <Order
        setChats={setChats} 
        togglePopup={togglePopup}
        chats={chats} setActiveChat={setActiveChat} setMessages={setMessages} />
        </div> 
        <div className={`${visible === 21 ? 'block' : 'hidden'}`}>
        <SaveOrder  />
        </div>

        <div className={`${visible === 15 ? 'block' : 'hidden'}`}>
        <MyAdvertisements  />
        </div> 


        <div className={`${visible === 50 ? 'block' : 'hidden'}`}>
        <GoLiveModal
        showLiveModal={showLiveModal}
        setShowLiveModal={setShowLiveModal}
        setLiveData={setLiveData}
        setLivePost={setLivePost}
        setIsLive={setIsLive}
        />
        </div> 


        <div className={`${visible === 16 ? 'block' : 'hidden'}`}>
        <CreateProduct  />
        </div>
        <div className={`${visible === 17 ? 'block' : 'hidden'}`}>
        <MyProducts   />
        </div>

        <div className={`${visible === 31 ? 'block' : 'hidden'}`}>
        <CreateProduct  />
        </div>
        <div className={`${visible === 32 ? 'block' : 'hidden'}`}>
        <MyProducts   />
        </div>


        <div className={`${visible === 20 ? 'block' : 'hidden'}`}>
        <Order
        setChats={setChats}  
        togglePopup={togglePopup}
        setOrderCount={setOrderCount} chats={chats} setActiveChat={setActiveChat} setMessages={setMessages} />
        </div>
        <div className={`${visible === 21 ? 'block' : 'hidden'}`}>
        <SaveOrder  />
        </div> 


        <div className={`${visible === 33 ? 'block' : 'hidden'}`}>
        <Order
        setChats={setChats}  
        togglePopup={togglePopup}
        setOrderCount={setOrderCount} chats={chats} setActiveChat={setActiveChat} setMessages={setMessages} />
        </div>
        <div className={`${visible === 34 ? 'block' : 'hidden'}`}>
        <SaveOrder  />
        </div> 

        <div className={`${visible === 36 ? 'block' : 'hidden'}`}>
        <MyProductReviews  />
        </div> 

        <div className={`${visible === 19 ? 'block' : 'hidden'}`}>
        <MyProductReviews  />
        </div> 

        <div className={`${visible === 37 ? 'block' : 'hidden'}`}>
        <MyAdvertisements  />
        </div>  

        <div className={`${visible === 38 ? 'block' : 'hidden'}`}>
          <CreateProposal togglePopup={togglePopup} setActiveChat={setActiveChat}
          chats={chats} setMessages={setMessages} />
          </div>

          <div className={`${visible === 39 ? 'block' : 'hidden'}`}>
          <StudentProposalHistory />
          </div>

          <div className={`${visible === 40 ? 'block' : 'hidden'}`}>
          <ProposalTeacherRequests
          requests={proposalRequests} loading={proposalLoading}
          setChats={setChats} 
          togglePopup={togglePopup} proposalCounts={proposalPendingCounts}
          chats={chats} setActiveChat={setActiveChat} setMessages={setMessages} />
          </div>
          <div className={`${visible === 41 ? 'block' : 'hidden'}`}>
          <StudentRequest togglePopup={togglePopup} setActiveChat={setActiveChat}
          chats={chats} setMessages={setMessages} />
          </div>
          <div className={`${visible === 42 ? 'block' : 'hidden'}`}>
          <AcceptedTeacher  />
          </div> 
          <div className={`${visible === 43 ? 'block' : 'hidden'}`}>
          <AssignmentLibrary  />
          </div> 
          <div className={`${visible === 44 ? 'block' : 'hidden'}`}>
          <ExamLibrary  />
          </div> 
          <div className={`${visible === 45 ? 'block' : 'hidden'}`}>
          <AssignmentResults  />
          </div> 
          <div className={`${visible === 46 ? 'block' : 'hidden'}`}>
          <ExamResults  />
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
  );
}

