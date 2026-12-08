import api from "../Api/axios";
import { Mail, Phone, Copy  } from "lucide-react";
import { useRef, useEffect, useState } from "react";
import AdminAdded from "../pages/friend/AdminAdded";
import AdminProfileFriend from "../teacherdashboard/AdminProfileFriend";
import GetMentorProfileId from "../teacherdashboard/GetMentorProfileId";
import { useAuth } from "../layout/AuthProvider";
import PerformanceId from "../studentdashboard/PerformanceId";
import StudentProfileFriend from "../studentdashboard/StudentProfileFriend";
import StudentAdded from "../pages/friend/StudentAdded";
import MyImagesIdAdmin from "../teacherdashboard/mediaProfileId/ImageProfileId";
import MyVideosIdAdmin from "../teacherdashboard/mediaProfileId/VideoProfileId";
import MyPostsIdAdmin from "../teacherdashboard/mediaProfileId/PostProfileId";
import MyPostsIdStudent from "../studentdashboard/mediaProfileId/PostProfileId";
import MyVideosIdStudent from "../studentdashboard/mediaProfileId/VideoProfileId";
import MyImagesIdStudent from "../studentdashboard/mediaProfileId/ImageProfileId";
import BioDataProfile from "./BiodataProfile";
import SidebarLeft from "../pages/friend/SidebarLeft";
import SidebarRight from "../pages/homepageComponent/SidebarRight";
import ReelViewerModal from "../pages/reel/ReelViewerModal"; 
import { BadgeCheck, UserMinus, ChevronDown, ChevronUp } from "lucide-react";
import UpgradeBadge from "../components/UpgradeBadge";
import AskQuestionModal from "../components/AskQuestionModal";
import { MessageCircle } from "lucide-react";
import { toast } from "react-toastify";


export default function ProfileId({handleMessageOpen, profileId, chats,
        image, setImage, postComments, setPostComments, loading, setLoading, showUsersPopup, setShowUsersPopup,
        newComment, setNewComment, showEmoji, setShowEmoji, emojiList, setEmojiList, togglePopup, setActiveChat,
        setMessages, jobProfile, setJobProfile, showAdvertisement, setShowAdvertisement,
        showJobCreate, setShowJobCreate, fetchJobProfile, show, setShow, user, commentsByPost, setCommentsByPost,
        reelUsers, openUserReels, sending, setSending, closeViewer, nextReel, previousReel, selectedReel, selectedUser, markReelViewed,
        open, setOpen, openReport, setOpenReport, showImagePicker, setShowImagePicker, messageOpenShare,
        setMessageOpenShare, shares, setShares, setMyReels, setReelUsers, selectedReelIndex, selectedUserIndex, setMediaIndex,
        mediaIndex, setProgress, progress, setMessage, message, setReaction, reaction, setShowOptions, showOptions,
        video, setVideo, handlePostCreated 
      }) {
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [visibility, setVisibility] = useState({});
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedPost, setSelectedPost] = useState(null);
  const [editContent, setEditContent] = useState("");
  const [loadingMessageId, setLoadingMessageId] = useState(null);

  const [showAskQuestionModal, setShowAskQuestionModal] = useState(false);
  const [showBusinessDescription, setShowBusinessDescription] = useState(false);
  const { user: authUser } = useAuth();

  const [unfollowLoading, setUnfollowLoading] = useState(false);
  
const [followedUserIds, setFollowedUserIds] = useState([]);
const [followIdsLoaded, setFollowIdsLoaded] = useState(false);
const [followLoadingId, setFollowLoadingId] = useState(null);




const loggedInUser = authUser ?? user;

// The user who owns the content being displayed


useEffect(() => {
    let cancelled = false;

    const fetchFollowingIds = async () => {
        setFollowIdsLoaded(false);

        try {
            const response = await api.get("/api/following/ids", {
                withCredentials: true,
            });

            if (!cancelled) {
                setFollowedUserIds(
                    (response.data.following_ids || []).map(Number)
                );
            }
        } catch (error) {
            console.error("Unable to load following users:", error);
        } finally {
            if (!cancelled) {
                setFollowIdsLoaded(true);
            }
        }
    };

    if (loggedInUser?.id) {
        fetchFollowingIds();
    } else {
        setFollowedUserIds([]);
        setFollowIdsLoaded(true);
    }

    return () => {
        cancelled = true;
    };
}, [loggedInUser?.id]);

const targetProfile = profile?.user ?? profile;

const targetUserId = Number(targetProfile?.id);
const loggedInUserId = Number(loggedInUser?.id);

const sameUser =
    loggedInUserId > 0 &&
    loggedInUserId === targetUserId;

// Check approved upgrade
const isProfileUpgraded =
    String(targetProfile?.upgrade?.status ?? "").toLowerCase() === "approved";

