import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../../Api/axios";
import toast from "react-hot-toast";
import {
    UserRound,
    BadgeCheck,
    Globe,
    BookOpen,
    ShoppingBag,
    Heart,
    Loader2,
    ArrowLeft,
    Wallet,
    RefreshCw,
    MessageCircle
} from "lucide-react";

const STORAGE_URL = "http://127.0.0.1:8000/storage";

export default function AuthorPublicPage({ currentUser, setMessages, setActiveChat, togglePopup }) {
    const { username } = useParams();

    const [profile, setProfile] = useState(null);
    const [author, setAuthor] = useState(null);
    const [posts, setPosts] = useState([]);
    const [purchaseContents, setPurchaseContents] = useState([]);
    const [visiblePurchaseContents, setVisiblePurchaseContents] = useState(5);
    const [loading, setLoading] = useState(true);
    const [followLoading, setFollowLoading] = useState(false);
    const [isFollowing, setIsFollowing] = useState(false);
    const [loadingMessageId, setLoadingMessageId] = useState(null);
    const [visiblePosts, setVisiblePosts] = useState(5);
    const currentUserId = Number(currentUser?.id);
    const authorId = Number(author?.id);

    const targetProfile = profile?.currentUser ?? profile;

    const targetUserId = Number(targetProfile?.id);

    const isOwnProfile =
        currentUserId > 0 &&
        authorId > 0 &&
        currentUserId === authorId;

        console.log('owner', isOwnProfile)

    const loadAuthor = async () => {
        setLoading(true);

        try {
            const { data } = await api.get(
                `/api/authors/${username}`
            );

            setProfile(data.profile || null);
            setAuthor(data.author || data.profile?.user || null);
            setPosts(data.posts || []);
            setPurchaseContents(data.purchase_contents || []);
        } catch (error) {
            console.error("Author page error:", error);

            toast.error(
                error.response?.data?.message ||
                "Unable to load this author profile."
            );
        } finally {
            setLoading(false);
        }
    };

    const loadFollowingStatus = async () => {
        if (!currentUserId || !authorId || currentUserId === authorId) {
            setIsFollowing(false);
            return;
        }

        try {
            const { data } = await api.get(
                "/api/following/ids"
            );

            const ids = (data.following_ids || []).map(Number);

            setIsFollowing(ids.includes(authorId));
        } catch (error) {
            console.error("Following status error:", error);
        }
    };

    useEffect(() => {
        loadAuthor();
    }, [username]);

    useEffect(() => {
        loadFollowingStatus();
    }, [currentUserId, authorId]);

    const handleFollow = async () => {
        if (!currentUserId) {
            toast.error("Please sign in to follow this author.");
            return;
        }

        if (!authorId || isOwnProfile || followLoading) return;

        setFollowLoading(true);

        const previousValue = isFollowing;
        setIsFollowing(!previousValue);

        try {
            if (previousValue) {
                const { data } = await api.delete(
                    `/api/users/${authorId}/follow`
                );

                toast.success(
                    data.message || "You unfollowed this author."
                );
            } else {
                const { data } = await api.post(
                    `/api/users/${authorId}/follow`,
                    {}
                );

                toast.success(
                    data.message || "You are now following this author."
                );
            }
        } catch (error) {
            setIsFollowing(previousValue);

            console.error(
                "Author follow error:",
                error.response?.data || error
            );

            toast.error(
                error.response?.data?.message ||
                "Unable to update follow status."
            );
        } finally {
            setFollowLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[var(--bg-color)] text-[var(--text-color)] flex items-center justify-center ">
                <Loader2 className="animate-spin text-green-600" size={32} />
            </div>
        );
    }

    if (!profile || !author) {
        return (
            <div className="min-h-screen flex items-center justify-center p-3 bg-[var(--bg-color)] text-[var(--text-color)]">
                <div className="bg-[var(--bg-color)] text-[var(--text-color)] rounded-2xl p-8 text-center max-w-md w-full shadow">
                    <UserRound size={42} className="mx-auto text-gray-400" />

                    <h2 className="text-xl font-bold mt-4">
                        Author not found
                    </h2>

                    <p className="text-sm mt-2">
                        This author profile may not be available.
                    </p>

                    <button
                        type="button"
                        onClick={loadAuthor}
                        className="mt-5 inline-flex items-center gap-2 bg-green-600 text-white px-5 py-2.5 rounded-xl font-semibold"
                    >
                        <RefreshCw size={16} />
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    const coverUrl = profile.cover_image
        ? `${STORAGE_URL}/${profile.cover_image}`
        : null;

    return (
        <div className="container mx-auto lg:max-w-xl w-full flex-1 mt-6 px-2
        min-h-screen bg-[var(--bg-color)] text-[var(--text-color)]">

            {/* COVER */}
            <div className="relative h-64 sm:h-80 bg-gradient-to-br from-green-800 via-emerald-700 to-teal-900">
                {coverUrl && (
                    <img
                        src={coverUrl}
                        alt={`${profile.display_name} cover`}
                        className="w-full h-full object-cover"
                    />
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/20" />

                <div className="absolute top-5 left-4 sm:left-8">
                    <Link
                        to="/"
                        className="inline-flex items-center gap-2 bg-black/30 hover:bg-black/50 text-white px-4 py-2.5 rounded-xl text-sm backdrop-blur-md"
                    >
                        <ArrowLeft size={17} />
                        Back
                    </Link>
                </div>

                <div className="absolute bottom-6 left-4 right-4 sm:left-8 sm:right-8 max-w-6xl mx-auto">
                    <p className="text-green-300 text-xs sm:text-sm font-semibold uppercase tracking-wider">
                        Author Profile
                    </p>

                    <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-2 break-words">
                        {profile.display_name}
                    </h1>

                    <p className="text-sm mt-2">
                        @{profile.username}
                    </p>
                </div>
            </div>

            <div className="max-w-6xl mx-auto px-4 py-7 sm:py-10">

                {/* PROFILE INFORMATION */}
                <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-5 sm:p-7 shadow-sm">

                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
                        <div className="flex items-start gap-4 min-w-0">
                            <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-2xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                                <UserRound
                                    size={35}
                                    className="text-green-700 dark:text-green-400"
                                />
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-center flex-wrap gap-2">
                                    <h2 className="text-xl sm:text-2xl font-bold break-words">
                                        {profile.display_name}
                                    </h2>

                                    {author.upgrade?.status === "approved" && (
                                        <BadgeCheck
                                            size={21}
                                            className="text-blue-500 shrink-0"
                                            fill="currentColor"
                                            stroke="white"
                                        />
                                    )}
                                </div>

                                {profile.specialization && (
                                    <p className="text-green-700 dark:text-green-400 font-semibold text-sm mt-2">
                                        {profile.specialization}
                                    </p>
                                )}

                                <p className="text-xs mt-2">
                                    @{profile.username}
                                </p>
                            </div>
                        </div>

                        {!isOwnProfile && currentUserId > 0 && (
                            <button
                                type="button"
                                onClick={handleFollow}
                                disabled={followLoading}
                                className={`
                                    shrink-0 inline-flex items-center justify-center gap-2
                                    px-6 py-3 rounded-xl text-sm font-semibold transition
                                    disabled:opacity-60
                                    ${isFollowing
                                        ? "border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800"
                                        : "bg-green-600 hover:bg-green-700 text-white"
                                    }
                                `}
                            >
                                {followLoading ? (
                                    <Loader2 size={17} className="animate-spin" />
                                ) : (
                                    <Heart
                                        size={17}
                                        fill={isFollowing ? "currentColor" : "none"}
                                    />
                                )}

                                {isFollowing ? "Following" : "Follow Author"}
                            </button>
                        )}

                        {isOwnProfile && (
                            <Link
                                to="/author/dashboard"
                                className="shrink-0 px-5 py-3 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-semibold text-center"
                            >
                                Manage Profile
                            </Link>
                        )}
                    </div>

                    <div className="mt-6 pt-5 border-t border-gray-100 dark:border-gray-800">
                        <h3 className="font-bold text-sm mb-2">
                            About the Author
                        </h3>

                        <p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap leading-7">
                            {profile.bio || "This author has not added a biography yet."}
                        </p>

                        {profile.website && (
                            <a
                                href={profile.website}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 text-blue-600 hover:underline text-sm mt-4"
                            >
                                <Globe size={16} />
                                Visit Website
                            </a>
                        )}
                    </div>
                </div>

                {/* PURCHASE CONTENT */}
                <section className="mt-5">
                    <div className="flex items-center gap-3 mb-5">
                        <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                            <ShoppingBag className="text-amber-700 dark:text-amber-400" />
                        </div>

                        <div>
                            <h2 className="text-xl font-bold">
                                Purchase Content
                            </h2>

                            <p className="text-xs mt-1">
                                Premium content offered by this author.
                            </p>
                        </div>
                    </div>

                            
                {purchaseContents.length === 0 ? (
                    <div className="bg-white dark:bg-gray-900 border border-dashed border-gray-300 dark:border-gray-700 rounded-2xl p-8 text-center">
                        <ShoppingBag className="mx-auto text-gray-400" size={32} />

                        <p className="font-semibold mt-3">
                            No purchase content available
                        </p>

                        <p className="text-sm mt-1">
                            This author has not added any premium content yet.
                        </p>
                    </div>
                ) : (
                    <>
              
<div className="flex flex-col gap-4">
    {purchaseContents
        .slice(0, visiblePurchaseContents)
        .map((item) => (
            <div
                key={item.id}
                className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 sm:p-5 shadow-sm"
            >
                {/* FIRST ROW: ICON, TITLE, PRICE AND MESSAGE */}
                <div className="flex items-center gap-3">

                    {/* ICON */}
                    <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center shrink-0">
                        <BookOpen className="text-amber-700 dark:text-amber-400" />
                    </div>

                    {/* TITLE */}
                    <div className="flex-1 min-w-0">
                        <h3 className="font-bold break-words">
                            {item.title}
                        </h3>
                    </div>

                    {/* PRICE */}
                    <div className="shrink-0 inline-flex items-center gap-2">
                        <p className="text-[14px] ">
                            Price
                        </p>

                        <p className="text-base sm:text-xl font-extrabold text-green-700 dark:text-green-400">
                            {item.currency}
                            {Number(item.amount).toLocaleString("en-NG")}
                        </p>
                    </div>

                    {/* MESSAGE BUTTON */}
                    {!isOwnProfile && currentUserId > 0 && (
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
                                console.error(
                                    "Open chat error:",
                                    err.response?.data || err
                                );

                                toast.error(
                                    err.response?.data?.message ||
                                    "Failed to open chat"
                                );
                            } finally {
                                setLoadingMessageId(null);
                            }
                        }}
                        disabled={loadingMessageId === targetUserId}
                        className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-semibold text-sm transition shrink-0"
                    >
                        {loadingMessageId === targetUserId ? (
                            <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                        ) : (
                            <>
                                <MessageCircle size={15} />
                                <span className="hidden sm:inline">Message</span>
                            </>
                        )}
                    </button>
                    )}
                </div>

                {/* SECOND ROW: DESCRIPTION */}
                {item.description && (
                    <PurchaseDescription description={item.description} />
                )}
            </div>
        ))}
</div>

{/* SEE MORE / SEE LESS */}
{purchaseContents.length > 5 && (
    <div className="flex justify-center mt-5">
        {visiblePurchaseContents < purchaseContents.length ? (
            <button
                type="button"
                onClick={() =>
                    setVisiblePurchaseContents((previous) =>
                        Math.min(previous + 5, purchaseContents.length)
                    )
                }
                className="text-sm font-semibold text-green-700 dark:text-green-400 hover:underline"
            >
                See More
            </button>
        ) : (
            <button
                type="button"
                onClick={() => setVisiblePurchaseContents(5)}
                className="text-sm font-semibold text-green-700 dark:text-green-400 hover:underline"
            >
                See Less
            </button>
        )}
    </div>
)}
</>
)}

                </section>

                {/* AUTHOR POSTS */}
               
<section className="mt-11">
    <div className="flex items-center gap-3 mb-5">
        <div className="w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
            <BookOpen className="text-blue-700 dark:text-blue-400" />
        </div>

        <div>
            <h2 className="text-xl font-bold">
                Stories and Write-ups
            </h2>

            <p className="text-xs mt-1">
                Posts shared by {profile.display_name}.
            </p>
        </div>
    </div>

    {posts.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 border border-dashed border-gray-300 dark:border-gray-700 rounded-2xl p-8 text-center">
            <BookOpen className="mx-auto text-gray-400" size={32} />

            <p className="font-semibold mt-3">
                No stories published yet
            </p>
        </div>
    ) : (
        <>
            <div className="space-y-4">
                {posts.slice(0, visiblePosts).map((post) => (
                    <article
                        key={post.id}
                        className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 sm:p-6 shadow-sm"
                    >
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                                <UserRound
                                    className="text-green-700 dark:text-green-400"
                                    size={20}
                                />
                            </div>

                            <div>
                                <p className="font-semibold text-sm">
                                    {profile.display_name}
                                </p>

                                <p className="text-xs text-gray-400">
                                    Author write-up
                                </p>
                            </div>
                        </div>

                        <PostDescription content={post.content || ""} />

                        <Link
                            to={`/post/${post.id}`}
                            className="inline-block text-sm text-green-700 dark:text-green-400 font-semibold mt-4 hover:underline"
                        >
                            View post
                        </Link>
                    </article>
                ))}
            </div>

            {posts.length > 5 && (
                <div className="flex justify-center mt-6">
                    {visiblePosts < posts.length ? (
                        <button
                            type="button"
                            onClick={() =>
                                setVisiblePosts(prev =>
                                    Math.min(prev + 5, posts.length)
                                )
                            }
                            className="text-sm font-semibold text-green-700 dark:text-green-400 hover:underline"
                        >
                            See More
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setVisiblePosts(5)}
                            className="text-sm font-semibold text-green-700 dark:text-green-400 hover:underline"
                        >
                            See Less
                        </button>
                    )}
                </div>
            )}
        </>
    )}
</section>

            </div>
        </div>
    );
}


