import { Plus, UsersRound } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import CreateCommunityModal from "./CreateCommunityModal";

export default function CommunityList({
  setShowCommunityModal,
  communities,
  activeCommunity,
  openCommunity,
  onClose,
  loading,
  exploreCommunities, handleFollow, handleHide, followLoading, uiMode, loadingExploring,
  chats, setMobileViewCommunity, setCommunities, setActiveCommunity, showCommunityModal

}) {

  const [showExplore, setShowExplore] =
  useState(false);

  const [showAvatarPreview, setShowAvatarPreview] = useState(false);
  const [previewData, setPreviewData] = useState(null);

  const [isScrolling, setIsScrolling] = useState(false);
const scrollTimeoutRef = useRef(null);

const handleCommunityScroll = () => {
  setIsScrolling(true);

  clearTimeout(scrollTimeoutRef.current);

  scrollTimeoutRef.current = setTimeout(() => {
    setIsScrolling(false);
  }, 700);
};

useEffect(() => {
  return () => clearTimeout(scrollTimeoutRef.current);
}, []);

      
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

    if (!name) return colors[0];

    const index =
      name.charCodeAt(0) %
      colors.length;

    return colors[index];
  };

  const getInitial = (name = "") => {

    if (!name) return "?";

    return name
      .charAt(0)
      .toUpperCase();
  };
