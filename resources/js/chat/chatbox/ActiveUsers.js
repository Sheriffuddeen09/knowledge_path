import { useState, useEffect, useMemo } from "react";
import { Copy,  Shield, Flag, UserCircle, MessageCircleHeart, Search, Group, GroupIcon, Link2Icon, Settings, TimerReset, LinkIcon } from "lucide-react";
import { useAuth } from "../../layout/AuthProvider";
import { useNavigate } from "react-router-dom";
import { Link } from "react-router-dom";
import BlockButton from "../chatcomponent/Block";
import { ReportModal } from "../chatcomponent/ReportModal";
import api from "../../Api/axios";
import CreateGroupModal from "./CreateGroupModal";
import GroupSearch from "./GroupSearch";
import AddMemberModal from "./AddMemberModal";
import RemoveMemberModal from "./RemoveMemberModal";
import GroupMembersManager from "./GroupMemberManager";
import GroupSettingsModal from "./GroupSetting";
import InviteViaLinkModal from "./InviteViaLinkModal";
import PendingMembersModal from "./PendingMember";
import { ReportGroupModal } from "./ReportGroupModal";
import ExitGroupModal from "./ExistGroupModal";
import DeleteGroupModal from "./DeleteGroupModal";
import DisappearingMessagesModal from "./DisappearingMessagesModal";
import EncryptionModal from "./EncryptionModal";
import ClearChatModal from "../chatcomponent/ClearModal";
import DeleteChatModal from "./DeleteChatModal";
import GenerateLinkCall from "./GenerateLinkCall";


