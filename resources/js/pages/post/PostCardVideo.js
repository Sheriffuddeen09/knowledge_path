import PostOptions from "./PostOption";
import { Link } from "react-router-dom";
import { useAuth } from "../../layout/AuthProvider";
import { useEffect, useRef, useState } from "react";
import Notification from "../../notification/Notification";
import api from "../../Api/axios"; 
import { PostFeedIdModal } from "./PostFeedIdModal";
import {toast} from "react-hot-toast"
import PostVideoCard from "./PostVideoCard";
import { FaFacebook, FaWhatsapp, FaTwitter, FaTelegram } from "react-icons/fa";
import { MessageCircle, X, Check, Send,  BadgeCheck,
    Globe,
    BookOpen,
    BriefcaseBusiness, } from "lucide-react";
import EmojiPicker from "emoji-picker-react";
import ReelViewerModal from "../reel/ReelViewerModal";
import LiveViewer from "../../live/LiveViewer";



export default function PostCardVideo({ post, setPosts, image, setImage, postComments, setPostComments, 
  loading, setLoading, newComment, setNewComment, emojiList, setEmojiList, reelUsers, openUserReels,
showEmoji, setShowEmoji, messageOpen, setMessageOpen, chats, setChats, commentsByPost, setCommentsByPost,
sendReeling, setSendReeling, closeViewer, nextReel, previousReel, selectedReel, selectedUser, markReelViewed,
open, setOpen, openReport, setOpenReport, showImagePicker, setShowImagePicker, messageOpenShared,
setMessageOpenShared, shareds, setShareds, setMyReels, setReelUsers, selectedReelIndex, selectedUserIndex, setMediaIndex,
mediaIndex, setProgress, progress, setMessage, message, setReaction, reaction, setShowOptions, showOptions,
video, setVideo, followedUserIds, setFollowedUserIds, followIdsLoaded,
 }) {

  const {user} = useAuth()
  const {user: currentUser} = useAuth(); 
  const [showReactions, setShowReactions] = useState(false);
  const [counts, setCounts] = useState(post.reaction_counts || {});
  const [myReaction, setMyReaction] = useState(post.my_reaction || null);
  const [usersPreview, setUsersPreview] = useState([]); 
  const [notify, setNotify] = useState({ message: "", type: "" });
  const [postIdModal, setPostIdModal] = useState(null);
  const [reactionLoading, setReactionLoading] = useState(false);
  const [messageOpenShare, setMessageOpenShare] = useState(false)
  const [shares, setShares] = useState(false)
  const [selectedChats, setSelectedChats] = useState([]);
  const [sending, setSending] = useState(false);
  const [ showUsersPopup, setShowUsersPopup] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false); 
  const { user: authUser } = useAuth();
  
  const [followLoadingId, setFollowLoadingId] = useState(null);
  
  const postRef = useRef();

const [hasViewed, setHasViewed] = useState(false);