// Check chat list
const isUserInChatList = (userId) => {
    if (!userId || !Array.isArray(chats)) return false;

    const targetId = Number(userId);

    return chats.some((chat) => {
        const ids = [
            chat?.teacher_id,
            chat?.student_id,
            chat?.user_one_id,
            chat?.user_two_id,
            chat?.teacher?.id,
            chat?.student?.id,
            chat?.user_one?.id,
            chat?.user_two?.id,
            chat?.other_user?.id,
            chat?.other?.id,
            ...(Array.isArray(chat?.users)
                ? chat.users.map(u => u?.id)
                : []),
        ]
            .filter(id => id !== null && id !== undefined)
            .map(Number);

        return ids.includes(targetId);
    });
};

const alreadyFollowing = Array.isArray(followedUserIds) &&
    followedUserIds.some(id => Number(id) === targetUserId);

const showFollowButton = Boolean(
    followIdsLoaded &&
    loggedInUserId > 0 &&
    targetUserId > 0 &&
    !sameUser &&
    isProfileUpgraded &&
    !isUserInChatList(targetUserId) &&
    !alreadyFollowing
);


const handleFollow = async (userId) => {
    const numericTargetId = Number(userId);

    if (!numericTargetId || followLoadingId === numericTargetId) {
        return;
    }

    if (numericTargetId === loggedInUserId) {
        return;
    }

    const role = String(loggedInUser?.role ?? "").toLowerCase();
    const targetRole = String(targetProfile?.role ?? "").toLowerCase();

    if (role !== targetRole) {
        toast.error("You can only follow users with the same role.");
        return;
    }

    if (!["admin", "student"].includes(role)) {
        return;
    }

    if (isUserInChatList(numericTargetId)) {
        toast.error("This user is already in your chat list.");
        return;
    }

    if (followedUserIds.includes(numericTargetId)) {
        return;
    }

    // Optimistically hide the button.
    setFollowedUserIds((prev) => [
        ...prev,
        numericTargetId,
    ]);

    setFollowLoadingId(numericTargetId);

    try {
        const { data } = await api.post(
            `/api/users/${numericTargetId}/follow`,
            {},
            {
                withCredentials: true,
            }
        );

        toast.success(
            data.message || "You are now following this user."
        );

    } catch (error) {
        console.error("Failed to follow user:", error);

        // Restore button if request fails.
        setFollowedUserIds((prev) =>
            prev.filter((id) => id !== numericTargetId)
        );

        toast.error(
            error.response?.data?.message ||
            "Unable to follow this user."
        );

    } finally {
        setFollowLoadingId(null);
    }
};

      
  const isFollowingProfile = followedUserIds.some(
      (id) => Number(id) === Number(profile?.id)
  );

  const handleUnfollow = async () => {
      if (!profile?.id || unfollowLoading) return;

      try {
          setUnfollowLoading(true);

          await api.delete(`/api/users/${profile.id}/follow`, {
              withCredentials: true,
          });

          // Immediately update the following list.
          setFollowedUserIds((prev) =>
              prev.filter((id) => Number(id) !== Number(profile.id))
          );

          toast.success("You have unfollowed this user.");

      } catch (error) {
          toast.error(
              error.response?.data?.message ||
              "Unable to unfollow this user."
          );
      } finally {
          setUnfollowLoading(false);
      }
  };


  const fetchProfile = async () => {
  if (!profileId) return;

  try {
    const res = await api.get(`/api/profile/${profileId}`);
    setProfile(res.data);
    console.log(res.data);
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
    setLoadingProfile(false);
  }
};

  useEffect(() => {
    fetchProfile();

}, [profileId]);




  const handleToggleVisibility = (field) => {
    setVisibility((prev) => ({ ...prev, [field]: !prev[field] }));
  };

const [visibleProfile, setVisibleProfile] = useState(1)
  
    const handleVisibleProfile = (id) => {
      setVisibleProfile(id)
    }


    const showStudentFriend = () => {
  if (!authUser || !profile) return false;

  return (
    authUser.role === "student" &&
    profile.role === "student" &&
    authUser.id !== profile.id
  );
};