export default function ActiveUsers({
  activeChat,
  setActiveChat,
  setChats,
  chats,
  openChat, 
  setMessages,
  onHeaderClick,
  uiMode, setShowAvatarPreview, getColor, getInitial, avatarName, isGroup, displayName, setShowMeetingModal, showMeetingModal,
  incomingCall, setIncomingCall, setCallMode, setForwardMessage, openUserReels, activeChatReelUserIndex, 
  hasActiveChatReel, hasUnviewedActiveChatReel
}) {

  const [copiedField, setCopiedField] = useState(null);
  const [animate, setAnimate] = useState(false);

  const [showBlockModal, setShowBlockModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showReportGroupModal, setShowReportGroupModal] = useState(false);

  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const [clearMessage, setClearMessage] = useState(false);
  
  const [generatedMeeting, setGeneratedMeeting] = useState(null);
  const [selectedExpiry, setSelectedExpiry] = useState("1h");

  const blockedMe = activeChat?.block_info?.blocked_me;


  const navigate = useNavigate();
  const {user: authUser} = useAuth()
  const user = activeChat?.other_user ??
      activeChat?.other ?? 
      (
        activeChat?.teacher_id === authUser?.id
          ? activeChat?.student
          : activeChat?.teacher
      )

  const [showModal, setShowModal] = useState(false);
  const [users, setUsers] = useState([]) 
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [showGroupSearchModal, setShowGroupSearchModal] = useState(false);

  const [showRemoveModal, setShowRemoveModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false)
  const [showGroupMemberModal, setShowGroupMemberModal] = useState(false);

  const [showInviteModal, setShowInviteModal] = useState(false);

  const [showPending, setShowPending] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [pending, setPending] = useState([]);
  const [showExitModal, setShowExitModal] = useState(false);
  const [showGroupDeleteModal, setGroupShowDeleteModal] = useState(false)
  const [showChatDeleteModal, setChatShowDeleteModal] = useState(false)

  const [showDisappear, setShowDisappear] = useState(false);
  const [encryption, setEncryption] = useState(false);

  const isAdmin = activeChat?.my_role === "admin";



 useEffect(() => {
  if (!isAdmin || !activeChat?.id) return;

  const fetchCount = async () => {
    try {
      const res = await api.get(
        `/api/groups/${activeChat.id}/pending-count`
      );

      setPendingCount(res.data.count);
    } catch (err) {
      console.error(err);
    }
  };

  fetchCount();
}, [activeChat?.id, isAdmin]);



      useEffect(() => {
        fetchUsers();
      }, []);

  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await api.get("/api/users"); // 🔥 your endpoint
      setUsers(res.data);
    } catch (err) {
      console.error(err);
    }
    finally{
      setLoadingUsers(false)
    }
  };


 
  useEffect(() => {
    setAnimate(false);
    const t = setTimeout(() => setAnimate(true), 50);
    return () => clearTimeout(t);
  }, [activeChat]);

  const copyToClipboard = (value, field) => {
    if (!value) return;
    navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1500);
  };

  
   

  const [showMembers, setShowMembers] = useState(false);

  


    
    

    const members = activeChat?.members || [];

    const sortedMembers = [...members].sort((a, b) => {
      const aIsAdmin = a.pivot?.role === "admin";
      const bIsAdmin = b.pivot?.role === "admin";

      if (aIsAdmin && !bIsAdmin) return -1;
      if (!aIsAdmin && bIsAdmin) return 1;
      return 0;
    });

    const visibleMembers = sortedMembers.slice(0, 2);
    const extraCount = members.length - 2;

  


  const filteredSearch = useMemo(() => {

  const privateChats = chats.filter(chat => {
    if (chat.is_group) return false;

    const other =
      chat.other_user ??
      (
        chat.teacher || chat.student
          ? (chat.teacher_id === authUser.id
              ? chat.student
              : chat.teacher)
          : null
      );

    return !!other;
  });

  if (!searchTerm) {
    return privateChats;
  }

  return privateChats.filter(chat => {

    const other =
      chat.other_user ??
      (
        chat.teacher || chat.student
          ? (chat.teacher_id === authUser.id
              ? chat.student
              : chat.teacher)
          : null
      );

    const name =
      `${other?.first_name ?? ""} ${other?.last_name ?? ""}`
        .trim()
        .toLowerCase();

    return name.includes(searchTerm.toLowerCase());

  });

}, [searchTerm, chats, authUser.id]);

  return (
    <div
      className={`h-full flex flex-col  border rounded-xl bg-[var(--bg-color)] transition-all duration-500 ease-in-out ${
        animate ? "opacity-100 translate-x-0" : "opacity-0 translate-x-5"
      }`}
    >

      {/* HEADER */}
      <div className="flex flex-row justify-between px-3 py-5 items-center shadow-md ">
         {uiMode !== 'full' &&
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" 
          stroke="currentColor" class="size-6 cursor-pointer text-[var(--text-color)]" onClick={onHeaderClick}>
          <path stroke-linecap="round" stroke-linejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
        </svg>
          }

      {isGroup  ?  (
         <div className="font-bold flex items-center gap-2 text-[var(--text-color)] text-xl ">

          <Group size={30} /> Group's Info
        </div> 
      ) :  (
         <div className="font-bold flex items-center gap-2 text-[var(--text-color)] text-xl ">

          <UserCircle size={24} /> User's Profile
        </div> 
      ) }
      </div>
     

      {/* PROFILE */}
     <div className="flex flex-col items-center p-4 border-b bg-[var(--bg-color)] transition-all duration-300">

       <div
          onClick={(e) => {
            e.stopPropagation();

            if (
              !isGroup &&
              activeChatReelUserIndex !== -1 &&
              hasActiveChatReel
            ) {
              openUserReels(activeChatReelUserIndex);
              return;
            }

            setShowAvatarPreview(true);
          }}
          className={`
            w-24
            h-24
            rounded-full
            mb-3
            shadow-md
            hover:scale-105
            transition
            cursor-pointer
            flex
            items-center
            justify-center
            font-bold
            text-[60px]
            text-white
            border-4

            ${
              !isGroup && hasActiveChatReel
                ? hasUnviewedActiveChatReel
                  ? "border-green-500"
                  : "border-[#111827]"
                : "border-transparent"
            }

            ${getColor(avatarName)}
          `}
        >
          {isGroup && activeChat?.image_url ? (
            <img
              src={activeChat.image_url}
              className="w-full h-full object-cover rounded-full"
              alt=""
            />
          ) : (
            getInitial(avatarName)
          )}
        </div>

        <h2 className="font-semibold text-lg flex gap-2 items-center text-[var(--text-color)]">
          {displayName}
        </h2>

         {isGroup && (
      <div className="flex items-center gap-2 mt-1 flex-wrap">

        {visibleMembers.map((member) => {
          const isMe = member.id === authUser?.id;
          const isAdmin = member.pivot?.role === "admin";

          return (
            <div key={member.id} className="inline-flex items-center gap-1">

              {/* AVATAR */}
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold ${getColor(
                  member.first_name
                )}`}
              >
                {getInitial(member.first_name)}
              </div>

              {/* NAME */}
              <h2 className="text-sm font-semibold text-[var(--text-color)]">
                {isMe ? "You" : member.first_name}
              </h2>

              {/* ADMIN TAG */}
              {isAdmin && (
                <span className="text-[10px] bg-yellow-200 text-yellow-800 px-1 rounded">
                  admin
                </span>
              )}
            </div>
          );
        })}

    {/* MORE BUTTON */}
    {extraCount > 0 && (
      <div
        onClick={() => setShowMembers(true)}
        className="text-xs bg-gray-200 px-2 py-0.5 rounded-full cursor-pointer"
      >
        +{extraCount}
      </div>
    )}
  </div>
)}

        {isGroup && (
            <p className="text-xs text-gray-500">
              {activeChat.members_count || activeChat.members?.length || activeChat.users_count || activeChat.users?.length || 0} members
            </p>
          )}

          {isAdmin && pendingCount > 0 && (
            <button
              onClick={() => setShowPending(true)}
              className="text-blue-600 text-sm"
            >
              Pending Members ({pendingCount})
            </button>
          )}
        {!isGroup && (
          <>
        {user.email && (
          <div className="flex justify-between items-center group  text-[var(--text-color)] text-sm">
            <div className="flex items-center gap-2">
              <span>{user.email}</span>
              <Copy
                size={14}
                className="cursor-pointer opacity-50 group-hover:opacity-100 transition"
                onClick={() => copyToClipboard(user.email, "email")}
              />
            </div>
          </div>
        )}
        </>
      )}
      </div>
          {/* Disappearing Message  hover*/}

      {/* ACTIONS */}
      {
        !isGroup &&
      <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-green-500 scrollbar-track-transparent pt-2 pb-2 space-y-0 text-[var(--text-color)] font-semibold border-b-2">

        <Link to={`/profile/${user.id}`}>
        <ActionButton icon={<UserCircle size={24} />} label="View Profile" />
        </Link>
        
      <div className="relative flex flex-co border-b">

        {/* BUTTON */}
        <button
          onClick={() => setShowDisappear(true)}
          className="w-full flex items-center justify-between py-3 hover:bg-gray-900 hover:text-white 
          lg:px-6 px-6 md:px-10"
        >

          <div className="inline-flex gap-5 items-center">
            <TimerReset size={24} />
          <div className="-translate-y-0.5">
            <p className="font-medium text-left">
              Disappearing Messages
            </p>

            <p className="text-[11px] text-left">

              {activeChat?.disappearing_mode === "24h" &&
                "24 hours"}

              {activeChat?.disappearing_mode === "7d" &&
                "7 days"}

              {activeChat?.disappearing_mode === "90d" &&
                "90 days"}

              {(!activeChat?.disappearing_mode ||
                activeChat?.disappearing_mode === "off") &&
                "Off"}

            </p>
          </div>
          </div>

          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth="1.5"
            stroke="currentColor"
            className="w-6 h-6"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m9 5 7 7-7 7"
            />
          </svg>
        </button>
        
    </div>
        
        
        <ActionButton icon={<MessageCircleHeart size={24} />} 
         onClick={() => setShowModal(true)}
         label="New Group Chat" />

        <ActionButton icon={<LinkIcon size={24} />} 
          onClick={() =>
              setShowMeetingModal(true)
            }
         label="Group Call Link" />


        <ActionButton
          icon={<Shield size={24} />}
          label="Encryption"
          onClick={() => setEncryption(true)}
        />

        {
            !activeChat?.block_info?.blocked ? 
        <ActionButton
          icon={<Shield size={24} />}
          label="Block User"
          onClick={() => setShowBlockModal(true)}
        />
        :
        <ActionButton
          icon={<Shield size={24} />}
          label="Unblock User"
          onClick={() => setShowBlockModal(true)}
        />
          }

          <ActionButton
          icon={<Flag size={24} />}
          label= "Clear Message"
          onClick={() => setClearMessage(true)}
        />

        <ActionButton
          icon={<Flag size={24} />}
          label="Report User"
          onClick={() => setShowReportModal(true)}
        />

        <ActionButton
        icon={<Search size={24} />}
        label="Search"
        onClick={() => setShowSearchModal(true)}
      />

       {
    blockedMe && (   
    <ActionButton
      icon={
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.5"
          stroke="currentColor"
          className="size-5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6 7.5h12m-10.5 3v6m3-6v6m3-6v6M4.5 7.5h15m-1.5 0-.832 11.648A2.25 2.25 0 0 1 14.924 21H9.076a2.25 2.25 0 0 1-2.244-1.852L6 7.5m3-3h6a1.5 1.5 0 0 1 1.5 1.5v1.5h-9V6A1.5 1.5 0 0 1 9 4.5Z"
          />
        </svg>
      }
      label="Delete Chat"
      onClick={() => setChatShowDeleteModal(true)}
    />
    )}
      </div>
      }


      {
        isGroup &&
      <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-400 pb-2 space-y-0 text-[var(--text-color)] font-semibold border-b-2">

      <ActionButton
        icon={<Link2Icon size={24} />}
        label="Invite Via Link"
        onClick={() => setShowInviteModal(true)}
      />
        
      
      
      {isAdmin && (
      <div className="relative flex flex-co border-b">

        <button
          onClick={() => setShowDisappear(true)}
          className="w-full flex items-center justify-between py-3 hover:bg-gray-900 hover:text-white lg:px-6 px-6 md:px-10"
        >
          <div className="inline-flex gap-2 items-center">
            <TimerReset size={24} />
          <div className="-translate-y-0.5">
            <p className="font-medium text-left">
              Disappearing Messages
            </p>
            <p className="text-[11px] text-left">
              {activeChat?.disappearing_mode === "24h" &&
                "24 hours"}
              {activeChat?.disappearing_mode === "7d" &&
                "7 days"}
              {activeChat?.disappearing_mode === "90d" &&
                "90 days"}
              {(!activeChat?.disappearing_mode ||
                activeChat?.disappearing_mode === "off") &&
                "Off"}
            </p>
          </div>
          </div>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth="1.5"
            stroke="currentColor"
            className="w-6 h-6 text-[var(--text-color)]"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m9 5 7 7-7 7"
            />
          </svg>
        </button>
      </div>
        )}
        

        {isAdmin && (
          <>
          <ActionButton
            icon={<Settings size={24} />}
            label="Group Setting"
            onClick={() => setShowSettings(true)}
          />

           <ActionButton icon={<LinkIcon size={24} />} 
              onClick={() =>
              setShowMeetingModal(true)
            }
              label="Group Call Link" />
            </>
        )}



        <ActionButton
          icon={<MessageCircleHeart size={24} />}
          label="Add New Member"
          onClick={() => setShowAddModal(true)}
        />

         {isAdmin && (
          <ActionButton
            icon={<Shield size={24} />}
            label="Remove Member"
            onClick={() => setShowRemoveModal(true)}
          />
        )}

        {isAdmin && (
        <ActionButton
          icon={<GroupIcon size={24} />}
          label="Group Permissions"
          onClick={() => setShowGroupMemberModal(true)}
        />
        )}
      

        <ActionButton
          icon={<Flag size={24} />}
          label= "Clear Message"
          onClick={() => setClearMessage(true)}
        />


        {!isAdmin && (  
        <ActionButton
          icon={<Flag size={24} />}
          label="Report Group"
          onClick={() => setShowReportGroupModal(true)}
        />
          )}

        <ActionButton
        icon={<Search size={24} />}
        label="Search"
        onClick={() => setShowGroupSearchModal(true)}
      />

      <ActionButton
        icon={<Search size={24} />}
        label="Exit Group"
        onClick={() => setShowExitModal(true)} // ✅ FIX
      />
  
      
    <ActionButton
      icon={
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.5"
          stroke="currentColor"
          className="size-5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6 7.5h12m-10.5 3v6m3-6v6m3-6v6M4.5 7.5h15m-1.5 0-.832 11.648A2.25 2.25 0 0 1 14.924 21H9.076a2.25 2.25 0 0 1-2.244-1.852L6 7.5m3-3h6a1.5 1.5 0 0 1 1.5 1.5v1.5h-9V6A1.5 1.5 0 0 1 9 4.5Z"
          />
        </svg>
      }
      label="Delete Group"
      onClick={() => setGroupShowDeleteModal(true)}
    />
      
 </div>
      }


      {/* COPY FEEDBACK */}
      {copiedField && (
        <div className="text-center bg-green-600 p-2 text-white text-sm rounded animate-fadeIn">
          Copied {copiedField} ✔
        </div>
      )}


      <EncryptionModal
      open={encryption}
      onClose={() => setEncryption(false)}
      chatId={activeChat?.id}
      activeChat={activeChat}
    />
      

    {showGroupMemberModal && (
      <GroupMembersManager
        chat={activeChat}
        members={members}
        allUsers={users}
        currentUserId={authUser.id}
        getColor={getColor}
        getInitial={getInitial}
        onClose={() => setShowGroupMemberModal(false)}
        setActiveChat={setActiveChat}
      />
    )}

    <PendingMembersModal
      chat={activeChat}
      isOpen={showPending}
      onClose={() => setShowPending(false)}
      authUser={authUser}
      pending={pending}
      setPending={setPending}
    />
      {showBlockModal && (
  <ModalOverlay onClose={() => setShowBlockModal(false)}>

    <div className="bg-white w-full max-w-sm p-6 rounded-xl shadow-lg animate-scaleIn">

      <h2 className="text-lg font-semibold mb-2 text-[var(--text-color)] p-2 text-center">
        Block User's {user.first_name}
      </h2>

      <p className="text-sm text-gray-800 text-center mb-5">
        {
            !activeChat?.block_info?.blocked ? 
            <span>
              This person won't be able to message or call you, and
              They will know you have block them. 
            </span>
            : <span>
                Are you sure you want to  unblock this user?
            </span>
          } 
      </p>

      <div className="flex justify-end gap-3">

        <button
          onClick={() => setShowBlockModal(false)}
          className="px-4 py-2 font-bold text-sm hover:text-green-700 rounded-lg text-green-800 transition"
        >
          Cancel
        </button>

        {/* ✅ YOUR REAL LOGIC */}
        <BlockButton
          activeChat={activeChat}
          authUser={authUser}
          chatPartner={user}
          setActiveChat={setActiveChat}
          setChats={setChats}
        />

      </div>

    </div>

  </ModalOverlay>
)}


      {showGroupDeleteModal && (
        <ModalOverlay onClose={() => setGroupShowDeleteModal(false)}>
          <DeleteGroupModal
            chat={activeChat}
            onClose={() => setGroupShowDeleteModal(false)}
            setChats={setChats}
            setActiveChat={setActiveChat}
          />
        </ModalOverlay>
      )}

       {showChatDeleteModal && (
        <ModalOverlay onClose={() => setChatShowDeleteModal(false)}>
          <DeleteChatModal
            chat={activeChat}
            onClose={() => setChatShowDeleteModal(false)}
            setChats={setChats}
            setActiveChat={setActiveChat}
          />
        </ModalOverlay>
      )}

      {showRemoveModal && (
        <RemoveMemberModal
          chat={activeChat}
          currentUserId={activeChat.id}
          onClose={() => setShowRemoveModal(false)}
          setActiveChat={setActiveChat}
        />
      )}


      {showAddModal && (
        <AddMemberModal
            setActiveChat={setActiveChat}
            chat={{
                ...activeChat,
                all_chats: chats
              }}
              onClose={() =>
                setShowAddModal(false)
              }
        />
      )}

      {showSettings && (
      <GroupSettingsModal
        chat={activeChat}
        setChat={setActiveChat}
        setShowModal={setShowSettings}
      />
    )}

    

      {/* 🔥 MODAL */}
      {showInviteModal && (
        <InviteViaLinkModal
          chat={activeChat}
          onClose={() => setShowInviteModal(false)}
        />
      )}

  {showMembers && (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-4 w-80 max-h-[400px] overflow-y-auto">
      
      <h3 className="font-bold mb-3">Group Members</h3>

      {members.map((member) => (
        <div
          key={member.id}
          onClick={() => navigate(`/profile/${member.id}`)}
          className="flex items-center gap-3 py-2 border-b cursor-pointer hover:bg-gray-900 hover:text-white rounded px-2">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold ${getColor(
              member.first_name
            )}`}>
            {getInitial(member.first_name)}
          </div>

          <span className="text-sm">
            {member.first_name} {member.last_name}
          </span>
          </div>
          ))}

        <button
          onClick={() => setShowMembers(false)}
        className="mt-4 w-full bg-gray-200 py-2 rounded">
        Close
        </button>
    </div>
  </div>
)}


{showDisappear && (
  <DisappearingMessagesModal
    chat={activeChat}
    onClose={() =>
      setShowDisappear(false)
    }
    onUpdated={(mode) => {

      setActiveChat(prev => ({
        ...prev,
        disappearing_mode: mode,
      }));

      setShowDisappear(false);
    }}
  />
)}

{showReportModal && (
  <ModalOverlay onClose={() => setShowReportModal(false)}>

    <ReportModal
      chat={activeChat}
      onClose={() => setShowReportModal(false)}
    />

  </ModalOverlay>
)}


{showReportGroupModal && (
  <ModalOverlay onClose={() => setShowReportGroupModal(false)}>

    <ReportGroupModal
      chat={activeChat}
      onClose={() => setShowReportGroupModal(false)}
    />

  </ModalOverlay>
)}

  {showExitModal && (
    <ExitGroupModal
      chat={activeChat}
      onClose={() => setShowExitModal(false)}
    />
  )}


{showModal && (
        <CreateGroupModal
          chats={chats}
          onClose={() => setShowModal(false)}
          loadingUsers={loadingUsers}
          setChats={setChats}
          setActiveChat={setActiveChat}
        />
      )}


{showSearchModal && (
  <ModalOverlay onClose={() => setShowSearchModal(false)}>

    <div className="bg-white w-full flex-1 h-full text-[var(--text-color)] rounded-xl shadow-lg animate-scaleIn">

      {/* HEADER */}
      <div className="p-4 border-b flex justify-between items-center">
        <h2 className="font-semibold text-lg">Search Chat</h2>
        <button onClick={() => setShowSearchModal(false)}>✕</button>
      </div>

      {/* INPUT */}
      <div className="p-3 border-b">
        <input
          type="text"
          placeholder="Search user..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* RESULT LIST */}
      <div className="max-h-80 overflow-y-auto">

        {filteredSearch.length === 0 ? (
          <p className="text-center text-gray-400 p-5">
            No users found
          </p>
        ) : (
          filteredSearch.map(chat => {
            const user = chat.other_user ??
            (
              chat.teacher_id === authUser.id
                ? chat.student
                : chat.teacher
            );

            return (
              <div
                key={chat.id}
                onClick={() => {
                  setShowSearchModal(false);
                  openChat(chat); // 🔥 OPEN CHAT
                }}
                className="flex items-center gap-3 p-3 cursor-pointer hover:bg-gray-900 hover:text-white transition"
              >

                {/* AVATAR */}
                <div
                  className={`w-10 h-10 rounded-full text-white flex items-center justify-center font-semibold ${getColor(
                    user?.first_name
                  )}`}
                >
                  {getInitial(user?.first_name)}
                </div>

                {/* NAME */}
                <div>
                  <p className="font-medium">
                    {user?.first_name} {user?.last_name}
                  </p>
                </div>
                  
              </div>
            );
          })
        )}

      </div>

    </div>

  </ModalOverlay>
)}
   
 {clearMessage && (
        <ClearChatModal
          chatId={activeChat?.id}
          onClose={() => setClearMessage(false)}
          onCleared={() => setMessages([])}
        />
      )}
     
       <GenerateLinkCall
         incomingCall={incomingCall} setIncomingCall={setIncomingCall}
         showMeetingModal={showMeetingModal} setShowMeetingModal={setShowMeetingModal}
         generatedMeeting={generatedMeeting} setGeneratedMeeting={setGeneratedMeeting}
         selectedExpiry={selectedExpiry} setSelectedExpiry={setSelectedExpiry}
         setForwardMessage={setForwardMessage} setCallMode={setCallMode}
     
         />

{showGroupSearchModal && (
  <ModalOverlay onClose={() => setShowGroupSearchModal(false)}>
      <GroupSearch
        members={members}
        openChat={openChat}
        getColor={getColor}
        getInitial={getInitial}
        showMemberSearchModal={showGroupSearchModal} 
        setShowMemberSearchModal={setShowGroupSearchModal}

      />
</ModalOverlay>

)}

 </div>
  );
}

/* 🔥 REUSABLE BUTTON */
function ActionButton({ icon, label, onClick, danger, warning }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-4 w-full py-3 lg:px-6 px-6 md:px-10 transition-all duration-200 transform active:scale-95
        ${
          danger
            ? "text-red-600 hover:bg-red-100"
            : warning
            ? "text-yellow-600 hover:bg-yellow-100"
            : "hover:bg-gray-900 hover:text-white"
        }`}
    >
      {icon}
      {label}
    </button>
  );
}


function ModalOverlay({ children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">

      {/* BACKDROP */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/40 animate-fadeIn"
      />

      {/* CONTENT */}
      <div className="relative z-10">
        {children}
      </div>

    </div>
  );
}