useEffect(() => {
  const observer = new IntersectionObserver(
    async ([entry]) => {
      if (entry.isIntersecting && !hasViewed) {
        try {
          await api.post(`/api/posts/${post.id}/view`);
          setHasViewed(true); // prevent multiple calls
        } catch (err) {
          console.error(err);
        }
      }
    },
    { threshold: 0.6 }
  );

  if (postRef.current) {
    observer.observe(postRef.current);
  }

  return () => {
    if (postRef.current) observer.disconnect();
  };
}, [post.id, hasViewed]);


  




  const showNotification = (message, type = "success") => {
    setNotify({ message, type });

    // Clear after 5 seconds
    setTimeout(() => {
      setNotify({ message: "", type: "" });
    }, 5000);
  };

    const [currentPost, setCurrentPost] = useState(post);

    const reactionList = ["❤️", "👍", "😂", "😮", "😢", "🔥"];

  
    const toggleReaction = async (emoji) => {
  if (!currentUser) {
    showNotification("Please log in to react.", "error");
    return;
  }

  if (reactionLoading) return; // ⛔ prevent double clicks

  setReactionLoading(true);

  try {
    if (myReaction === emoji) {
      setMyReaction(null);

      setCounts((prev) => {
        const copy = { ...prev };
        copy[emoji] = (Number(copy[emoji] || 0) - 1);
        if (copy[emoji] <= 0) delete copy[emoji];
        return copy;
      });

      setUsersPreview((prev) => prev.filter((u) => u.id !== currentUser.id));

      await api.delete(`/api/post/${post.id}/reaction`);
      return;
    }

    setCounts((prev) => {
      const copy = { ...prev };
      if (myReaction) {
        copy[myReaction] = (Number(copy[myReaction] || 1) - 1);
        if (copy[myReaction] <= 0) delete copy[myReaction];
      }
      copy[emoji] = (Number(copy[emoji] || 0) + 1);
      return copy;
    });

    setMyReaction(emoji);

    const res = await api.post(`/api/post/${post.id}/reaction`, { emoji });

    if (res?.data?.counts) setCounts(res.data.counts);
    if (res?.data?.users) setUsersPreview(res.data.users.slice(0, 6));
    if (res?.data?.my_reaction) setMyReaction(res.data.my_reaction);
  } catch (err) {
    showNotification("Reaction error", "error");
  } finally {
    setReactionLoading(false);
    setShowReactions(false);
  }
};

    // Clicking the Like button: quick toggle (use myReaction or default 👍)
    const onLikeClick = () => {
      const emoji = myReaction || "👍";
      toggleReaction(emoji);
    };
  
    useEffect(() => {
      const fetchReactions = async () => {
        const res = await api.get(`/api/post/${post.id}/reactions`);
        setCounts(res.data.counts || {});
        setUsersPreview(res.data.users || []);
        setMyReaction(res.data.my_reaction || null);
      };

      fetchReactions();
    }, [post.id]);


  
   

 const [showFullText, setShowFullText] = useState(false);

 
 const text = post.content || "";

 const hasMedia = post.media?.some(
   (media) => media.type === "image" || media.type === "video"
 );

 // Different limits depending on whether there is media
 const contentLimit = hasMedia ? 200 : 560;

 const shouldShowMore = text.length > contentLimit;

 const displayedText =
   shouldShowMore && !showFullText
     ? text.substring(0, contentLimit) + "..."
     : text;

 


 const total = Object.values(counts || {}).reduce((a, b) => a + b, 0);


      const uniqueUsers = Array.from(
        new Map(usersPreview.map((u) => [u.id, u])).values()
      );

      // Find me
      const me = uniqueUsers.find(u => u.id === currentUser?.id);

      // Remove me from list
      const others = uniqueUsers.filter(u => u.id !== currentUser?.id);

      const firstUser = others[0];
     
      const allUsers = uniqueUsers; // 👈 this is your full popup list


     const repostUserId = Number(post?.reposted_by?.id);

      if (Array.isArray(reelUsers)) {
          reelUsers.forEach((repostItem, repostIndex) => {
              console.log(`REPOST REEL USER ${repostIndex}:`, {
                  item: repostItem,
                  user: repostItem?.user,
                  userId: repostItem?.user?.id,
                  directUserId: repostItem?.user_id,
                  itemId: repostItem?.id,
                  reels: repostItem?.reels,

                  reelCount: Array.isArray(repostItem?.reels)
                      ? repostItem.reels.length
                      : 0,

                  reelUserIds: Array.isArray(repostItem?.reels)
                      ? repostItem.reels.map(repostReel => ({
                          id: repostReel?.id,
                          user_id: repostReel?.user_id,
                          has_viewed: repostReel?.has_viewed,
                      }))
                      : [],
              });
          });
      }

      const repostUserIndex = Array.isArray(reelUsers)
          ? reelUsers.findIndex(repostItem => {

              const repostItemUserId =
                  Number(repostItem?.user?.id);

              const repostDirectUserId =
                  Number(repostItem?.user_id);

              const repostReels =
                  Array.isArray(repostItem?.reels)
                      ? repostItem.reels
                      : [];

              const repostReelUserIds =
                  repostReels.map(
                      repostReel =>
                          Number(repostReel?.user_id)
                  );

              console.log("CHECKING REPOST REEL ITEM:", {
                  repostItemUserId,
                  repostDirectUserId,
                  repostReelUserIds,
                  lookingForRepostUser: repostUserId,
              });

              return (
                  repostItemUserId === repostUserId ||
                  repostDirectUserId === repostUserId ||
                  repostReelUserIds.includes(repostUserId)
              );
          })
          : -1;

      const repostUserReels =
          repostUserIndex >= 0 &&
          Array.isArray(
              reelUsers[repostUserIndex]?.reels
          )
              ? reelUsers[repostUserIndex].reels
              : [];

      const hasUnviewedRepostReel =
          repostUserReels.some(
              repostReel =>
                  repostReel?.has_viewed !== true
          );

      const hasRepostReel =
          repostUserReels.length > 0;
          

          
    const postUserId = Number(post?.user?.id);
    

    if (Array.isArray(reelUsers)) {
        reelUsers.forEach((item, index) => {
            console.log(`REEL USER ${index}:`, {
                item: item,
                user: item?.user,
                userId: item?.user?.id,
                directUserId: item?.user_id,
                itemId: item?.id,
                reels: item?.reels,
                reelCount: Array.isArray(item?.reels)
                    ? item.reels.length
                    : 0,

                reelUserIds: Array.isArray(item?.reels)
                    ? item.reels.map(reel => ({
                        id: reel?.id,
                        user_id: reel?.user_id,
                        has_viewed: reel?.has_viewed,
                    }))
                    : [],
            });
        });
    }

    const userIndex = Array.isArray(reelUsers)
        ? reelUsers.findIndex(item => {

            const itemUserId = Number(item?.user?.id);
            const directUserId = Number(item?.user_id);

            const reels = Array.isArray(item?.reels)
                ? item.reels
                : [];

            const reelUserIds = reels.map(
                reel => Number(reel?.user_id)
            );

            console.log("CHECKING ITEM:", {
                itemUserId,
                directUserId,
                reelUserIds,
                lookingFor: postUserId,
            });

            return (
                itemUserId === postUserId ||
                directUserId === postUserId ||
                reelUserIds.includes(postUserId)
            );
        })
        : -1;

    const userReels =
        userIndex >= 0 &&
        Array.isArray(reelUsers[userIndex]?.reels)
            ? reelUsers[userIndex].reels
            : [];

    const hasUnviewedReel = userReels.some(
        reel => reel?.has_viewed !== true
    );
      
        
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

      const getColor = (value) => {
          if (!value) return "bg-gray-400";

          const str = String(value);

          let hash = 0;

          for (let i = 0; i < str.length; i++) {
              hash = str.charCodeAt(i) + ((hash << 5) - hash);
          }

          return colors[Math.abs(hash) % colors.length];
      };

      const getInitial = (name) => {
          if (!name) return "?";

          return name
              .trim()
              .charAt(0)
              .toUpperCase();
      };
      const commentInputRef = useRef(null);

      const focusCommentInput = () => {
        setTimeout(() => commentInputRef.current?.focus(), 0);
      };




      const shareUrl = `${window.location.origin}/post/${post?.id}`;

      const shareLinks = {
        facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
        whatsapp: `https://wa.me/?text=${encodeURIComponent(shareUrl)}`,
        twitter: `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}`,
        telegram: `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}`,
      };

      const handleShare = async (platform) => {
        const url = shareLinks[platform];

        if (url) {
          window.open(url, "_blank");
        } else {
          // For TikTok / Instagram / YouTube
          await navigator.clipboard.writeText(shareUrl);
          alert("Link copied! Paste it in the app to share.");
        }

        await api.post(`/api/post/${post.id}/share`);
      };


      const shareToChat = async (chatId) => {
        await api.post(`/api/chats/${chatId}/messages`, {
          type: "link",
          message: shareUrl,
          post_id: post.id
        });

        await api.post(`/api/post/${post.id}/share`);
      };


      const handleLiveEnded = async (endedPost) => {
          if (!endedPost?.id) {
              return;
          }
      
          /*
          |--------------------------------------------------------------------------
          | Immediately change from LIVE state
          |--------------------------------------------------------------------------
          */
      
          setCurrentPost((prev) => ({
              ...prev,
              ...endedPost,
              is_live: false,
              live_status: "ended",
          }));
      
          /*
          |--------------------------------------------------------------------------
          | Recording is still being processed
          |--------------------------------------------------------------------------
          */
      
          if (!endedPost?.live_egress_id) {
              return;
          }
      
          let attempts = 0;
      
          const maxAttempts = 30;
      
          const checkReplay = async () => {
      
              try {
      
                  const response = await api.get(
                      `/api/live/${endedPost.id}/replay`
                  );
      
                  const data = response.data;
      
                  /*
                  |--------------------------------------------------------------------------
                  | Recording ready
                  |--------------------------------------------------------------------------
                  */
      
                  if (
                      data?.ready &&
                      data?.post
                  ) {
      
                      setCurrentPost(
                          data.post
                      );
      
                      toast.success(
                          "Live recording is now available."
                      );
      
                      return true;
                  }
      
                  /*
                  |--------------------------------------------------------------------------
                  | Still processing
                  |--------------------------------------------------------------------------
                  */
      
                  return false;
      
              } catch (error) {
      
                  console.error(
                      "Checking live replay failed:",
                      error
                  );
      
                  return false;
              }
          };
      
          /*
          |--------------------------------------------------------------------------
          | Poll every 2 seconds
          |--------------------------------------------------------------------------
          */
      
          const poll = async () => {
      
              attempts++;
      
              const ready =
                  await checkReplay();
      
              if (ready) {
                  return;
              }
      
              if (
                  attempts >=
                  maxAttempts
              ) {
      
                  toast.error(
                      "The live recording is taking longer than expected."
                  );
      
                  return;
              }
      
              setTimeout(
                  poll,
                  2000
              );
          };
      
          poll();
      };