const showAdminFriend = () => {
  if (!authUser || !profile) return false;

  return (
    authUser.role === "admin" &&
    profile.role === "admin" &&
    authUser.id !== profile.id
  );
};


  if (loadingProfile) return <Loader  />

  if (!profile) return <p>Profile not found</p>;



 
  const profile_content = (
    <div className="max-w-2xl px-2 mx-auto flex justify-center items-center flex-col max-w-2xl mx-auto lg:ml-4">
      {
            profile.role === "admin" && (
              <>
    <div className="text-white flex md:w-full lg:max-w-2xl lg:ml-6 w-80  overflow-x-auto overflow-y-hidden scrollbar-thin 
    scrollbar-thumb-gray-400 scrollbar-track-gray-100  mt-7 border-blue-200 border-b-2 mb-5  px-2 py-2 flex flex-row gap-2 no-scrollbar">
     
          
                    <button onClick={() => {handleVisibleProfile(1);}} className={`py-2 px-6 rounded-lg text-sm whitespace-nowrap font-semibold cursor-pointer ${visibleProfile
                       === 1 ? "bg-blue-600 text-white hover:bg-blue-700 hover:text-gray-100" : "bg-gray-800 text-white hover:bg-gray-700 hover:text-gray-100 "
                    }`}>All Post</button>
                    <button onClick={() => {handleVisibleProfile(2);}} className={`py-2 px-6 rounded-lg  text-sm font-semibold whitespace-nowrap cursor-pointer ${visibleProfile
                       === 2 ? "bg-blue-600 text-white hover:bg-blue-700 hover:text-gray-100" : "bg-gray-800 text-white hover:bg-gray-700 hover:text-gray-100 "
                    }`}>Video</button>
                    <button onClick={() => {handleVisibleProfile(3);}} className={`py-2 px-6 rounded-lg  text-sm font-semibold whitespace-nowrap cursor-pointer ${visibleProfile
                       === 3 ? "bg-blue-600 text-white hover:bg-blue-700 hover:text-gray-100" : "bg-gray-800 text-white hover:bg-gray-700 hover:text-gray-100 "
                    }`}>Photo</button>
                   {profile?.role === "admin" &&
                      profile?.admin_choice === "arabic_teacher" && (
                        <button
                          onClick={() => handleVisibleProfile(4)}
                          className={`py-2 px-6 rounded-lg text-sm whitespace-nowrap font-semibold cursor-pointer ${
                            visibleProfile === 4
                              ? "bg-blue-600 text-white hover:bg-blue-700"
                              : "bg-gray-800 text-white hover:bg-gray-700"
                          }`}
                        >
                          Teacher Profile
                        </button>
                      )}

                      {profile?.role === "admin" &&
                      profile?.admin_choice === "create_free_content" && (
                        <button
                          onClick={() => handleVisibleProfile(5)}
                          className={`py-2 px-6 rounded-lg text-sm whitespace-nowrap font-semibold cursor-pointer ${
                            visibleProfile === 5
                              ? "bg-blue-600 text-white hover:bg-blue-700"
                              : "bg-gray-800 text-white hover:bg-gray-700"
                          }`}
                        >
                          Student Performance
                        </button>
                      )}
                  </div>
                  
                  <div className={`${visibleProfile === 1 ? 'block' : 'hidden'}`}>
                      <MyPostsIdAdmin chats={chats} 
                      image={image} setImage={setImage} video={video} setVideo={setVideo}
                      postComments={postComments} setPostComments={setPostComments} loading={loading} 
                      setLoading={setLoading} showUsersPopup={showUsersPopup} setShowUsersPopup={setShowUsersPopup}
                      newComment={newComment} setNewComment={setNewComment} commentsByPost={commentsByPost}
                    setCommentsByPost={setCommentsByPost}
                      showEmoji={showEmoji} setShowEmoji={setShowEmoji}
                      emojiList={emojiList} setEmojiList={setEmojiList}
                      editContent={editContent} setEditContent={setEditContent}
                      showDeleteModal={showDeleteModal} setShowDeleteModal={setShowDeleteModal}
                      showEditModal={showEditModal} setShowEditModal={setShowEditModal}
                      selectedPost={selectedPost} setSelectedPost={setSelectedPost}
                      />
                    </div>
                    <div className={`${visibleProfile === 2 ? 'block' : 'hidden'}`}>
                      <MyVideosIdAdmin chats={chats} 
                      editContent={editContent} setEditContent={setEditContent}
                      showDeleteModal={showDeleteModal} setShowDeleteModal={setShowDeleteModal}
                      showEditModal={showEditModal} setShowEditModal={setShowEditModal}
                      selectedPost={selectedPost} setSelectedPost={setSelectedPost}
                      emojiList={emojiList} setEmojiList={setEmojiList} setLoading={setLoading}
                      postComments={postComments} setPostComments={setPostComments} commentsByPost={commentsByPost}
                    setCommentsByPost={setCommentsByPost}
                      showEmoji={showEmoji} setShowEmoji={setShowEmoji} newComment={newComment}
                      setNewComment={setNewComment} loading={loading}
                      user={user} image={image} setImage={setImage} video={video} setVideo={setVideo}
                      />
                      </div>
                      <div className={`${visibleProfile === 3 ? 'block' : 'hidden'}`}>
                      <MyImagesIdAdmin chats={chats} 
                      editContent={editContent} setEditContent={setEditContent}
                      showDeleteModal={showDeleteModal} setShowDeleteModal={setShowDeleteModal}
                      showEditModal={showEditModal} setShowEditModal={setShowEditModal}
                      selectedPost={selectedPost} setSelectedPost={setSelectedPost}
                      emojiList={emojiList} setEmojiList={setEmojiList} setLoading={setLoading}
                      postComments={postComments} setPostComments={setPostComments}
                      showEmoji={showEmoji} setShowEmoji={setShowEmoji} newComment={newComment}
                      setNewComment={setNewComment} loading={loading} commentsByPost={commentsByPost}
                    setCommentsByPost={setCommentsByPost}
                      user={user} image={image} setImage={setImage} video={video} setVideo={setVideo}
                      />
                      </div>
                    <div className={`${visibleProfile === 4 ? 'block' : 'hidden'}`}>
                      <GetMentorProfileId />
                  </div>
                   <div className={`${visibleProfile === 5 ? 'block' : 'hidden'}`}>
                      <PerformanceId  />
                    </div>
                </>
                    )
                    }
                 {
                  
                    profile.role === "student" && (
                      <>
                       <div className="text-white flex sm:w-full w-80 px-2 lg:ml-6 overflow-x-auto overflow-y-hidden scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-100  mt-7 border-blue-200 border-b-2 mb-5  px-2 py-2 flex flex-row gap-2 no-scrollbar">  
                                 <button onClick={() => {handleVisibleProfile(1);}} className={`py-2 px-6 rounded-lg text-sm whitespace-nowrap font-semibold cursor-pointer ${visibleProfile
                       === 1 ? "bg-blue-600 text-white hover:bg-blue-700 hover:text-gray-100" : "bg-gray-800 text-white hover:bg-gray-700 hover:text-gray-100 "
                    }`}>All Post</button>
                    <button onClick={() => {handleVisibleProfile(2);}} className={`py-2 px-6 rounded-lg  text-sm font-semibold whitespace-nowrap cursor-pointer ${visibleProfile
                       === 2 ? "bg-blue-600 text-white hover:bg-blue-700 hover:text-gray-100" : "bg-gray-800 text-white hover:bg-gray-700 hover:text-gray-100 "
                    }`}>Video</button>
                    <button onClick={() => {handleVisibleProfile(3);}} className={`py-2 px-6 rounded-lg  text-sm font-semibold whitespace-nowrap cursor-pointer ${visibleProfile
                       === 3 ? "bg-blue-600 text-white hover:bg-blue-700 hover:text-gray-100" : "bg-gray-800 text-white hover:bg-gray-700 hover:text-gray-100 "
                    }`}>Photo</button>
                    <button onClick={() => {handleVisibleProfile(4);}} className={`py-2 px-6 rounded-lg  text-sm font-semibold whitespace-nowrap cursor-pointer ${visibleProfile
                       === 4 ? "bg-blue-600 text-white hover:bg-blue-700 hover:text-gray-100" : "bg-gray-800 text-white hover:bg-gray-700 hover:text-gray-100 "
                    }`}>Student Performance</button>
                  </div>
                  
                  <div className={`${visibleProfile === 1 ? 'block' : 'hidden'}`}>
                      <MyPostsIdStudent chats={chats} 
                      image={image} setImage={setImage} video={video} setVideo={setVideo}
                      postComments={postComments} setPostComments={setPostComments} loading={loading} 
                      setLoading={setLoading} showUsersPopup={showUsersPopup} setShowUsersPopup={setShowUsersPopup}
                      newComment={newComment} setNewComment={setNewComment} commentsByPost={commentsByPost}
                    setCommentsByPost={setCommentsByPost}
                      showEmoji={showEmoji} setShowEmoji={setShowEmoji}
                      emojiList={emojiList} setEmojiList={setEmojiList}
                      editContent={editContent} setEditContent={setEditContent}
                      showDeleteModal={showDeleteModal} setShowDeleteModal={setShowDeleteModal}
                      showEditModal={showEditModal} setShowEditModal={setShowEditModal}
                      selectedPost={selectedPost} setSelectedPost={setSelectedPost}
                      />
                    </div>
                    <div className={`${visibleProfile === 2 ? 'block' : 'hidden'}`}>
                      <MyVideosIdStudent chats={chats} 
                      editContent={editContent} setEditContent={setEditContent}
                      showDeleteModal={showDeleteModal} setShowDeleteModal={setShowDeleteModal}
                      showEditModal={showEditModal} setShowEditModal={setShowEditModal}
                      selectedPost={selectedPost} setSelectedPost={setSelectedPost}
                       emojiList={emojiList} setEmojiList={setEmojiList} setLoading={setLoading}
                      postComments={postComments} setPostComments={setPostComments} commentsByPost={commentsByPost}
                    setCommentsByPost={setCommentsByPost}
                      showEmoji={showEmoji} setShowEmoji={setShowEmoji} newComment={newComment}
                      setNewComment={setNewComment} loading={loading}
                      user={user} image={image} setImage={setImage} video={video} setVideo={setVideo}
                      />
                      </div>
                      <div className={`${visibleProfile === 3 ? 'block' : 'hidden'}`}>
                      <MyImagesIdStudent chats={chats} 
                      editContent={editContent} setEditContent={setEditContent}
                      showDeleteModal={showDeleteModal} setShowDeleteModal={setShowDeleteModal}
                      showEditModal={showEditModal} setShowEditModal={setShowEditModal}
                      selectedPost={selectedPost} setSelectedPost={setSelectedPost}
                       emojiList={emojiList} setEmojiList={setEmojiList} setLoading={setLoading}
                      postComments={postComments} setPostComments={setPostComments}
                      showEmoji={showEmoji} setShowEmoji={setShowEmoji} newComment={newComment}
                      setNewComment={setNewComment} loading={loading} commentsByPost={commentsByPost}
                    setCommentsByPost={setCommentsByPost}
                      user={user} image={image} setImage={setImage} video={video} setVideo={setVideo}
                      />
                      </div>
                               <div className={`${visibleProfile === 4 ? 'block' : 'hidden'}`}>
                                <PerformanceId  />
                              </div>
                      </>
                    )
                  
                 }
                 </div>
  )

  const profileReelUserId =
          Number(profile?.profile?.id);

      if (Array.isArray(reelUsers)) {
          reelUsers.forEach(
              (profileReelItem, profileReelIndex) => {
                  console.log(
                      `PROFILE REEL USER ${profileReelIndex}:`,
                      {
                          item: profileReelItem,
                          user: profileReelItem?.user,
                          userId: profileReelItem?.user?.id,
                          directUserId:
                              profileReelItem?.user_id,
                          itemId: profileReelItem?.id,
                          reels: profileReelItem?.reels,

                          reelCount:
                              Array.isArray(
                                  profileReelItem?.reels
                              )
                                  ? profileReelItem.reels.length
                                  : 0,

                          reelUserIds:
                              Array.isArray(
                                  profileReelItem?.reels
                              )
                                  ? profileReelItem.reels.map(
                                      profileReel => ({
                                          id: profileReel?.id,
                                          user_id:
                                              profileReel?.user_id,
                                          has_viewed:
                                              profileReel?.has_viewed,
                                      })
                                  )
                                  : [],
                      }
                  );
              }
          );
      }

      const profileReelUserIndex =
          Array.isArray(reelUsers)
              ? reelUsers.findIndex(
                  profileReelItem => {

                      const profileItemUserId =
                          Number(
                              profileReelItem?.user?.id
                          );

                      const profileDirectUserId =
                          Number(
                              profileReelItem?.user_id
                          );

                      const profileReels =
                          Array.isArray(
                              profileReelItem?.reels
                          )
                              ? profileReelItem.reels
                              : [];

                      const profileReelUserIds =
                          profileReels.map(
                              profileReel =>
                                  Number(
                                      profileReel?.user_id
                                  )
                          );

                      console.log(
                          "CHECKING PROFILE REEL ITEM:",
                          {
                              profileItemUserId,
                              profileDirectUserId,
                              profileReelUserIds,
                              lookingForProfile:
                                  profileReelUserId,
                          }
                      );

                      return (
                          profileItemUserId ===
                              profileReelUserId ||
                          profileDirectUserId ===
                              profileReelUserId ||
                          profileReelUserIds.includes(
                              profileReelUserId
                          )
                      );
                  }
              )
              : -1;

      const profileUserReels =
          profileReelUserIndex >= 0 &&
          Array.isArray(
              reelUsers[profileReelUserIndex]?.reels
          )
              ? reelUsers[profileReelUserIndex].reels
              : [];

      const hasUnviewedProfileReel =
          profileUserReels.some(
              profileReel =>
                  profileReel?.has_viewed !== true
          );

      const hasProfileReel =
          profileUserReels.length > 0;


      
    const colors = [
        "bg-red-400",
        "bg-blue-400",
        "bg-green-400",
        "bg-purple-400",
        "bg-pink-400",
        "bg-yellow-400",
        "bg-orange-400",
        "bg-indigo-400",
        "bg-teal-400",
        "bg-cyan-400",
        "bg-emerald-400",
        "bg-lime-400",
        "bg-amber-400",
        "bg-rose-400",
        "bg-fuchsia-400",
        "bg-violet-400",
        "bg-sky-400",
        "bg-slate-400",
        "bg-gray-400",
        "bg-zinc-400",
        "bg-stone-400",
        "bg-neutral-400",
        "bg-red-500",
        "bg-blue-500",
    ];