const getLastMessage = (community) => {

    if (!community.last_message)
        return "Start Conversation";

    if (
        community.last_message.type === "text" &&
        community.last_message.message
    ) {
        return community.last_message.message;
    }

    switch (community.last_message.type) {

        case "poll":
            return `📊 ${
                community.last_message?.message ??
                "Poll Vote"
            }`;

        case "image":
            return "📷 Photo";

        case "video":
            return "🎥 Video";

        case "voice":
            return "🎤 Voice message";

        case "audio":
            return "🎵 Audio";

        case "file":
            return "📄 File";

        default:
            return "Start Conversation";
    }

};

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

 
  const getImage = (image) => {

    if (!image) return null;

    // ✅ already full url
    if (
      image.startsWith("http")
    ) {
      return image;
    }

    // ✅ storage image
    return `http://127.0.0.1:8000/storage/${image}`;
  };

  return (

    <div className={` w-full
        h-full relative
        border-gray-700
        bg-[var(--bg-color)]
        text-[var(--text-color)]
        flex
        flex-col
      ${uiMode !== 'full' ? 'border lg:rounded-xl' : ''}`}
      >

      {/* HEADER <div>*/}
      <div className="h-16 px-4 shadow-md  flex items-center justify-between">
      <div className="inline-flex gap-3 items-center">
        <button
          onClick={onClose}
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
        </button>

        <h2 className="font-bold text-xl">
          Channel
        </h2>

      </div>
       <button
        onClick={() =>
          setShowExplore(true)
        }
        className={`font-bold  text-sm px-2 py-0.5  rounded-xl border border-green-600 
        inline-flex items-center gap-1 ${uiMode !== 'full' ? 'lg:-translate-x-7'  : '' }`}
      >
        Explore
      </button>
      </div>

      <div
        onScroll={handleCommunityScroll}
        className="
          flex-1
          min-h-0
          overflow-y-auto
          scrollbar-thin
          scrollbar-thumb-gray-50
          scrollbar-track-transparent
          relative
          px-1
        "
      >
        <button
          onClick={() => setShowCommunityModal(true)}
          className={`
            absolute
            bottom-2
            right-3
            w-12
            h-12
            rounded-full
            bg-[#00a884]
            shadow-2xl
            flex
            items-center
            justify-center
            text-white
            z-20
            transition-opacity duration-200
            ${
              isScrolling
                ? "opacity-0 invisible pointer-events-none"
                : "opacity-100 visible"
            }
          `}
        >
          <Plus size={25} />
        </button>

        {loading ? (
          <div className="p-3">
            {Array.from({
              length: 8
            }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 p-3 animate-pulse">
                <div className="w-14 h-14 rounded-full bg-[#202c33]" />
                <div className="flex-1">
                  <div className="h-4 w-32 rounded bg-[#202c33] mb-2" />
                  <div className="h-3 w-48 rounded bg-[#202c33]" />
                </div>
              </div>
            ))}
          </div>
        ) : communities.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-400 p-6 text-center">
          <div className="flex flex-col items-center text-center max-w-xs">

            <div className="w-20 h-20 rounded-full bg-[#00a884]/10 flex items-center justify-center mb-5">
              <UsersRound
                size={38}
                className="text-[#00a884]"
                strokeWidth={1.7}
              />
            </div>

            <h3 className="text-lg font-bold text-[var(--text-color)] mb-2">
              No channels yet
            </h3>

            <p className="text-sm text-[var(--text-color)] leading-6 mb-6">
              Create a channel to bring people together, share updates, and build your community.
            </p>
          </div>
          </div>
        ) : (
          communities.map(
            community => {
              const isActive = activeCommunity?.id === community.id;
              return (
                <div
                  key={community.id}
                  
                  className={`
                    w-full
                    p-4
                    flex
                    gap-3
                    transition-all
                    duration-200
                    ${
                      isActive
                        ? `
                          border-l-4
                          border-blue-500
                          hover:border-r-4
                        `
                        : `
                          border-transparent
                          border-r-4
                          hover:border-blue-400
                        `
                    }
                  `}
                >
               <div className="relative flex-shrink-0"
               
               >
                    {community.community_image ? (
                      <img
                        src={getImage(
                          community.community_image
                        )}
                        alt={
                          community.community_name
                        }
                        className="
                          w-14
                          h-14
                          rounded-full
                          object-cover
                        "
                        onError={(e) => {
                          e.target.style.display =
                            "none";
                          if (
                            e.target.nextSibling
                          ) {
                            e.target.nextSibling.style.display =
                              "flex";
                          }
                        }}

                        onClick={() => {
                          setPreviewData({
                            image: community.community_image,
                            name: community.community_name,
                          });
                          setShowAvatarPreview(true);
                        }}
                      />
                    ) : null}
                    <div

                    onClick={() => {
                      setPreviewData({
                        image: community.community_image,
                        name: community.community_name,
                      });
                      setShowAvatarPreview(true);
                    }}
                      className={`
                        w-14
                        h-14
                        rounded-full
                        items-center
                        justify-center
                        text-white
                        font-bold
                        text-3xl
                        ${getColor(
                          community.community_name
                        )}
                        ${
                          community.community_image
                            ? "hidden"
                            : "flex"
                        }
                      `}
                    >
                      {getInitial(
                        community.community_name
                      )}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0 text-left cursor-pointer"
                  onClick={() =>
                    openCommunity(
                      community
                    )
                  }>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-semibold truncate">
                        {
                          community.community_name
                        }
                      </h2>
                      <span className="text-xs font-semibold text-[var(--text-color)] whitespace-nowrap">
                        {formatTime(
                          community.last_message?.created_at
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-[var(--text-color)] line-clamp-1 mt-2">
                      {getLastMessage(
                        community
                      )}
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      {community.unread_count >
                        0 && (
                        <div className="min-w-[20px] h-5 px-1 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center">
                          {
                            community.unread_count
                          }
                        </div>
                      )}
                    </div>
                    </div>
                  </div>
                </div>
              );
            }
          )
        )}
        
       {loadingExploring ? (
          <div className="p-3">
            {Array.from({
              length: 8
            }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 p-3 animate-pulse">
                <div className="w-14 h-14 rounded-full bg-[#202c33]" />
                <div className="flex-1">
                  <div className="h-4 w-32 rounded bg-[#202c33] mb-2" />
                  <div className="h-3 w-48 rounded bg-[#202c33]" />
                </div>
              </div>
            ))}
          </div>
        ) : communities.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-400 p-6 text-center">
            No communities found
          </div>
        ) : (
 exploreCommunities.length > 0 && (
    <>
      <div className="
        px-4
        py-4
        text-gray-400
        text-sm
      ">
        Find channels to follow
      </div>
      {
        exploreCommunities.map(
          community => (
            <div
              key={community.id}
              className="
                flex
                items-center
                gap-3
                px-4
                py-3
              "

            >
              {
                community.community_image ? (
                  <img
                    src={getImage(
                      community.community_image
                    )}
                    alt=""
                    className="
                      w-14
                      h-14
                      rounded-full
                      object-cover
                    "
                     onClick={() => {
                      setPreviewData({
                        image: community.community_image,
                        name: community.community_name,
                      });
                      setShowAvatarPreview(true);
                    }}
                  />
                ) : (
                  <div
                    className={`
                      w-14
                      h-14
                      rounded-full
                      flex
                      items-center
                      justify-center
                      text-white
                      font-bold
                      text-xl
                      ${
                        getColor(
                          community.community_name
                        )
                      }
                    `}

                     onClick={() => {
                        setPreviewData({
                          image: community.community_image,
                          name: community.community_name,
                        });
                        setShowAvatarPreview(true);
                      }}
                  >
                    {
                      getInitial(
                        community.community_name
                      )
                    }
                  </div>
                )
              }
              <div className="
                flex-1
                min-w-0
                cursor-pointer
              ">
                <h2 className="
                  font-semibold
                  truncate
                ">
                  {
                    community.community_name
                  }
                </h2>
                <p className="
                  text-sm
                  text-gray-400
                ">
                  {
                    community.followers_count
                  } followers
                </p>
              </div>
              <button
                onClick={() =>
                  handleFollow(
                    community
                  )
                }
                disabled={
                  followLoading ===
                  community.id
                }
                className="
                  px-3
                  py-1
                  rounded-full
                  bg-green-300
                  text-green-800
                  font-semibold
                  disabled:opacity-50
                  text-sm
                "
              >

                {
                  followLoading ===
                  community.id

                    ? "Following"

                    : "Follow"
                }

              </button>
              <button
                onClick={() =>
                  handleHide(
                    community.id
                  )
                }
                className="
                  text-gray-400
                  text-2xl
                "
              >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
        <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
        </svg>

              </button>
            </div>
          )
        )
      }
    </>

  )
  )
}

      </div>

      {
  showExplore && (

    <div className="
      fixed
      inset-0
      z-50
      bg-black/50
      flex
      items-center
      justify-center
    ">

      <div className="
        w-full
        max-w-lg
        max-h-[80vh]
        bg-[var(--bg-color)]
        rounded-2xl
        overflow-hidden
        flex
        flex-col
      ">

        {/* Header */}
        <div className="
          p-4
          border-b
          border-gray-700
          flex
          items-center
          justify-between
        ">

          <h2 className="font-bold text-lg">
            Explore Channels
          </h2>

          <button
            onClick={() =>
              setShowExplore(false)
            }
            className="text-2xl"
          >
            ×
          </button>

        </div>

        {/* List */}
        <div className="
          flex-1
          overflow-y-auto
          p-4
        ">

          {exploreCommunities.length === 0 ? (

            <div className="
              text-center
              text-gray-400
              py-10
            ">
              No channels available.
            </div>

          ) : (

            exploreCommunities.map(
              community => (

                <div
                  key={community.id}
                  className="
                    flex
                    items-center
                    gap-3
                    py-3
                    border-b
                    border-gray-700
                  "
                >

                  {community.community_image ? (

                    <img
                      src={getImage(
                        community.community_image
                      )}
                      alt=""
                      className="
                        w-14
                        h-14
                        rounded-full
                        object-cover
                      "

                       onClick={() => {
                          setPreviewData({
                            image: community.community_image,
                            name: community.community_name,
                          });
                          setShowAvatarPreview(true);
                        }}
                    />

                  ) : (

                    <div
                      className={`
                        w-14
                        h-14
                        rounded-full
                        flex
                        items-center
                        justify-center
                        text-white
                        font-bold
                        text-xl
                        ${getColor(
                          community.community_name
                        )}
                      `}
                       onClick={() => {
                        setPreviewData({
                          image: community.community_image,
                          name: community.community_name,
                        });
                        setShowAvatarPreview(true);
                      }}
                    >
                      {getInitial(
                        community.community_name
                      )}
                    </div>

                  )}

                  <div className="
                    flex-1
                    min-w-0
                  ">

                    <h2 className="
                      font-semibold
                      truncate
                    ">
                      {
                        community.community_name
                      }
                    </h2>

                    <p className="
                      text-sm
                      text-gray-400
                    ">
                      {
                        community.followers_count
                      } followers
                    </p>

                  </div>

                  <button
                    onClick={() =>
                      handleFollow(
                        community
                      )
                    }
                    disabled={
                      followLoading ===
                      community.id
                    }
                    className="
                      px-4
                      py-2
                      rounded-full
                      bg-green-900
                      text-green-200
                      disabled:opacity-50
                    "
                  >

                    {
                      followLoading ===
                      community.id

                        ? "Following..."

                        : "Follow"
                    }

                  </button>

                </div>

              )
            )

          )}

        </div>

      </div>

    </div>

  )
}
{showAvatarPreview && (
  <div
    className="fixed inset-0 z-[999] bg-black/80 flex items-center justify-center"
    onClick={() => setShowAvatarPreview(false)}
  >
    <div
      className="relative"
      onClick={(e) => e.stopPropagation()}
    >
      {previewData?.image ? (
        <img
          src={previewData.image}
          alt={previewData.name}
          className="w-72 h-64 sm:w-80 sm:h-80 object-cover rounded-xl shadow-2xl"
        />
      ) : (
        <div
          className={`w-64 h-72 sm:w-80 sm:h-80 flex items-center justify-center font-bold rounded-full text-white text-[180px] ${getColor(
            previewData?.name
          )}`}
        >
          {getInitial(previewData?.name)}
        </div>
      )}
    </div>
  </div>
)}

 {showCommunityModal && (
      <CreateCommunityModal
        chats={chats}
        onClose={() =>
          setShowCommunityModal(false)
        }
        setActiveCommunity={setActiveCommunity}
        setCommunities={setCommunities}
        setMobileViewCommunity={setMobileViewCommunity}
        openCommunity={openCommunity}
      />
    )}

    </div>
  );
}