const loggedInUser = authUser ?? user;

// The user who owns the content being displayed
const targetProfile = post?.user ?? post;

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

console.log("FOLLOW DEBUG:", {
    loggedInUserId,
    loggedInRole: loggedInUser?.role,
    targetUserId,
    targetRole: targetProfile?.role,
    upgrade: targetProfile?.upgrade,
    isProfileUpgraded,
    isInChatList: isUserInChatList(targetUserId),
    alreadyFollowing,
    followIdsLoaded,
    showFollowButton,
});

const handleFollow = async (userId) => {
    const numericTargetId = Number(userId);

    if (!numericTargetId || followLoadingId === numericTargetId) {
        return;
    }

    if (numericTargetId === loggedInUserId) return;

    if (isUserInChatList(numericTargetId)) {
        toast.error("This user is already in your chat list.");
        return;
    }

    if (followedUserIds.includes(numericTargetId)) return;

    // Update the shared state so every post hides the button.
    setFollowedUserIds(prev =>
        prev.includes(numericTargetId)
            ? prev
            : [...prev, numericTargetId]
    );

    setFollowLoadingId(numericTargetId);

    try {
        const { data } = await api.post(
            `/api/users/${numericTargetId}/follow`,
            {},
            { withCredentials: true }
        );

        toast.success(
            data.message || "You are now following this user."
        );

    } catch (error) {
        // Restore the button on failure.
        setFollowedUserIds(prev =>
            prev.filter(id => id !== numericTargetId)
        );

        toast.error(
            error.response?.data?.message ||
            "Unable to follow this user."
        );
    } finally {
        setFollowLoadingId(null);
    }
};




const handleHidePost = async (postId) => {
    

    try {

        await api.post(`/api/posts/${postId}/hide`
        );

        toast.success(
            post?.is_advertisement === true
                ? "Ad hidden for you"
                : "Post hidden for you"
        );

    } catch (error) {
        console.error("Failed to hide post:", error);

        toast.error(
            error?.response?.data?.message ||
            "Unable to hide this post"
        );

        return false;
    }  
};

const UpgradeBadge = ({ upgrade }) => {
    if (!upgrade || upgrade.status !== "approved") {
        return null;
    }

    const profileType = upgrade.profile_type;

    const types = {
        question_page: {
            Icon: Globe,
            color: "text-blue-500",
        },
        author: {
            Icon: BookOpen,
            color: "text-blue-500",
        },
        marketer: {
            Icon: BriefcaseBusiness,
            color: "text-blue-500",
        },
    };

    const item = types[profileType];

    if (!item) return null;

    const Icon = item.Icon;

    return (
        <span className={`inline-flex items-center gap-1 text-xs font-semibold ${item.color}`}>
            <BadgeCheck
                size={15}
                className="text-green-500"
                fill="currentColor"
                stroke="white"
            />

        </span>
    );
};