const PurchaseDescription = ({ description }) => {
    const [expanded, setExpanded] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const textRef = React.useRef(null);
    const containerRef = React.useRef(null);

    React.useEffect(() => {
        const checkOverflow = () => {
            const element = textRef.current;
            const container = containerRef.current;

            if (!element || !container) return;

            const lineHeight = parseFloat(
                getComputedStyle(element).lineHeight
            );

            setHasMore(
                element.scrollHeight > lineHeight * 2 + 1
            );
        };

        checkOverflow();

        const observer = new ResizeObserver(checkOverflow);

        if (containerRef.current) {
            observer.observe(containerRef.current);
        }

        window.addEventListener("resize", checkOverflow);

        return () => {
            observer.disconnect();
            window.removeEventListener("resize", checkOverflow);
        };
    }, [description]);

    return (
        <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            <div ref={containerRef} className="relative">
                {/* Full text used only for measuring */}
                <p
                    ref={textRef}
                    aria-hidden="true"
                    className="absolute top-0 left-0 invisible pointer-events-none w-full text-sm leading-6 whitespace-pre-wrap break-words"
                >
                    {description}
                </p>

                {expanded ? (
                    <p className="text-sm leading-6 whitespace-pre-wrap break-words">
                        {description}
                        {hasMore && (
                            <button
                                type="button"
                                onClick={() => setExpanded(false)}
                                className="inline ml-1 font-semibold text-green-700 dark:text-green-400 hover:underline whitespace-nowrap"
                            >
                                See Less
                            </button>
                        )}
                    </p>
                ) : (
                    <div className="relative">
                        <p className="text-sm leading-6 whitespace-pre-wrap break-words line-clamp-2">
                            {description}
                        </p>

                        {hasMore && (
                            <span className="absolute bottom-0 right-0 pl-1 bg-white dark:bg-gray-900 text-sm leading-6 whitespace-nowrap">
                                <button
                                    type="button"
                                    onClick={() => setExpanded(true)}
                                    className="font-semibold text-green-700 dark:text-green-400 hover:underline"
                                >
                                    See More
                                </button>
                            </span>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};



const PostDescription = ({ content }) => {
    const [expanded, setExpanded] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const textRef = React.useRef(null);
    const containerRef = React.useRef(null);

    React.useEffect(() => {
        const checkOverflow = () => {
            const element = textRef.current;
            const container = containerRef.current;

            if (!element || !container) return;

            const lineHeight = parseFloat(
                getComputedStyle(element).lineHeight
            );

            setHasMore(
                element.scrollHeight > lineHeight * 2 + 1
            );
        };

        checkOverflow();

        const observer = new ResizeObserver(checkOverflow);

        if (containerRef.current) {
            observer.observe(containerRef.current);
        }

        window.addEventListener("resize", checkOverflow);

        return () => {
            observer.disconnect();
            window.removeEventListener("resize", checkOverflow);
        };
    }, [content]);

    return (
        <div ref={containerRef} className="relative">
            {/* Full text used only for measuring */}
            <p
                ref={textRef}
                aria-hidden="true"
                className="absolute top-0 left-0 invisible pointer-events-none w-full text-sm leading-7 whitespace-pre-wrap break-words"
            >
                {content}
            </p>

            {expanded ? (
                <p className="text-sm leading-7 whitespace-pre-wrap break-words">
                    {content}
                    {hasMore && (
                        <button
                            type="button"
                            onClick={() => setExpanded(false)}
                            className="inline ml-1 font-semibold text-green-700 dark:text-green-400 hover:underline whitespace-nowrap"
                        >
                            See Less
                        </button>
                    )}
                </p>
            ) : (
                <div className="relative">
                    <p className="text-sm leading-7 whitespace-pre-wrap break-words line-clamp-2">
                        {content}
                    </p>

                    {hasMore && (
                        <span className="absolute bottom-0 right-0 pl-1 bg-white dark:bg-gray-900 text-sm leading-7 whitespace-nowrap">
                            <button
                                type="button"
                                onClick={() => setExpanded(true)}
                                className="font-semibold text-green-700 dark:text-green-400 hover:underline"
                            >
                                See More
                            </button>
                        </span>
                    )}
                </div>
            )}
        </div>
    );
};
