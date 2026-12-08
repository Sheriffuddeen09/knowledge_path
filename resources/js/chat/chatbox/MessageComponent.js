
import { useEffect, useState } from "react";
import { useAuth } from "../../layout/AuthProvider";
import DeleteModal from "../chatcomponent/DeleteModal";
import EditModal from "../chatcomponent/EditModal";
import { ReportModal } from "../chatcomponent/ReportModal";
import api from "../../Api/axios";
import { ForwardModalLargeScreen } from "../chatcomponent/ForwardModalLargeScreen";
import { decryptMessage } from "../../utils/encryption";


export default function MessageComponent({
  showMenu,
  showMore,
  setShowMore,
  togglePin,
  msg,
  setMessages,
  activeChat,
  selectedMessages,
  openChat,
  setSelectedMessages,
  chats, setChats, setActiveChat,
  searchMode, searchQuery, setSearchMode, forwardMessage, messages,loadingChats, handleSendMeeting,
  setSearchQuery, setForwardMessage, menuPosition, activeMenuId, setActiveMenuId, setMenuPosition,
  messagesCacheRef, setMessagesMap, setShowList, setMobileView, isLargeScreen
}) {
  const { user } = useAuth();
  const isMine = msg.sender_id === user.id;
  const [toast, setToast] = useState(false)

  const [showPinDuration, setShowPinDuration] = useState(false);
const [pinningMessage, setPinningMessage] = useState(null);
  const [loading, setLoading] = useState(false);
   const [pinLoading, setPinLoading] = useState(false);
 
  
  const openPinDuration = (message) => {
  if (message.is_pinned) {
    togglePin(message);
    return;
  }

  setPinningMessage(message);
  setShowPinDuration(true);
};

const confirmPin = async (days) => {
    if (!pinningMessage || pinLoading) return;

    setPinLoading(true);

    try {
        await api.put("/api/messages/pin", {
            message_id: pinningMessage.id,
            days,
        });

        setMessages((prev) =>
            prev.map((m) =>
                Number(m.id) === Number(pinningMessage.id)
                    ? {
                          ...m,
                          is_pinned: true,
                          pin_expires_at: new Date(
                              Date.now() +
                                  days * 24 * 60 * 60 * 1000
                          ).toISOString(),
                      }
                    : m
            )
        );

        setShowPinDuration(false);
        setPinningMessage(null);
    } catch (err) {
        console.error("Pin error:", err);
    } finally {
        setPinLoading(false);
    }
};
      const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // ================= STATES =================
  const [copied, setCopied] = useState(false);

  const [openDelete, setOpenDelete] = useState(false);
  const [editingMessage, setEditingMessage] = useState(null);
  const [reportMessage, setReportMessage] = useState(false);
  


const [groups, setGroups] = useState([]);
const [loadingGroups, setLoadingGroups] = useState(true);

useEffect(() => {
  const fetchGroups = async () => {
    try {
      setLoadingGroups(true);

      const res = await api.get("/api/groups");

      setGroups(res.data);
    } catch (err) {
      console.log(err);
    } finally {
      setLoadingGroups(false);
    }
  };

  fetchGroups();
}, []);

  const forwardMessages = async (
  messageIds,
  receiverTargets
) => {
  try {
    setLoading(true);

    const targetsArray = Array.isArray(receiverTargets)
      ? receiverTargets
      : [];

    const payload = {
      message_ids: messageIds,

      targets: targetsArray.map((t) => {
        if (typeof t === "object" && t !== null) {
          return {
            id: Number(t.id),
            type: t.type || t.__type || "user",
          };
        }

        const [type, id] = String(t).split("-");

        return {
          id: Number(id),
          type,
        };
      }),
    };

    console.log("FORWARD PAYLOAD:", payload);

    const res = await api.post(
      "/api/messages/forward-multiple",
      payload
    );

    console.log("FORWARD SUCCESS:", res.data);

    const chatId = res.data?.chat_id;

    if (!chatId) {
      throw new Error("No chat_id returned");
    }

    const chatsRes = await api.get("/api/chats");

    const allChats = Array.isArray(chatsRes.data)
      ? chatsRes.data
      : [];

    setChats(allChats);

    const targetChat = allChats.find(
      (chat) => Number(chat.id) === Number(chatId)
    );

    if (!targetChat) {
      throw new Error("Target chat not found");
    }

    delete messagesCacheRef.current[chatId];

    setMessagesMap((prev) => {
      const updated = { ...prev };

      delete updated[chatId];

      return updated;
    });
 
    setForwardMessage({
      open: false,
      messages: [],
    });

    setSelectedMessages([]);
 
    await openChat(
      targetChat,
      true,
      true
    );

    setToast("Messages forwarded");

  } catch (err) {
    console.error(
      "FORWARD ERROR:",
      err.response?.data || err
    );

    setToast("Failed to forward messages");

  } finally {
    setLoading(false);
  }
};


  const handleCopy = async () => {
    await navigator.clipboard.writeText(msg.message || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  // ================= DELETE =================
  const handleDeletePop = () => {
    setActiveMenuId(null)
    setOpenDelete(true);
  };


  const handleDownload  = async (type, message) => {
  try {
    const token = localStorage.getItem("token");

    const res = await fetch(
      `http://127.0.0.1:8000/api/messages/download/${type}/${message.id}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) throw new Error("Download failed");

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;

    const extMap = {
      video: "mp4",
      image: "jpg",
      audio: "mp3",
      document: "pdf",
    };

    link.download = `${message.id}.${extMap[type]}`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    showToast(`${type} downloading...`, "success");
  } catch (err) {
    console.error(err);
    showToast(`Failed to download ${type}`, "error");
  }
};

  // ================= ACTIONS =================

  const status = (msg.status || "").toLowerCase().trim();
  

  const getMediaUrl = (msg) => {
  // 1. Laravel normalized files array (BEST CASE)
  if (msg?.files?.length > 0) {
    return msg.files[0]?.file_url || null;
  }

  // 2. direct file string
  if (msg?.file) {
    if (msg.file.startsWith("http")) return msg.file;
    return `http://127.0.0.1:8000/storage/${msg.file}`;
  }

  return null;
};

  const actions = [

  // COPY TEXT
  {
    label: copied ? "Copied ✓" : "Copy Text",
    show:
      msg.type === "text" ||
      (
        ["image", "video", "audio", "file"].includes(msg.type) &&
        msg.message
      ),
    onClick: () => {
      handleCopy(msg.message);
      setActiveMenuId(null);
    },
  },

  // COPY MEDIA LINK
  {
  label: "Copy Link",
  show: ["image", "video", "audio", "file"].includes(msg.type),

  onClick: async () => {
    try {
      const url = getMediaUrl(msg);

      if (!url) {
        showToast("No media link found", "error");
        return;
      }

      await navigator.clipboard.writeText(url);

      showToast("Link copied", "success");
    } catch (err) {
      showToast("Failed to copy link", "error");
    }

    setActiveMenuId(null);
  },
},
  // DOWNLOAD IMAGE
  {
    label: "Download Image",
    show: msg.type === "image" && !isMine,
    onClick: () => {
      handleDownload();
      setActiveMenuId(null);
    },
  },

  // DOWNLOAD VIDEO
  {
    label: "Download Video",
    show: msg.type === "video" && !isMine,
    onClick: () => {
      handleDownload();
      setActiveMenuId(null);
    },
  },

  // DOWNLOAD AUDIO
  {
    label: "Download Audio",
    show: msg.type === "audio" && !isMine,
    onClick: () => {
      handleDownload();
      setActiveMenuId(null);
    },
  },

  // DOWNLOAD DOCUMENT
  {
    label: "Download Document",
    show: msg.type === "file" && !isMine,
    onClick: () => {
      handleDownload();
      setActiveMenuId(null);
    },
  },

  {
  label: "Edit",
  show:
  isMine &&
  status !== "read" && msg.type === "text",
  onClick: (m) => {
    setEditingMessage(m);
    setActiveMenuId(null)
  },
},
  {
    label: "Delete",
    show: true,
    onClick: () => {handleDeletePop(); setActiveMenuId(null)},
  },

  {
    label: "Forward",
    show: true,
    onClick: (m) => {
  const safeMsg = m || msg;

  let messagesToForward = [];

  if (selectedMessages.length > 0) {
    messagesToForward = messages.filter(x =>
      selectedMessages.includes(x.id)
    );
  } else if (safeMsg) {
    messagesToForward = [safeMsg];
  }

  setForwardMessage({
    open: true,
    messages: messagesToForward.filter(Boolean)
  });

  setSelectedMessages([])
}
  },
  {
  label: msg.is_pinned ? "Unpin" : "Pin",
  show: isMine,
  onClick: () => {
    openPinDuration(msg);
    setActiveMenuId(null);
  },
},
  
  {
    label: "Report",
    show: !isMine,
    onClick: () => setReportMessage(true),
  },

].filter(a => a.show);



  const mainActions = actions.slice(0, 5);
  const moreActions = actions.slice(5);


  return (
  <>
 <div className="fixed w-[600px] top-20 lg:block hidden">
   {searchMode && (
  <div className="flex items-center gap-2 p-2 border-b">

    <button onClick={() => {
      setSearchMode(false);
      setSearchQuery("");
    }}>
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
        <path stroke-linecap="round" stroke-linejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
      </svg>

    </button>

    <input
      value={searchQuery}
      onChange={(e) => setSearchQuery(e.target.value)}
      placeholder="Search..."
      className="flex-1 px-3 py-2 border rounded-lg shadow"
    />

  </div>
)}

<div>
</div>

   

</div>

    <div className="lg:block hidden">

    {showMenu && menuPosition && activeMenuId === msg.id && (
      <div
        className="fixed inset-0 z-[9999] bg-[var(--bg-color)]/50 text-[var(--text-color)] backdrop-blur-md flex items-center justify-center p-4"
        onClick={() => {
          setActiveMenuId(null);
          setMenuPosition(null);
          setShowMore(false);
        }}
      >
        {/* MENU CARD */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="
            w-full max-w-xs sm:max-w-sm
            bg-[var(--bg-color)]
            border border-white/30
            shadow-2xl
            rounded-2xl
            text-[var(--text-color)]
            overflow-hidden
          "
        >
          {/* CLOSE */}
          <div className="flex justify-end p-2">
            <button
              onClick={() => {
                setActiveMenuId(null);
                setMenuPosition(null);
                setShowMore(false);
              }}
              className="hover:text-gray-200 text-[var(--text-color)]"
            >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>

            </button>
          </div>

          {/* MAIN ACTIONS */}
          <div className="flex flex-col">
            {mainActions.map((action, i) => (
              <button
                key={i}
                onClick={() => {
                  action.onClick(msg);
                  setActiveMenuId(null);
                }}
                className="px-4 py-3 text-left text-sm hover:bg-[var(--bg-color)]/5 transition"
              >
                {action.label}
              </button>
            ))}

            {/* MORE */}
            {moreActions.length > 0 && (
              <button
                onClick={() => setShowMore(true)}
                className="px-4 py-3 text-left text-sm text-blue-500 hover:bg-[var(--bg-color)]/5"
              >
                More
              </button>
            )}

            {/* MORE ACTIONS */}
            {showMore &&
              moreActions.map((action, i) => (
                <button
                  key={i}
                  onClick={() => {
                    action.onClick(msg);
                    setActiveMenuId(null);
                    setShowMore(false);
                  }}
                  className="px-4 py-3 text-left text-sm hover:bg-[var(--bg-color)]/5"
                >
                  {action.label}
                </button>
              ))}
          </div>
        </div>
      </div>
    )}

    </div>

    {/* ================= MODALS ================= */}
    
      {openDelete && (
        <DeleteModal
          message={msg}
          onClose={() => setOpenDelete(false)}
          setMessages={setMessages}
          currentUserId={user.id}
        />
      )}

      {editingMessage && (
        <EditModal
          currentUserId={user.id}
          message={editingMessage}
          onClose={() => setEditingMessage(null)}
          onMessageUpdate={(updated) => {
            setMessages(prev =>
              prev.map(m => (m.id === updated.id ? updated : m))
            );
          }}
          chatId={activeChat}
        />
      )}

     
     {forwardMessage.open && (
        <div >

                      <ForwardModalLargeScreen
                        messages={forwardMessage.messages}
                        users={chats}
                        onSend={(selectedUserIds) => {
                          forwardMessages(
                            forwardMessage.messages.map(m => m.id),
                            selectedUserIds
                          );
                        }}
                        onClose={() => {
                          setForwardMessage({
                            open: false,
                            messages: []
                          });
                          setSelectedMessages([]);
                        }}
                        loading={loading}
                        groups={groups}
                        loadingChats={loadingChats}
                        loadingGroups={loadingGroups}
                        handleSendMeeting={handleSendMeeting}
                      />
            </div>
        )}

      {reportMessage && (
        <ReportModal
          activeChat={activeChat}
          onClose={() => setReportMessage(false)}
        />
      )}

     {showPinDuration && (
    <div
        className={`
            fixed
            inset-0
            z-[100]
            bg-black/50
            flex
            items-center
            justify-center
            p-4
            ${pinLoading ? "cursor-not-allowed" : ""}
        `}
        onMouseDown={(e) => {
            if (pinLoading) {
                e.preventDefault();
                e.stopPropagation();
            }
        }}
        onClick={(e) => {
            if (pinLoading) {
                e.preventDefault();
                e.stopPropagation();
                return;
            }

            // Optional: allow backdrop click to close
            if (e.target === e.currentTarget) {
                setShowPinDuration(false);
                setPinningMessage(null);
            }
        }}
    >
        <div
            className={`
                w-full
                max-w-sm
                rounded-xl
                p-5
                shadow-xl
                ${pinLoading
                    ? "pointer-events-none select-none"
                    : ""}
            `}
            style={{
                backgroundColor: "var(--bg-color)",
                color: "var(--text-color)",
            }}
            onClick={(e) => e.stopPropagation()}
        >
            {/* HEADER */}
            <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-lg">
                    Pin message
                </h2>

                <button
                    type="button"
                    disabled={pinLoading}
                    onClick={() => {
                        if (pinLoading) return;

                        setShowPinDuration(false);
                        setPinningMessage(null);
                    }}
                    className="
                        text-lg
                        px-1
                        rounded
                        disabled:opacity-40
                        disabled:cursor-not-allowed
                    "
                >
                    ✕
                </button>
            </div>

            <p className="text-sm opacity-70 mb-4">
                How long should this message stay pinned?
            </p>

            <div className="space-y-2">
                {[7, 14, 30].map((days) => (
                    <button
                        key={days}
                        type="button"
                        disabled={pinLoading}
                        onClick={() => {
                            if (pinLoading) return;

                            confirmPin(days);
                        }}
                        className="
                            w-full
                            px-4
                            py-3
                            rounded-lg
                            border
                            text-left
                            hover:bg-black/5
                            dark:hover:bg-white/5
                            transition
                            disabled:opacity-50
                            disabled:cursor-not-allowed
                        "
                        style={{
                            borderColor: "var(--text-color)",
                        }}
                    >
                        <div className="font-medium">
                            {days} days
                        </div>

                        <div className="text-xs opacity-60">
                            Expires after {days} days
                        </div>
                    </button>
                ))}
            </div>
        </div>
    </div>
)}
  </>
);
}