const UpgradeIcon = ({ upgrade }) => {
    if (!upgrade || upgrade.status !== "approved") {
        return null;
    }

    const profileType = upgrade.profile_type;

    const types = {
        question_page: {
            Icon: Globe,
            color: "text-blue-500",
        },
        author: {
            Icon: BookOpen,
            color: "text-blue-500",
        },
        marketer: {
            Icon: BriefcaseBusiness,
            color: "text-blue-500",
        },
    };

    const item = types[profileType];

    if (!item) return null;

    const Icon = item.Icon;

    return (
        <span className={`inline-flex items-center gap-1 text-xs font-semibold ${item.color}`}>
            <Icon size={10} />

        </span>
    );
};




  return (
    <div
          className={`rounded-xl shadow md:w-96 md:mb-3 pb-4 mt- sm:mt-0 lg:w-[480px] w-full border`}
          ref={postRef}
          >
          {post.is_repost && (
            <div className="flex p-4 bg-[var(--bg-color)] mb-1 items-center justify-between">
            <div className="inline-flex items-center gap-3 justify-between">
             <button
                  type="button"
                  onClick={() => {
                      if (
                          repostUserIndex !== -1 &&
                          hasRepostReel
                      ) {
                          openUserReels(repostUserIndex);
                      }
                  }}
                  className="focus:outline-none"
              >
                  <p
                      className={`
                          text-white
                          font-bold
                          pb-1
                          text-[32px]
                          rounded-full
                          w-10
                          h-10
                          text-center
                          flex
                          flex-col
                          items-center
                          justify-center
                          border-2

                          ${
                              hasRepostReel
                                  ? hasUnviewedRepostReel
                                      ? "border-green-500"
                                      : "border-gray-300"
                                  : "border-gray-300"
                          }

                          ${getColor(post?.reposted_by?.name)}
                      `}
                  >
                      {getInitial(post?.reposted_by?.name)}
                  </p>
              </button>

             <div>
              <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/profile/${post.reposted_by?.id}`}>
                        <p className="font-semibold text-[var(--text-color)] text-sm">
                            {post.reposted_by?.name?.length > 9
                                ? `${post.reposted_by.name.slice(0, 9)}...`
                                : post.reposted_by?.name}
                        </p>
                    </Link>

                    <UpgradeBadge upgrade={post.reposted_by?.upgrade} />
                </div>
             <div className="inline-flex gap-2 items-center">
            <UpgradeIcon upgrade={post.reposted_by?.upgrade} />
            <span>•</span>
            <p className="text-xs">{post.created_at}</p>
          </div>
            </div>
             
            </div>
                  <div className="inline-flex gap-3 items-center">
           
           
           
                     {showFollowButton && (
                <button
                    type="button"
                    onClick={() => handleFollow(targetUserId)}
                    disabled={followLoadingId === targetUserId}
                    className="
                        px-3 py-1.5
                        rounded-lg
                        border
                        border-blue-600 
                        text-sm
                        font-medium
                        disabled:opacity-60
                        disabled:cursor-not-allowed
                        flex items-center justify-center gap-2
                    "
                >
                    {followLoadingId === targetUserId ? (
                        <>
                            <span
                                className="
                                    w-4 h-4
                                    border-2
                                    border-blue-600
                                    border-t-blue-900
                                    rounded-full
                                    animate-spin
                                "
                            />
                            Following
                        </>
                    ) : (
                        "Follow"
                    )}
                </button>
            )}
           
           
                     <PostOptions
           
                       post={post}
            
                       setPosts={setPosts}

                       messageOpen={messageOpen}
           
                       setMessageOpen={setMessageOpen}
           
                       chats={chats}
           
                       setChats={setChats}
           
                     />
           
                    <button onClick={() => {handleHidePost()}} className="text-[var(--text-color)] ">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" 
                      stroke-width="1.5" stroke="currentColor" class="size-6 cursor-pointer">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
                      </svg>
                    </button>
           
                   </div>
            </div>
    
                    )} 
      
          {/* USER  */}
          <div className="flex py-3 px-4 border-b border-gray-500 items-start justify-between">
    
          <div className="flex items-center  gap-3">
           <button
            type="button"
            onClick={() => {
                if (userIndex >= 0 && userReels.length > 0) {
                    openUserReels(userIndex);
                }
            }}
            className="focus:outline-none"
        >
            <p
                className={`
                    text-white
                    font-bold
                    pb-1
                    text-[32px]
                    rounded-full
                    w-10
                    h-10
                    text-center
                    flex
                    flex-col
                    items-center
                    justify-center
                    border-2
                    ${
                        hasUnviewedReel
                            ? "border-green-500"
                            : "border-gray-300"
                    }
                    ${getColor(post?.user?.name)}
                `}
            >
                {getInitial(post?.user?.name)}
            </p>
        </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/profile/${post.user?.id}`}>
                      <p className="font-semibold text-sm">
                          {post.user?.name?.length > 9
                              ? `${post.user.name.slice(0, 9)}...`
                              : post.user?.name}
                      </p>
                  </Link>

                  <UpgradeBadge upgrade={post.user?.upgrade} />
              </div>
              <div className="inline-flex gap-2 items-center">
              <UpgradeIcon upgrade={post.user?.upgrade} />
              <span>•</span>
              <p className="text-xs">
              {post.is_repost
                ? post.original_created_at
                : post.created_at}
            </p>

               {post.is_advertisement === true && (
              <p className="text-xs inline-flex gap-1 items-center font-semibold text-gray-500">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" 
                class='size-4'>
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4.26 10.147a60.438 60.438 0 0 0-.491 6.347A48.62 48.62 0 0 1 12 20.904a48.62 48.62 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.636 50.636 0 0 0-2.658-.813A59.906 59.906 0 0 1 12 3.493a59.903 59.903 0 0 1 10.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.717 50.717 0 0 1 12 13.489a50.702 50.702 0 0 1 7.74-3.342M6.75 15a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm0 0v-3.675A55.378 55.378 0 0 1 12 8.443m-7.007 11.55A5.981 5.981 0 0 0 6.75 15.75v-1.5" />
                </svg>

                {post.advertisement?.type === "advertisement"
                  ? "Advertisement"
                  : "Sponsorship"}
              </p>
            )}
          </div>
          
            </div>
          </div>
    
          {!post.is_repost &&
                   <div className="inline-flex gap-3 items-center">
            
            
            {showFollowButton && (
            <button
                type="button"
                onClick={() => handleFollow(targetUserId)}
                disabled={followLoadingId === targetUserId}
                className="
                    px-3 py-1.5
                    rounded-lg
                    border
                    border-blue-600 
                    text-sm
                    font-medium
                    disabled:opacity-60
                    disabled:cursor-not-allowed
                    flex items-center justify-center gap-2
                "
            >
                {followLoadingId === targetUserId ? (
                    <>
                        <span
                            className="
                                w-4 h-4
                                border-2
                                border-blue-600
                                border-t-blue-900
                                rounded-full
                                animate-spin
                            "
                        />
                        Following
                    </>
                ) : (
                    "Follow"
                )}
            </button>
        )}
            
            
            
                      <PostOptions
            
                        post={post}
                      
                        setPosts={setPosts}


                        messageOpen={messageOpen}
            
                        setMessageOpen={setMessageOpen}
            
                        chats={chats}
            
                        setChats={setChats}
            
                      />
            
                      <button onClick={() => {handleHidePost()}} className="text-[var(--text-color)] ">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" 
                      stroke-width="1.5" stroke="currentColor" class="size-6 cursor-pointer">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
                      </svg>
                    </button>
            
                    </div>
        }

        {post.is_repost &&
        <p className="italic text-sm ">
        Reposted
        </p>
        }
          </div>
 

        <div className='mt-4'>
          
         {currentPost?.is_live &&
                  currentPost?.live_status === "live" ? (
                      <LiveViewer
                          post={currentPost}
                          onEnded={handleLiveEnded}
                      />
                  ) : (
                      <>
                          {currentPost?.media
                              ?.filter((m) => m.type === "video")
                              .map((m) => (
                                  <PostVideoCard
                                      key={m.id || m.url || m.path}
                                      v={m}
                                      post={currentPost}
                                  />
                              ))}
                      </>
                  )}
        </div>

      <div className="flex justify-between px-4 mt-4 items-center ">

        <div className="flex gap-1 items-center">
       <div className=" text-xs inline-flex items-center gap-2 bg-[var(--bg-color)]
            text-[var(--text-color)]">
        {Object.keys(counts).map((emoji) => (
          <span key={emoji} className="text-xs -mr-2">{emoji}</span>
        ))}
        
        {total > 0 && (
  <div className="text-xs flex items-center gap-1 cursor-pointer">

    {/* YOU */}
    {me && (
      <>
        <span
          className="font-semibold hover:underline"
          onClick={() => setShowUsersPopup(true)}
        >
          You
        </span>
        {total > 1 && <span>,</span>}
      </>
    )}

    {/* FIRST OTHER USER */}
    {firstUser && (
      <span
        className="font-semibold hover:underline"
        onClick={() => setShowUsersPopup(true)}
      >
        {firstUser.name}
      </span>
    )}

    {/* REMAINING USERS COUNT */}
    {others.length > 1 && (
      <>
        <span> and </span>
        <span
          className="font-semibold hover:underline"
          onClick={() => setShowUsersPopup(true)}
        >
          {others.length - 1} other{others.length - 1 > 1 ? "s" : ""}
        </span>
      </>
    )}
  </div>
)}


      </div>  
      </div>
      <div className="inline-flex items-center gap-3">

        <p className="inline-flex bg-[var(--bg-color)]
            text-[var(--text-color)] gap-1 items-center">
      {post.comments_count}
         <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-4 text-gray-700">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 20.25c4.97 0 9-3.694 9-8.25s-4.03-8.25-9-8.25S3 7.444 3 12c0 2.104.859 4.023 2.273 5.48.432.447.74 1.04.586 1.641a4.483 4.483 0 0 1-.923 1.785A5.969 5.969 0 0 0 6 21c1.282 0 2.47-.402 3.445-1.087.81.22 1.668.337 2.555.337Z" />
          </svg>
      </p>
      <p className="inline-flex bg-[var(--bg-color)]
            text-[var(--text-color)] gap-1 items-center">
      {post.shares_count}
           <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="w-5 h-5 bg-[var(--bg-color)]
            text-[var(--text-color)]"
        >
          <path d="M18 8a3 3 0 1 0-2.83-4H9a1 1 0 0 0 0 2h6.17A3 3 0 0 0 18 8ZM6 14a3 3 0 1 0 2.83 4H15a1 1 0 1 0 0-2H8.83A3 3 0 0 0 6 14Zm12 2a3 3 0 1 0-2.83-4H9a1 1 0 0 0 0 2h6.17A3 3 0 0 0 18 16Z"/>
        </svg>
      </p>

   {!post.is_advertisement && post.user?.id !== user?.id && post.is_repost && (
       <p className="inline-flex gap-1 bg-[var(--bg-color)]
            text-[var(--text-color)] items-center">
      {post.reposts_count}
           <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth="1.5"
            stroke="currentColor"
            className="w-5 h-5 bg-[var(--bg-color)]
            text-[var(--text-color)]"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 
              3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865
              a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
            />
          </svg>
      </p>
   )}
      </div>

      </div>
          
      <div className="flex items-center justify-around py-3 text-sm bg-[var(--bg-color)]
            text-[var(--text-color)]">
                  <div className="flex justify-between bg-[var(--bg-color)]
            text-[var(--text-color)] mx-4">
                {/* like with hover picker */}
                <div className="relative group hover:text-blue-800  inline-block" onMouseEnter={() => setShowReactions(true)} onMouseLeave={() => setShowReactions(false)}>
                 {showReactions && (
  <div
    className="
      absolute -top-14 left-0
      opacity-0 group-hover:opacity-100
      invisible group-hover:visible
      group-hover:translate-y-2
      transform transition-all duration-500
      bg-white shadow-lg rounded-full
      px-3 py-2 flex gap-2 z-20
    "
  >
    {reactionList.map((emoji) => (
      <span
        key={emoji}
        onClick={() => !reactionLoading && toggleReaction(emoji)}
        className={`text-2xl transition cursor-pointer ${
          reactionLoading
            ? "opacity-50 pointer-events-none"
            : "hover:scale-125"
        }`}
      >
        {reactionLoading && myReaction === emoji
          ? "⏳"
          : emoji}
      </span>
    ))}

    {/* Plus / More Emojis */}
    <div className="relative flex items-center">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();

          if (!reactionLoading) {
            setShowEmojiPicker((prev) => !prev);
          }
        }}
        disabled={reactionLoading}
        className={`
          w-8 h-8
          rounded-full
          bg-gray-100
          bg-[var(--bg-color)]
          text-[var(--text-color)]
          text-xl
          flex items-center justify-center
          transition
          ${
            reactionLoading
              ? "opacity-50 cursor-not-allowed"
              : "hover:bg-gray-200 hover:scale-110"
          }
        `}
      >
        +
      </button>

      {/* Full Emoji Picker */}
      {showEmojiPicker && (
        <div
          className="absolute bottom-full left-0 mb-2 z-[9999]"
          onClick={(e) => e.stopPropagation()}
        >
          <EmojiPicker
            onEmojiClick={(emojiData) => {
              toggleReaction(emojiData.emoji);
              setShowEmojiPicker(false);
            }}
          />
        </div>
      )}
    </div>
  </div>
)}
        
                  <button onClick={onLikeClick}
                          className={`flex items-center font-semibold ${myReaction ? 'font-bold text-blue-900 p-1 ' : ''}`}>
                   <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M6.633 10.25c.806 0 1.533-.446 2.031-1.08a9.041 9.041 0 0 1 2.861-2.4c.723-.384 1.35-.956 1.653-1.715a4.498 4.498 0 0 0 .322-1.672V2.75a.75.75 0 0 1 .75-.75 2.25 2.25 0 0 1 2.25 2.25c0 1.152-.26 2.243-.723 3.218-.266.558.107 1.282.725 1.282m0 0h3.126c1.026 0 1.945.694 2.054 1.715.045.422.068.85.068 1.285a11.95 11.95 0 0 1-2.649 7.521c-.388.482-.987.729-1.605.729H13.48c-.483 0-.964-.078-1.423-.23l-3.114-1.04a4.501 4.501 0 0 0-1.423-.23H5.904m10.598-9.75H14.25M5.904 18.5c.083.205.173.405.27.602.197.4-.078.898-.523.898h-.908c-.889 0-1.713-.518-1.972-1.368a12 12 0 0 1-.521-3.507c0-1.553.295-3.036.831-4.398C3.387 9.953 4.167 9.5 5 9.5h1.053c.472 0 .745.556.5.96a8.958 8.958 0 0 0-1.302 4.665c0 1.194.232 2.333.654 3.375Z" />
                        </svg>
                        Like
                  </button>
                </div>
                </div>
                  <button className="flex items-center font-semibold "                   
                  onClick={() => {
                        setPostIdModal(post);

                        setPostComments(
                          commentsByPost[post.id] || []
                        );

                        focusCommentInput();
                      }}>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 20.25c4.97 0 9-3.694 9-8.25s-4.03-8.25-9-8.25S3 7.444 3 12c0 2.104.859 4.023 2.273 5.48.432.447.74 1.04.586 1.641a4.483 4.483 0 0 1-.923 1.785A5.969 5.969 0 0 0 6 21c1.282 0 2.47-.402 3.445-1.087.81.22 1.668.337 2.555.337Z" />
                    </svg> Comment
                  </button>

                   <button onClick={() => setShares(!shares)} className="flex items-center font-semibold gap-1 mx-4">
                    <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="w-5 h-5 bg-[var(--bg-color)]
                    text-[var(--text-color)]"
                  >
                    <path d="M18 8a3 3 0 1 0-2.83-4H9a1 1 0 0 0 0 2h6.17A3 3 0 0 0 18 8ZM6 14a3 3 0 1 0 2.83 4H15a1 1 0 1 0 0-2H8.83A3 3 0 0 0 6 14Zm12 2a3 3 0 1 0-2.83-4H9a1 1 0 0 0 0 2h6.17A3 3 0 0 0 18 16Z"/>
                  </svg>
                    Share
                  </button>
                </div>
        
                {postIdModal && (
                  <PostFeedIdModal
                   total={total} others={others} setShowUsersPopup={setShowUsersPopup} me={me} 
                   image={image} setImage={setImage} video={video} setVideo={setVideo} postComments={postComments} loading={loading} setLoading={setLoading}
                   showUsersPopup={showUsersPopup} currentUser={currentUser} usersPreview={usersPreview}
                    user={user} counts={counts} setShowReactions={setShowReactions} 
                    reactionLoading={reactionLoading}  setPostComments={setPostComments} commentsByPost={commentsByPost}
                    setCommentsByPost={setCommentsByPost}
                    showReactions={showReactions} reactionList={reactionList} commentInputRef={commentInputRef}
                    toggleReaction={toggleReaction} onLikeClick={onLikeClick} focusCommentInput={focusCommentInput}
                    myReaction={myReaction} postId={post.id} post={postIdModal}
                    onClose={() => setPostIdModal(null)}
                    newComment={newComment} setNewComment={setNewComment}
                    showEmoji={showEmoji} setShowEmoji={setShowEmoji}
                    emojiList={emojiList} setEmojiList={setEmojiList}
                  />
                )}
              
     {shares && (
  <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
    <div
      className="
        bg-[var(--bg-color)]
        text-[var(--text-color)]
        rounded-2xl
        p-5
        w-full
        max-w-sm
        relative
        shadow-2xl
        border
        border-gray-200/20
      "
    >

      {/* ========================================================= */}
      {/* CLOSE                                                     */}
      {/* ========================================================= */}

      <button
        type="button"
        onClick={() => setShares(false)}
        className="
          absolute
          right-3
          top-3
          w-8
          h-8
          rounded-full
          bg-gray-800
          text-white
          flex
          items-center
          justify-center
          hover:bg-red-500
          transition
        "
      >
        <X size={17} />
      </button>

      {/* ========================================================= */}
      {/* TITLE                                                     */}
      {/* ========================================================= */}

      <div className="text-center mb-5">
        <h2 className="text-lg font-bold">
          Share
        </h2>

        <p className="text-xs opacity-60 mt-1">
          Choose how you want to share this
        </p>
      </div>

      {/* ========================================================= */}
      {/* CHAT LIST                                                  */}
      {/* ========================================================= */}

      <button
        type="button"
        onClick={() => {
          setMessageOpenShare(true);
          setShares(false);
        }}
        className="
          w-full
          flex
          items-center
          gap-3
          p-3
          rounded-xl
          border
          border-gray-200/20
          hover:bg-blue-50
          hover:text-blue-600
          transition
          mb-4
        "
      >
        <div
          className="
            w-11
            h-11
            rounded-full
            bg-blue-100
            text-blue-600
            flex
            items-center
            justify-center
          "
        >
          <MessageCircle size={23} />
        </div>

        <div className="flex-1 text-left">
          <div className="font-semibold text-sm">
            Chat List
          </div>

          <div className="text-xs opacity-60">
            Share with your chats
          </div>
        </div>
      </button>

      {/* ========================================================= */}
      {/* SOCIAL SHARE                                               */}
      {/* ========================================================= */}

      <div className="border-t border-gray-200/20 pt-4">

        <div className="
          grid
          grid-cols-4
          gap-2
          text-center
        ">

          <button
            type="button"
            onClick={() =>
              handleShare("facebook")
            }
            className="
              flex
              flex-col
              items-center
              gap-1
              p-2
              rounded-xl
              hover:bg-blue-50
              hover:text-blue-600
              transition
            "
          >
            <FaFacebook size={25} />

            <span className="text-[11px]">
              Facebook
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              handleShare("whatsapp")
            }
            className="
              flex
              flex-col
              items-center
              gap-1
              p-2
              rounded-xl
              hover:bg-green-50
              hover:text-green-500
              transition
            "
          >
            <FaWhatsapp size={25} />

            <span className="text-[11px]">
              WhatsApp
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              handleShare("twitter")
            }
            className="
              flex
              flex-col
              items-center
              gap-1
              p-2
              rounded-xl
              hover:bg-sky-50
              hover:text-sky-500
              transition
            "
          >
            <FaTwitter size={25} />

            <span className="text-[11px]">
              Twitter
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              handleShare("telegram")
            }
            className="
              flex
              flex-col
              items-center
              gap-1
              p-2
              rounded-xl
              hover:bg-blue-50
              hover:text-blue-400
              transition
            "
          >
            <FaTelegram size={25} />

            <span className="text-[11px]">
              Telegram
            </span>
          </button>

        </div>
      </div>
    </div>
  </div>
)}


