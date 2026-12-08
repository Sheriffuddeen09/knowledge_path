import { Check, CheckCheck } from "lucide-react";
import { useUserOnlineStatus } from "../online/UseUserOnlineStatus";
import { useState } from "react";
import { useAuth } from "../../layout/AuthProvider";

export default function ChatItem({
  chat,
  authUser,
  activeChat,
  openChat, 
  openUserReels,
  reelUsers
}) {

  const { user } = useAuth();
  
  const other =
  chat?.other_user ??
  chat?.other ??
  (
    chat.teacher_id === user.id
      ? chat.student
      : chat.teacher
  );

  const [showAvatarPreview, setShowAvatarPreview] = useState(false);

  const chatUserId = Number(other?.id);

  const chatReelUserIndex =
    Array.isArray(reelUsers)
      ? reelUsers.findIndex((reelUser) => {
          const reelUserId = Number(
            reelUser?.user?.id ?? reelUser?.user_id
          );

          const reels = Array.isArray(reelUser?.reels)
            ? reelUser.reels
            : [];

          const reelUserIds = reels.map((reel) =>
            Number(reel?.user_id)
          );

          return (
            reelUserId === chatUserId ||
            reelUserIds.includes(chatUserId)
          );
        })
      : -1;

  const chatUserReels =
    chatReelUserIndex >= 0 &&
    Array.isArray(reelUsers?.[chatReelUserIndex]?.reels)
      ? reelUsers[chatReelUserIndex].reels
      : [];

  const hasChatUserReel = chatUserReels.length > 0;

  const hasUnviewedChatUserReel = chatUserReels.some(
    (reel) => reel?.has_viewed !== true
  );


  const isRestrictedMember =
    chat.type === "group" &&
    ["pending", "rejected", "removed", "left"].includes(chat.membership_status);


  const lastMessage = isRestrictedMember ? null : chat.latest_message;

  const blockedByMe = chat.block_info?.blocked_by_me;
  const blockedMe = chat.block_info?.blocked_me;
  const isMine = lastMessage?.sender_id === authUser?.id;

  const { online: isOnline } = useUserOnlineStatus(other?.id || null);
  
     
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
  

    

    // 🕒 FORMAT TIME
   const formatTime = (date) => {

  if (!date) return "";

  const now = new Date();

  const messageDate =
    new Date(date);

  const isToday =
    now.toDateString() ===
    messageDate.toDateString();

  const yesterday =
    new Date();

  yesterday.setDate(
    now.getDate() - 1
  );

  const isYesterday =
    yesterday.toDateString() ===
    messageDate.toDateString();

  // ✅ TODAY → 7:00 AM
  if (isToday) {

    return messageDate
      .toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      })
      .replace(" ", "");
  }

  // ✅ YESTERDAY
  if (isYesterday) {

    return "Yesterday";
  }

  // ✅ SAME WEEK → Monday
  const diffTime =
    now - messageDate;

  const diffDays =
    diffTime /
    (1000 * 60 * 60 * 24);

  if (diffDays < 7) {

    return messageDate
      .toLocaleDateString([], {
        weekday: "long",
      });
  }

  // ✅ OLD → 12/05/2026
  return messageDate
    .toLocaleDateString([], {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
};
  
    // 💬 MESSAGE PREVIEW
    function getMessagePreview(message) {
    if (isRestrictedMember) {
        if (chat.membership_status === "pending") {
            return (
                <p className="text-xs text-green-800 mt-2 inline-flex gap-1 items-center">
                    Waiting for admin approval
                </p>
            );
        }

        if (chat.membership_status === "rejected") {
            return (
                <p className="text-red-800 font-semibold inline-flex text-xs gap-1 items-center">
                    Request rejected
                </p>
            );
        }

        if (chat.membership_status === "left") {
            return (
                <p className="text-xs text-gray-500 flex items-center gap-1">
                    🚪 You left this group
                </p>
            );
        }

        if (chat.membership_status === "removed") {
            return "🚫 You were removed from this group";
        }
    }

    if (!message) return "Start chatting";

    switch (message.type) {
        case "system":
        case "link":
        case "reel":
        case "text":
        case "meeting_invite":
            return message.message || "";

        case "voice":
            return "🎤 Voice Message";

        case "audio":
            return "🎧 Audio";

        case "video":
            return "🎥 Video";

        case "image":
            return "🖼 Photo";

        case "file":
            return "📎 Document";

        default:
            return message.message || "Start chatting";
    }
}

console.log("CHAT:", chat.id);
console.log("LAST MESSAGE:", lastMessage);

    const isRead = chat.latest_message_status === "read";

    const isGroup = chat.type === "group";

     const displayName = isGroup
  ? chat?.name || "Unnamed Group"
  : `${other?.first_name ?? ""} ${other?.last_name ?? ""}`.trim() ||
    `${other?.first_name} ${other?.last_name}`;

const shortDisplayName =
  displayName.length > 20
    ? `${displayName.slice(0, 20)}...`
    : displayName;
    

     const avatarName = isGroup
      ? displayName
      : chat?.other
        ? chat.other.first_name
        : `${other?.first_name ?? ""} ${other?.last_name ?? ""}`.trim() || `${other?.first_name} ${other?.last_name}`;


      const senderName =
      isGroup && !isRestrictedMember
        ? lastMessage?.sender_id === authUser?.id
          ? "You"
          : lastMessage?.sender?.first_name
        : null;

  return (
    <div
     
      className={`flex gap-3 p-4 border-b transition relative
        ${blockedMe ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:border-r-4 border-blue-800 border-b-0"}
        ${activeChat?.id === chat.id ? "border-l-4 border-blue-800 border-b-0" : ""}
      `}
    >
      {/* AVATAR */}
     <div
        onClick={() => {
          if (chatReelUserIndex !== -1 && hasChatUserReel) {
            openUserReels(chatReelUserIndex);
            return;
          }

          setShowAvatarPreview(true);
        }}
        className={`
          relative
          w-12
          h-12
          rounded-full
          overflow-hidden
          flex
          items-center
          justify-center
          font-bold
          text-2xl
          text-white
          cursor-pointer
          border-2

          ${
            hasChatUserReel
              ? hasUnviewedChatUserReel
                ? "border-green-500"
                : "border-[#111827]"
              : "border-transparent"
          }

          ${getColor(avatarName)}
        `}
      >
  {isGroup && chat.image_url ? (
    <img
      src={chat.image_url}
      alt={displayName}
      className="w-full h-full object-cover"
    />
  ) : (
    getInitial(avatarName)
  )}

  {/* ONLINE */}
  {isOnline && (
    <span className="absolute bottom-1 right-1 z-50 w-3 h-3 bg-green-500 border-2 border-white rounded-full" />
  )}

  {/* BLOCK OVERLAY */}
  {blockedMe && (
    <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white">
      🔒
    </div>
  )}
</div>

      {/* RIGHT bg-[var(--bg-color)] text-[var(--text-color)]*/}
      <div className="flex-1 bg-[var(--bg-color)]"  onClick={() => {
        if (blockedMe) return;
        openChat(chat);      
      }}>

        {/* TOP */}
        <div className="flex justify-between items-center">
          <h4 className="font-semibold text-[var(--text-color)]">
            {shortDisplayName}
          </h4>

          <span className="text-xs text-[var(--text-color)]">
            {formatTime(lastMessage?.created_at)}
          </span>
        </div>

        {/* MESSAGE */}
        <div className="flex items-center justify-between mt-2"
         onClick={() => {
        if (blockedMe) return;
              openChat(chat);
            }}>

          <span className="truncate max-w-[200px] text-sm">
            {isRestrictedMember ? (
              <p
                className={`text-sm  ${
                  chat.membership_status === "pending"
                    ? "text-green-700"
                    : chat.membership_status === "rejected"
                    ? "text-red-600"
                    : "text-[var(--text-color)]"
                }`}
              >
                {getMessagePreview(null)}
              </p>
            ) : blockedMe ? (
              <p className="text-[var(--text-color)]">You cannot reply to this conversation</p>
            ) : (
              <p className="text-[var(--text-color)] flex text-xs gap-1">
                {isGroup && senderName && (
                  <span className="capitalize text-[var(--text-color)]">{senderName}:</span>
                )}
                {getMessagePreview(lastMessage)}
              </p>
            )}
          </span>

          {/* STATUS */}
        <div className="inline-flex items-center gap-2">
          {!blockedMe && isMine && !isRestrictedMember && (

            isGroup ? (
              // ✅ GROUP LOGIC
              isRead ? (
                <CheckCheck size={16} className="text-blue-500" />
              ) : isOnline ? (
                <CheckCheck size={16} className="text-gray-400" />
              )  :  (
                <Check size={16} className="text-gray-400" />
              )
            ) : (
              // ✅ PRIVATE CHAT LOGIC
              isRead ? (
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-white text-[10px] ${getColor(
                    chat.latest_message_read_by_name || other?.first_name
                  )}`}
                >
                  {getInitial(chat.latest_message_read_by_name || other?.first_name)}
                </span>
              ) : isOnline ? (
                <CheckCheck size={16} className="text-gray-400" />
              ) : (
                <Check size={16} className="text-gray-400" />
              )
            )
          )}

          {/* ✅ UNREAD COUNT FIX (IMPORTANT) */}
          {!blockedMe &&
            !isRestrictedMember && // 🔥 prevent for pending/rejected/removed
            chat.unread_count > 0 &&
            activeChat?.id !== chat.id && (
              <span className="bg-green-500 text-white text-xs px-2 py-1 rounded-full mt-1 inline-block">
                {chat.unread_count}
              </span>
          )}
        </div>
        </div>

        {/* BLOCK LABELS */}
        {blockedByMe && (
          <span className="mt-2 inline-block text-xs bg-red-200 text-red-800 px-2 py-0.5 rounded">
            You blocked this user
          </span>
        )}

        {blockedMe && (
          <span className="mt-2 inline-block text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded">
            {other?.first_name} blocked you
          </span>
        )}
      </div>

      {showAvatarPreview && (
  <div
    className="fixed inset-0 z-[999] bg-black/80 flex items-center justify-center"
    onClick={() => setShowAvatarPreview(false)}
  >
    <div
      className="relative"
      onClick={(e) => e.stopPropagation()} // prevent close when clicking image
    >
      {isGroup && chat.image_url ? (
        <img
          src={chat.image_url}
          alt={displayName}
          className="w-72 h-64 sm:w-80 sm:h-80 object-cover rounded-xl shadow-2xl"
        />
      ) : (
        <div
          className={`w-64 h-72 sm:w-80 sm:h-80 flex items-center justify-center font-bold rounded-full text-white text-[180px] ${getColor(
            avatarName
          )}`}
        >
          {getInitial(avatarName)}
        </div>
      )}

     
    </div>
  </div>
)}
    </div>
  );
}