import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../Api/axios";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(relativeTime);
dayjs.extend(utc);
dayjs.extend(timezone);

const NotificationPage = ({
    handleMessageOpen,
    loading = false,
    setNotifications,
    notifications = [],
}) => {
    const [visibleCount, setVisibleCount] = useState(10);

    const navigate = useNavigate();

    // Always work with an array, even if the parent passes undefined,
    // null, or an object containing notifications.
    const notificationList = Array.isArray(notifications)
        ? notifications
        : Array.isArray(notifications?.notifications)
            ? notifications.notifications
            : [];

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

    // ---------------------------------------
    // Get avatar color
    // ---------------------------------------
    const getColor = (value) => {
        if (!value) return "bg-gray-400";

        const str = String(value);

        let hash = 0;

        for (let i = 0; i < str.length; i++) {
            hash = str.charCodeAt(i) + ((hash << 5) - hash);
        }

        return colors[Math.abs(hash) % colors.length];
    };

    // ---------------------------------------
    // Get initial
    // ---------------------------------------
    const getInitial = (name) => {
        if (!name) return "?";

        return String(name)
            .trim()
            .charAt(0)
            .toUpperCase();
    };

    // ---------------------------------------
    // Parse notification data
    // ---------------------------------------
    const parseData = (notification) => {
        if (!notification?.data) {
            return {};
        }

        if (
            typeof notification.data === "object" &&
            !Array.isArray(notification.data)
        ) {
            return notification.data;
        }

        if (typeof notification.data === "string") {
            try {
                const parsed = JSON.parse(notification.data);

                return parsed &&
                    typeof parsed === "object" &&
                    !Array.isArray(parsed)
                    ? parsed
                    : {};
            } catch {
                return {};
            }
        }

        return {};
    };

    // ---------------------------------------
    // Get a useful name for the avatar
    // ---------------------------------------
    const getNotificationName = (notification) => {
        const data = parseData(notification);

        // Post reaction / comment
        if (
            notification.type === "post_reaction" ||
            notification.type === "post_comment"
        ) {
            const users = Array.isArray(data.reactors)
                ? data.reactors
                : Array.isArray(data.commenters)
                    ? data.commenters
                    : [];

            const firstUser = users[0];

            if (!firstUser) {
                return notification.names?.[0] || "User";
            }

            if (typeof firstUser === "object") {
                return (
                    firstUser.name ||
                    firstUser.full_name ||
                    `${firstUser.first_name || ""} ${firstUser.last_name || ""}`.trim() ||
                    "User"
                );
            }

            return String(firstUser);
        }

        // Mention / teacher suggestion
        if (
            notification.type === "mention" ||
            notification.type === "teacher_suggestion"
        ) {
            return (
                data.mentioned_by ||
                data.teacher_name ||
                notification.names?.[0] ||
                "User"
            );
        }

        // Friend suggestion
        if (notification.type === "friend_suggestion") {
            return data.name || notification.names?.[0] || "User";
        }

        // New job
        if (notification.type === "new_job") {
            return data.title || notification.names?.[0] || "Job";
        }

        // Advertisement expiration
        if (notification.type === "advertisement_visibility_expired") {
            return (
                data.title ||
                notification.names?.[0] ||
                "Advertisement"
            );
        }

        // Product expiration
        if (notification.type === "product_visibility_expired") {
            return (
                data.name ||
                notification.names?.[0] ||
                "Product"
            );
        }

        // Reports
        if (
            notification.type === "chat_reported" ||
            notification.type === "post_reported" ||
            notification.type === "comment_reported"
        ) {
            return (
                data.name ||
                data.reporter_name ||
                notification.names?.[0] ||
                "User"
            );
        }

        // Block / unblock
        if (
            notification.type === "chat_blocked" ||
            notification.type === "chat_unblocked"
        ) {
            return (
                data.full_name ||
                `${data.first_name || ""} ${data.last_name || ""}`.trim() ||
                notification.names?.[0] ||
                "User"
            );
        }

        return notification.names?.[0] || "User";
    };

    // ---------------------------------------
    // Get avatar image or initial
    // ---------------------------------------
    const getAvatar = (notification) => {
        const data = parseData(notification);

        if (data.avatar) {
            return data.avatar;
        }

        if (data.image) {
            return data.image;
        }

        if (data.profile_image) {
            return data.profile_image;
        }

        // Reaction/comment users
        if (
            notification.type === "post_reaction" ||
            notification.type === "post_comment"
        ) {
            const users = Array.isArray(data.reactors)
                ? data.reactors
                : Array.isArray(data.commenters)
                    ? data.commenters
                    : [];

            const firstUser = users[0];

            if (firstUser && typeof firstUser === "object") {
                return (
                    firstUser.avatar ||
                    firstUser.image ||
                    firstUser.profile_image ||
                    null
                );
            }
        }

        return null;
    };

    // ---------------------------------------
    // Normalize notification names
    // ---------------------------------------
    const getNames = (notification) => {
        const names = notification?.names;

        if (Array.isArray(names)) {
            return names.filter(Boolean);
        }

        if (typeof names === "string" && names.trim()) {
            return [names];
        }

        return [];
    };

    // ---------------------------------------
    // Render notification message
    // ---------------------------------------
    const renderMessage = (n) => {
        const data = parseData(n);
        const names = getNames(n);

        const action = n?.action || "";

        // New job
            if (n.type === "new_job") {
                const companyName =
                    data.company_name || names[0] || "A company";

                const title = data.title || "a new job";

                return (
                    <>
                        <span className="font-semibold text-blue-600">
                            {companyName}
                        </span>{" "}
                        posted a new job:{" "}
                        <span className="font-semibold">
                            {title}
                        </span>
                    </>
                );
            }
        // Advertisement expired
        if (n.type === "advertisement_visibility_expired") {
            const title =
                data.title ||
                names[0] ||
                "Your advertisement";

            return (
                <>
                    <span className="font-semibold text-blue-600">
                        {title}
                    </span>{" "}
                    advertisement visibility has expired
                </>
            );
        }

        // Product expired
        if (n.type === "product_visibility_expired") {
            const name =
                data.name ||
                names[0] ||
                "Your product";

            return (
                <>
                    <span className="font-semibold text-blue-600">
                        {name}
                    </span>{" "}
                    product visibility has expired
                </>
            );
        }

        if (names.length === 0) {
            return <span>{action || "You have a new notification."}</span>;
        }

        if (names.length === 1) {
            return (
                <>
                    <span className="font-semibold text-blue-600">
                        {names[0]}
                    </span>{" "}
                    {action}
                </>
            );
        }

        if (names.length === 2) {
            return (
                <>
                    <span className="font-semibold text-blue-600">
                        {names[0]}
                    </span>{" "}
                    and{" "}
                    <span className="font-semibold text-blue-600">
                        {names[1]}
                    </span>{" "}
                    {action}
                </>
            );
        }

        return (
            <>
                <span className="font-semibold text-blue-600">
                    {names[0]}
                </span>{" "}
                and {names.length - 1} others {action}
            </>
        );
    };

    // ---------------------------------------
    // Format notification date
    // ---------------------------------------
    const formatDate = (date) => {
        if (!date) return "";

        const parsedDate = dayjs(date);

        if (!parsedDate.isValid()) {
            return date;
        }

        return parsedDate.fromNow();
    };

    // ---------------------------------------
    // Handle notification click
    // ---------------------------------------
    const handleClick = (notification) => {
    if (!notification?.id) return;

    // 1. Update the UI immediately (optimistic update).
    setNotifications?.((prev) => {
        if (Array.isArray(prev)) {
            return prev.map((n) =>
                n.id === notification.id
                    ? { ...n, read: true }
                    : n
            );
        }

        if (Array.isArray(prev?.notifications)) {
            return {
                ...prev,
                notifications: prev.notifications.map((n) =>
                    n.id === notification.id
                        ? { ...n, read: true }
                        : n
                ),
            };
        }

        return prev;
    });

    // 2. Navigate immediately.
    if (
        notification.type === "chat_blocked" ||
        notification.type === "chat_unblocked"
    ) {
        const data = parseData(notification);

        if (data.other_user_id && handleMessageOpen) {
            handleMessageOpen(data.other_user_id);
        }
    } else if (notification.redirect_url) {
        let cleanUrl = String(notification.redirect_url).trim();

        if (cleanUrl.startsWith(window.location.origin)) {
            cleanUrl = cleanUrl.replace(window.location.origin, "");
        }

        cleanUrl = cleanUrl.replace(/^\\+/, "");

        if (!cleanUrl.startsWith("/")) {
            cleanUrl = `/${cleanUrl}`;
        }

        cleanUrl = cleanUrl.replace(/^\/+/, "/");

        navigate(cleanUrl);
    }

    // 3. Mark as read in the background.
    api.post(`/api/notifications/read/${notification.id}`)
        .catch((error) => {
            console.error(
                "Could not mark notification as read:",
                error
            );
        });
};


    // ---------------------------------------
    // Loading skeleton is now available
    // ---------------------------------------
    if (loading) {
        return (
            <div className="container mx-auto lg:max-w-xl w-full flex-1 mt-6 px-4">
                <div className="h-8 w-48 rounded-md bg-gray-200 dark:bg-gray-700 animate-pulse mb-4" />

                <div className="space-y-3">
                    {Array.from({ length: 6 }).map((_, index) => (
                        <div
                            key={index}
                            className="flex items-start p-4 rounded-lg border shadow-sm bg-[var(--bg-color)] border-gray-200 dark:border-gray-700"
                        >
                            <div className="w-12 h-12 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse flex-shrink-0 mr-3" />

                            <div className="flex-1 min-w-0 space-y-2 pt-1">
                                <div className="h-3.5 w-4/5 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />

                                <div className="h-3.5 w-3/5 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />

                                <div className="h-2.5 w-20 rounded bg-gray-200 dark:bg-gray-700 animate-pulse mt-2" />
                            </div>

                            <div className="ml-3 w-3 h-3 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse mt-2 flex-shrink-0" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    // ---------------------------------------
    // Empty notifications
    // ---------------------------------------
    if (notificationList.length === 0) {
        return (
            <div className="p-6 text-center bg-[var(--bg-color)] text-[var(--text-color)] text-xl">
                No Notifications
            </div>
        );
    }

    // ---------------------------------------
    // Notification UI
    // ---------------------------------------
    return (
        <div className="container mx-auto lg:max-w-xl w-full flex-1 mt-6 px-4">
            <h2 className="text-2xl font-bold mb-4 bg-[var(--bg-color)] text-[var(--text-color)]">
                Notifications
            </h2>

            <ul className="space-y-3">
                {notificationList
                    .slice(0, visibleCount)
                    .map((n) => {
                        const avatar = getAvatar(n);
                        const notificationName =
                            getNotificationName(n);

                        const isImage =
                            typeof avatar === "string" &&
                            avatar.length > 0 &&
                            (
                                avatar.startsWith("http://") ||
                                avatar.startsWith("https://") ||
                                avatar.startsWith("/")
                            );

                        const avatarColor =
                            getColor(notificationName);

                        return (
                            <li
                                key={n.id}
                                onClick={() => handleClick(n)}
                                className={`flex items-start p-4 rounded-lg shadow-sm cursor-pointer border transition-all duration-200 ${
                                    n.read
                                        ? "bg-[var(--bg-color)] text-[var(--text-color)] border-green-200 hover:shadow-md"
                                        : "border-blue-800 border-2 hover:shadow-md"
                                }`}
                            >
                                {/* Avatar */}
                                <div className="relative flex-shrink-0 mr-3">
                                    {isImage ? (
                                        <img
                                            src={avatar}
                                            alt={notificationName}
                                            className="w-12 h-12 rounded-full object-cover"
                                        />
                                    ) : (
                                        <div
                                            className={`w-12 h-12 rounded-full ${avatarColor} flex items-center justify-center text-white font-semibold text-xl`}
                                        >
                                            {getInitial(notificationName)}
                                        </div>
                                    )}
                                </div>

                                {/* Notification content */}
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm">
                                        {renderMessage(n)}
                                    </p>

                                    <span className="text-xs mt-1 block">
                                        {formatDate(n.created_at)}
                                    </span>
                                </div>

                                {/* Unread indicator */}
                                {!n.read && (
                                    <span className="ml-3 w-3 h-3 bg-blue-500 rounded-full mt-2 flex-shrink-0" />
                                )}
                            </li>
                        );
                    })}
            </ul>

            {/* Read more */}
            {visibleCount < notificationList.length && (
                <div className="text-center mt-6">
                    <button
                        type="button"
                        onClick={() =>
                            setVisibleCount((prev) => prev + 10)
                        }
                        className="px-6 py-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition duration-200"
                    >
                        Read More Notifications
                    </button>
                </div>
            )}
        </div>
    );
};

export default NotificationPage;