{/* ============================================================= */}
{/* SHARE TO CHAT MODAL                                           */}
{/* ============================================================= */}

{messageOpenShare && (
  <div className="
    fixed
    inset-0
    bg-black/70
    z-[60]
    flex
    items-center
    justify-center
    p-4
  ">
    <div
      className="
        bg-[var(--bg-color)]
        text-[var(--text-color)]
        rounded-2xl
        p-5
        w-full
        max-w-md
        max-h-[85vh]
        overflow-hidden
        shadow-2xl
        border
        border-gray-200/20
        flex
        flex-col
      "
    >

      {/* ======================================================= */}
      {/* HEADER                                                   */}
      {/* ======================================================= */}

      <div className="
        flex
        items-center
        justify-between
        mb-4
      ">
        <div>
          <h2 className="font-bold text-lg">
            Share to chat
          </h2>

          <p className="text-xs opacity-60 mt-1">
            Select one or more chats
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setMessageOpenShare(false);
            setSelectedChats([]);
          }}
          className="
            w-8
            h-8
            rounded-full
            bg-gray-800
            text-white
            flex
            items-center
            justify-center
            hover:bg-red-500
            transition
          "
        >
          <X size={17} />
        </button>
      </div>

      {/* ======================================================= */}
      {/* SELECTED COUNT                                          */}
      {/* ======================================================= */}

      <div className="
        flex
        items-center
        justify-between
        mb-3
      ">
        <span className="text-xs opacity-60">
          {selectedChats.length === 0
            ? "No chat selected"
            : `${selectedChats.length} chat${
                selectedChats.length > 1
                  ? "s"
                  : ""
              } selected`}
        </span>

        {selectedChats.length > 0 && (
          <button
            type="button"
            onClick={() =>
              setSelectedChats([])
            }
            className="
              text-xs
              text-red-500
              hover:text-red-600
            "
          >
            Clear
          </button>
        )}
      </div>

      {/* ======================================================= */}
      {/* CHAT LIST                                               */}
      {/* ======================================================= */}

      <div className="
        flex-1
        overflow-y-auto
        space-y-2
        pr-1
        scrollbar scrollbar-thumb-gray-200 scrollbar-track-transparent scrollbar-thin
      ">
        {chats.map((chat) => {

          const isSelected =
            selectedChats.includes(
              chat.id
            );

          const chatUser =
            chat.other_user ||
            chat.other ||
            chat.teacher ||
            chat.student;

          const firstName =
            chatUser?.first_name || "";

          const lastName =
            chatUser?.last_name || "";

          const fullName =
            `${firstName} ${lastName}`
              .trim() ||
            chatUser?.name ||
            chat.name ||
            "Unknown User";

          const avatar =
            chatUser?.profile_image ||
            chatUser?.profile_picture ||
            chatUser?.avatar ||
            chat.image ||
            null;

          return (
            <button
              type="button"
              key={chat.id}
              onClick={() => {
                setSelectedChats((prev) =>
                  prev.includes(chat.id)
                    ? prev.filter(
                        (id) =>
                          id !== chat.id
                      )
                    : [
                        ...prev,
                        chat.id,
                      ]
                );
              }}
              className={`
                w-full
                flex
                items-center
                gap-3
                p-3
                rounded-xl
                border
                text-left
                transition-all
                duration-200
                ${
                  isSelected
                    ? `
                      bg-blue-50
                      dark:bg-blue-900/20
                      border-blue-500
                      shadow-sm
                    `
                    : `
                      border-gray-200/20
                      hover:bg-gray-100/10
                      hover:border-gray-300
                    `
                }
              `}
            >

              {/* ================================================= */}
              {/* AVATAR                                             */}
              {/* ================================================= */}

              {avatar ? (
                <img
                  src={avatar}
                  alt={fullName}
                  className="
                    w-11
                    h-11
                    rounded-full
                    object-cover
                    flex-shrink-0
                  "
                />
              ) : (
                <div className="
                  w-11
                  h-11
                  rounded-full
                  bg-blue-500
                  text-white
                  flex
                  items-center
                  justify-center
                  font-bold
                  flex-shrink-0
                ">
                  {fullName
                    .charAt(0)
                    .toUpperCase()}
                </div>
              )}

              {/* ================================================= */}
              {/* NAME                                               */}
              {/* ================================================= */}

              <div className="flex-1 min-w-0">

                <div
                  className={`
                    font-medium
                    text-sm
                    truncate
                    ${
                      isSelected
                        ? "text-blue-600"
                        : ""
                    }
                  `}
                >
                  {fullName}
                </div>

                <div className="text-[11px] opacity-50 mt-0.5">
                  {chat.type === "group"
                    ? "Group"
                    : "Chat"}
                </div>

              </div>

              {/* ================================================= */}
              {/* SELECT ICON                                       */}
              {/* ================================================= */}

              <div
                className={`
                  w-7
                  h-7
                  rounded-full
                  flex
                  items-center
                  justify-center
                  flex-shrink-0
                  transition-all
                  ${
                    isSelected
                      ? `
                        bg-blue-600
                        text-white
                      `
                      : `
                        border-2
                        border-gray-300
                        text-transparent
                      `
                  }
                `}
              >
                <Check
                  size={16}
                  strokeWidth={3}
                />
              </div>

            </button>
          );
        })}

        {/* ===================================================== */}
        {/* EMPTY CHAT LIST                                       */}
        {/* ===================================================== */}

        {chats.length === 0 && (
          <div className="
            py-10
            text-center
            opacity-50
          ">
            <MessageCircle
              size={35}
              className="mx-auto mb-2"
            />

            <p className="text-sm">
              No chats available
            </p>
          </div>
        )}
      </div>

      {/* ======================================================= */}
      {/* SEND                                                     */}
      {/* ======================================================= */}

      <button
        type="button"
        disabled={
          sending ||
          selectedChats.length === 0
        }
        onClick={async () => {
          try {
            setSending(true);

            for (
              const chatId of selectedChats
            ) {
              await shareToChat(chatId);
            }

            setSelectedChats([]);
            setMessageOpenShare(false);

          } finally {
            setSending(false);
          }
        }}
        className={`
          mt-4
          w-full
          rounded-xl
          py-3
          flex
          items-center
          justify-center
          gap-2
          font-medium
          transition
          ${
            sending ||
            selectedChats.length === 0
              ? `
                bg-gray-400
                cursor-not-allowed
                text-white
              `
              : `
                bg-blue-600
                hover:bg-blue-700
                text-white
              `
          }
        `}
      >
        {sending ? (
          <>
            <svg
              className="
                animate-spin
                h-5
                w-5
              "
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
              />

              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
              />
            </svg>

            Sending...
          </>
        ) : (
          <>
            <Send size={18} />

            Send
            {selectedChats.length > 0 &&
              ` (${selectedChats.length})`}
          </>
        )}
      </button>

      {/* ======================================================= */}
      {/* CANCEL                                                   */}
      {/* ======================================================= */}

      <button
        type="button"
        onClick={() => {
          setMessageOpenShare(false);
          setSelectedChats([]);
        }}
        disabled={sending}
        className="
          mt-2
          w-full
          rounded-xl
          py-2.5
          bg-gray-200
          text-gray-700
          hover:bg-gray-300
          transition
        "
      >
        Cancel
      </button>

    </div>
  </div>
)}