const getColor = (name = "") => {
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
};

const getInitial = (name) => {
  if (!name) return "?";
  return name.charAt(0).toUpperCase();
};


const isMarketer =
    profile?.upgrade?.status === "approved" &&
    profile?.upgrade?.profile_type === "marketer";

const content = (
    <div className="max-w-2xl mx-auto px-4 mt-16 py-4">

        {/* PROFILE CARD */}
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#111827] via-[#0f172a] to-[#1e293b] shadow-sm">

            {/* TOP BANNER */}
            <div className="relative h-36 sm:h-44 bg-gradient-to-r from-cyan-500 via-gray-600 to-purple-600" />

            {/* MAIN CONTENT */}
            <div className="relative px-5 sm:px-8 pb-8">

                <div className="relative -mt-16 sm:-mt-20 flex flex-col md:flex-row md:items-center gap-6">

                    {/* AVATAR */}
                    <button
                        type="button"
                        onClick={() => {
                            if (
                                profileReelUserIndex !== -1 &&
                                hasProfileReel
                            ) {
                                openUserReels(profileReelUserIndex);
                            }
                        }}
                        className="relative z-20 focus:outline-none self-center md:self-auto shrink-0"
                    >
                        <p
                            className={`
                                relative
                                text-white
                                font-bold
                                rounded-full
                                w-28 h-28
                                sm:w-36 sm:h-36
                                text-center
                                flex
                                flex-col
                                items-center
                                justify-center
                                shadow-2xl
                                text-5xl
                                sm:text-7xl
                                border-4
                                ${
                                    hasProfileReel
                                        ? hasUnviewedProfileReel
                                            ? "border-green-500"
                                            : "border-[#111827]"
                                        : "border-[#111827]"
                                }
                                ${getColor(profile?.first_name)}
                            `}
                        >
                            {getInitial(profile?.first_name)}
                        </p>
                    </button>

                    {/* USER DETAILS */}
                    <div className="relative z-10 flex-1 min-w-0 w-full text-center md:text-left md:pb-3">

                        {/* NAME + UPGRADE BADGE */}
                        <div className="flex items-center justify-center md:justify-start gap-2 min-w-0">

                            <h2 className="text-2xl sm:text-4xl font-bold text-white whitespace-nowrap truncate min-w-0">
                                {profile.first_name} {profile.last_name}
                            </h2>

                            {/* GREEN UPGRADE BADGE */}
                            <div className="shrink-0">
                                <UpgradeBadge
                                    upgrade={profile.upgrade}
                                    size={25}
                                />
                            </div>

                        </div>

                        {/* ROLE + UPDATE CATEGORIES */}
                        <div className="flex flex-row flex-wrap items-center justify-center md:justify-start gap-2 sm:gap-3 mt-3">

                            {/* USER ROLE */}
                            <div className="inline-flex capitalize font-bold items-center px-4 py-1 rounded-full bg-white/50 border border-white/10 text-xs sm:text-sm text-white">
                                {profile.role}
                            </div>

                            {/* UPDATE CATEGORIES */}
                            {(profile.upgrade?.question_categories || []).map(
                                (category) => (
                                    <span
                                        key={category}
                                        className="px-3 py-1 rounded-full bg-green-500/10 border border-green-500/20 text-green-300 text-xs capitalize whitespace-nowrap"
                                    >
                                        {category.replaceAll("_", " ")}
                                    </span>
                                )
                            )}

                        </div>

                            <div className="flex items-center justify-start text-white gap-6 mt-2 text-sm">
                                <div className="flex items-center gap-1">
                                    <span className="">Following: </span>
                                    <span className="font-bold">{profile?.following_count ?? 0}</span>
                                </div>

                                <div className="flex items-center gap-1">
                                    <span className="">Followers: </span>
                                    <span className="font-bold">{profile?.followers_count ?? 0}</span>
                                </div>

                                <div className="flex items-center gap-1">
                                    <span className="">Friends: </span>
                                    <span className="font-bold">{profile?.friends_count ?? 0}</span>
                                </div>
                            </div>
                        {/* EMAIL + PHONE */}
                        <div className="mt-5 flex flex-wrap justify-center md:justify-start gap-3">

                            {visibility.email && (
                                <div className="flex items-center gap-2 bg-white/5 border border-white/10 px-4 py-2 rounded-2xl text-sm text-gray-200 backdrop-blur-xl">

                                    <Mail className="w-4 h-4 text-cyan-400 shrink-0" />

                                    <span className="break-all">
                                        {profile.email}
                                    </span>

                                </div>
                            )}

                            {visibility.phone && (
                                <div className="flex items-center gap-2 bg-white/5 border border-white/10 px-4 py-2 rounded-2xl text-sm text-gray-200 backdrop-blur-xl">

                                    <Phone className="w-4 h-4 text-green-400 shrink-0" />

                                    <span>
                                        {profile.phone}
                                    </span>

                                </div>
                            )}

                        </div>

                        {/* PROFILE ACTION BUTTONS */}
                       <div className="flex flex-row flex-wrap items-center justify-center md:justify-start gap-2 mt-2">
                {profile.upgrade?.status === "approved" &&
                    profile.upgrade?.profile_type === "marketer" && (
                    <button
                        type="button"
                        onClick={async () => {
                            if (!targetUserId) {
                                toast.error("User ID not found.");
                                console.error("Invalid profile:", profile);
                                return;
                            }

                            try {
                                setLoadingMessageId(targetUserId);

                                const { data } = await api.get(
                                    `/api/create-chat/user/${targetUserId}`
                                );

                                setActiveChat(data.chat);
                                setMessages(data.messages);

                                togglePopup();

                            } catch (err) {
                                console.error("Open chat error:", err.response?.data || err);

                                toast.error(
                                    err.response?.data?.message ||
                                    "Failed to open chat"
                                );
                            } finally {
                                setLoadingMessageId(null);
                            }
                        }}
                        disabled={loadingMessageId === targetUserId}
                        className="inline-flex items-center gap-2 px-2 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-semibold text-sm transition"
                    >
                        {loadingMessageId === targetUserId ? (
                            <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                        ) : (
                            <>
                                <MessageCircle size={15} />
                                Message
                            </>
                        )}
                    </button>
                    )}
                            {/* ASK QUESTION */}
                            {profile.upgrade?.status === "approved" &&
                                profile.upgrade?.profile_type === "question_page" && (
                                    <button
                                        type="button"
                                        onClick={() => setShowAskQuestionModal(true)}
                                        className="inline-flex items-center justify-center gap-2 px-2 py-2.5 text-sm rounded-xl bg-green-600 hover:bg-green-700 text-white font-semibold text-sm transition whitespace-nowrap"
                                    >
                                        <MessageCircle size={15} />
                                        Ask a Question
                                    </button>
                                )}

                            {/* STUDENT FRIEND BUTTON */}
                            {!isMarketer && showStudentFriend() && (
                                <StudentAdded
                                    togglePopup={togglePopup}
                                    setMessages={setMessages}
                                    setActiveChat={setActiveChat}
                                />
                            )}

                            {/* ADMIN FRIEND BUTTON */}
                            {!isMarketer && showAdminFriend() && (
                                <AdminAdded
                                    togglePopup={togglePopup}
                                    setMessages={setMessages}
                                    setActiveChat={setActiveChat}
                                />
                            )}

                            {/* FOLLOW BUTTON */}
                            {showFollowButton && (
                                <button
                                    type="button"
                                    onClick={() => handleFollow(targetUserId)}
                                    disabled={followLoadingId === targetUserId}
                                    className="
                                        px-2 py-1.5
                                        rounded-lg
                                        border
                                        border-blue-600
                                        text-sm text-white
                                        font-medium
                                        disabled:opacity-60
                                        disabled:cursor-not-allowed
                                        flex items-center justify-center gap-2
                                    "
                                >
                                    {followLoadingId === targetUserId ? (
                                        <>
                                            <span className="w-4 h-4 border-2 border-blue-600 border-t-blue-900 rounded-full animate-spin" />
                                            Following.
                                        </>
                                    ) : (
                                        "Follow"
                                    )}
                                </button>
                            )}

                            {/* UNFOLLOW BUTTON */}
                            {!sameUser && isFollowingProfile && (
                                <button
                                    type="button"
                                    onClick={handleUnfollow}
                                    disabled={unfollowLoading}
                                    className="inline-flex items-center justify-center gap-2 px-2 text-sm py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm transition whitespace-nowrap"
                                >
                                    {unfollowLoading ? (
                                        <>
                                            <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                                            Unfollowing.
                                        </>
                                    ) : (
                                        <>
                                            <UserMinus size={15} />
                                            Unfollow
                                        </>
                                    )}
                                </button>
                            )}

                        </div>

                        {/* UPGRADED PROFILE INFORMATION */}
                        {profile.upgrade?.status === "approved" && (
                            <div className="mt-2">
                                {profile?.upgrade?.subscription_url && (
                                    <div className="p-3">
                                        <p className="text-sm font-bold text-green-700 mb-2">
                                            Author Profile Link
                                        </p>

                                        <div className="flex gap-2 items-center">
                                            <a
                                                href={profile.upgrade.subscription_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="
                                                    min-w-0 flex-1
                                                    text-sm text-blue-600
                                                    hover:text-blue-800
                                                    hover:underline
                                                    break-all
                                                "
                                            >
                                                {profile.upgrade.subscription_url}
                                            </a>

                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    try {
                                                        await navigator.clipboard.writeText(
                                                            profile.upgrade.subscription_url
                                                        );

                                                        toast.success("Link copied successfully.");
                                                    } catch {
                                                        toast.error("Unable to copy link.");
                                                    }
                                                }}
                                                className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-lg shrink-0"
                                                title="Copy author profile link"
                                            >
                                                <Copy size={14} />
                                            </button>
                                        </div>
                                    </div>
                                )}
                        
                                {/* MARKETER */}
                                            
                {profile.upgrade?.profile_type === "marketer" && (
                    <div className="max-w-full">

                        {/* HEADER */}
                        <div className="flex items-center justify-between gap-3">

                            <p className="text-green-400 text-sm font-semibold flex items-center gap-2">
                                <BadgeCheck size={18} />
                                Open for Business
                            </p>

                            {profile.upgrade.business_description && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowBusinessDescription(prev => !prev)
                                    }
                                    className="flex items-center justify-center w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 transition"
                                    aria-label={
                                        showBusinessDescription
                                            ? "Hide business description"
                                            : "Show business description"
                                    }
                                >
                                    {showBusinessDescription ? (
                                        <ChevronUp size={18} />
                                    ) : (
                                        <ChevronDown size={18} />
                                    )}
                                </button>
                            )}

                        </div>

                        {/* BUSINESS DESCRIPTION */}
                        {showBusinessDescription &&
                            profile.upgrade.business_description && (
                                <div className="
                                    bg-white/5
                                    border border-white/10
                                    rounded-2xl
                                    p-4
                                    text-gray-200
                                    text-sm
                                    leading-relaxed
                                    whitespace-pre-wrap
                                    max-h-40
                                    overflow-y-auto
                                    overflow-x-hidden
                                    custom-scrollbar
                                ">
                                    {profile.upgrade.business_description}
                                </div>
                            )}

                    </div>
                )}

                            </div>
                        )}

                    </div>

                </div>

            </div>

            {/* OVERLAY */}
            <div className="absolute inset-0 z-0 bg-gradient-to-t from-black/20 to-transparent pointer-events-none" />

        </div>

        {/* PROFILE DETAILS */}
        <BioDataProfile
            userId={authUser.id}
            handleToggleVisibility={handleToggleVisibility}
            profile={profile}
            visibility={visibility}
        />

    </div>
);

   
  return(
    <div className="flex flex-col min-h-screen bg-[var(--bg-color)] text-[var(--text-color)]">
            
     <SidebarLeft 
             jobProfile={jobProfile}
             setJobProfile={setJobProfile}
             fetchJobProfile={fetchJobProfile}
             handlePostCreated={handlePostCreated}
             show={show}
             setShow={setShow}
             showAdvertisement={showAdvertisement} setShowAdvertisement={setShowAdvertisement}
             showJobCreate={showJobCreate} setShowJobCreate={setShowJobCreate}
     
             />
     
      <div className=" mt-2">
        
        {content}
        <div className="">
         {
            profile.role === "student" &&
          (
            <StudentProfileFriend togglePopup={togglePopup} setActiveChat={setActiveChat} setMessages={setMessages} />
          )
        }

        {
          
            profile.role === "admin" &&
            (
            <AdminProfileFriend handleMessageOpen={handleMessageOpen} />
          )
        }
        </div>
        <div className="lg:ml-72">
        {profile_content}
        </div>
              {showAskQuestionModal && (
                    <AskQuestionModal
                        owner={profile}
                        categories={profile.upgrade.question_categories || []}
                        onClose={() => setShowAskQuestionModal(false)}
                    />
                )}
        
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
    </div>

    <SidebarRight  />
    </div>
  )
}