{showUsersPopup && (
  <div 
    className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center"
    onClick={() => setShowUsersPopup(false)}
  >
    <div className="space-y-2 max-h-96 relative overflow-y-auto bg-white p-4 w-80 sm:w-96 mx-autoz-50 rounded-lg pr-2 
    scrollbar scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-100"><h1 className="text-xl font-bold text-black py-3">User Likes</h1>
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" 
  onClick={() =>setShowUsersPopup(false)}class="size-6 absolute right-4 top-2">
  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
</svg>

  {allUsers.map((user) => (
    <Link
      key={user.id}
      to={`/profile/${user.id}`}   // 👈 profile route
      className="flex items-center gap-2 text-sm hover:bg-gray-100 p-2 rounded transition"
      onClick={() => setShowUsersPopup(false)} // close popup on click
    >
      <div
        className={`w-8 h-8 rounded-full  
          ${getColor(user.id)} flex items-center justify-center text-xl font-semibold text-white`}
      >
        {user.id === currentUser?.id
          ? "Y"
          : user.name?.charAt(0).toUpperCase()}
      </div>

      <span className="font-medium">
        {user.id === currentUser?.id ? "You" : user.name}
      </span>
    </Link>
  ))}
</div>
  </div>
)}      
       {notify.message && (
          <Notification
            message={notify.message}
            type={notify.type} // "success" = green, "error" = red
            onClose={() => setNotify({ message: "", type: "" })}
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
                            
                            sending={sendReeling}
                            setSending={setSendReeling}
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
                            messageOpenShare={messageOpenShared}
                            setMessageOpenShare={setMessageOpenShared}
                            openReport={openReport}
                            setOpenReport={setOpenReport}
                            shares={shareds}
                            setShares={setShareds}
                            
                        />
                    )}

    </div>
  );
}