function Loader() {
  return (
    <div className="flex flex-col pt-8 px-2 lg:flex-row min-h-screen bg-[var(--bg-color)]">
        {/* Sidebar Skeleton */}
        <aside className="hidden lg:block mt-10 lg:w-80 p-4">
          <div className="animate-pulse space-y-4">
            {[...Array(10)].map((_, i) => (
              <div
                key={i}
                className="h-12 bg-gray-200 rounded-lg"
              />
            ))}
          </div>
        </aside>


    <div className=" animate-pulse bg-gray-700 rounded-2xl w-full sm:px-4 px-2"> 
      <div className=" mx-auto mt-12 sm:mt-12 space-y-3">

        {/* HEADER */}
        <div className="flex justify-end mb-4">
          <div className="flex items-center gap-3">
            <div className="h-4 w-32 rounded bg-white/50" />
            <div className="h-10 w-10 rounded-full bg-white/50" />
          </div>
        </div>

        {/* PROFILE CARD */}
        <div className="bg-white/60 border border-white/10 rounded-3xl overflow-hidden">

          {/* COVER */}
          <div className="h-32 bg-white/50" />

          <div className="p-6 relative">

            {/* AVATAR */}
            <div className="absolute -top-12 left-6">
              <div className="w-24 h-24 rounded-full bg-white/50 border-4 border-[#0b1120]" />
            </div>

            {/* CONTENT */}
            <div className="pt-8 space-y-4">

              <div className="h-6 w-52 rounded bg-white/50" />

              <div className="h-4 w-full rounded bg-white/50" />

              <div className="h-4 w-3/4 rounded bg-white/50" />

              <div className="flex gap-3 mt-4">
                <div className="h-8 w-24 rounded-full bg-white/50" />
                <div className="h-8 w-24 rounded-full bg-white/50" />
              </div>
            </div>
          </div>
        </div>

        {/* PERSONAL INFO */}
        <div className="bg-white/50 border border-white/10 rounded-3xl p-5">

          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-white/50" />
            <div className="h-5 w-40 rounded bg-white/50" />
          </div>

          <div className="grid sm:grid-cols-2 gap-5">

            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="flex items-start gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-white/50" />

                <div className="flex-1 space-y-2">
                  <div className="h-3 w-24 rounded bg-white/50" />
                  <div className="h-4 w-full rounded bg-white/50" />
                </div>
              </div>
            ))}
          </div>
        </div>

         <div className="bg-white/50 border border-white/10 rounded-3xl p-5 md:block lg:hidden hidden">

          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-white/50" />
            <div className="h-5 w-40 rounded bg-white/50" />
          </div>

          <div className="grid sm:grid-cols-2 gap-5">

            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="flex items-start gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-white/50" />

                <div className="flex-1 space-y-2">
                  <div className="h-3 w-24 rounded bg-white/50" />
                  <div className="h-4 w-full rounded bg-white/50" />
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>


      </div>
    </div>
  );
}
