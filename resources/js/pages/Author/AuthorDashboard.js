import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    UserRound,
    Edit3,
    ExternalLink,
    Plus,
    BookOpen,
    ShoppingBag,
    Loader2,
    RefreshCw,
    Sparkles,
    Copy,
    X,
    Check,
} from "lucide-react";
import toast from "react-hot-toast";

import api from "../../Api/axios";
import AuthorCreateProfileModal from "./AuthorCreateProfileModal";

const STORAGE_URL = "http://127.0.0.1:8000/storage";

export default function AuthorDashboard() {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);

    const [showProfileModal, setShowProfileModal] = useState(false);
    const [showLinkModal, setShowLinkModal] = useState(false);

    const [generatingLink, setGeneratingLink] = useState(false);
    const [copied, setCopied] = useState(false);

    // Always read the permanent public URL from the author's upgrade.
    const publicUrl = profile?.upgrade?.subscription_url || "";

    // --------------------------------------------------
    // LOAD AUTHOR PROFILE
    // --------------------------------------------------
    const loadProfile = async () => {
        setLoading(true);

        try {
            const { data } = await api.get("/api/author/profile");

            setProfile(data.profile || null);
        } catch (error) {
            if (error.response?.status === 404) {
                setProfile(null);
            } else {
                toast.error(
                    error.response?.data?.message ||
                    "Unable to load author profile."
                );
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadProfile();
    }, []);

    // --------------------------------------------------
    // PROFILE SAVED
    // --------------------------------------------------
    const handleProfileSaved = async () => {
        await loadProfile();
        setShowProfileModal(false);
    };

    // --------------------------------------------------
    // GENERATE PUBLIC AUTHOR LINK
    // --------------------------------------------------
    const handleGeneratePublicLink = async () => {
        if (!profile?.username) {
            toast.error("Create and save your author profile first.");
            return;
        }

        if (publicUrl) {
            setShowLinkModal(false);
            return;
        }

        setGeneratingLink(true);

        try {
            const { data } = await api.post(
                "/api/author/generate-public-link"
            );

            const generatedUrl = data.public_url;

            if (!generatedUrl) {
                throw new Error("The server did not return the public URL.");
            }

            // Update the existing profile immediately.
            setProfile((previous) => ({
                ...previous,
                upgrade: {
                    ...previous?.upgrade,
                    subscription_url: generatedUrl,
                },
            }));

            setShowLinkModal(false);
            toast.success("Public author profile link generated.");
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                "Unable to generate public author link."
            );
        } finally {
            setGeneratingLink(false);
        }
    };

    // --------------------------------------------------
    // COPY PUBLIC AUTHOR LINK
    // --------------------------------------------------
    const handleCopyPublicLink = async () => {
        if (!publicUrl) {
            toast.error("No public profile link is available.");
            return;
        }

        try {
            await navigator.clipboard.writeText(publicUrl);

            setCopied(true);
            toast.success("Author profile link copied.");

            setTimeout(() => {
                setCopied(false);
            }, 2000);
        } catch {
            toast.error("Unable to copy the link.");
        }
    };

    // --------------------------------------------------
    // IMAGE URL
    // --------------------------------------------------
    const getCoverImage = () => {
        if (!profile?.cover_image) return null;

        if (
            profile.cover_image.startsWith("http://") ||
            profile.cover_image.startsWith("https://")
        ) {
            return profile.cover_image;
        }

        return `${STORAGE_URL}/${profile.cover_image}`;
    };

    // --------------------------------------------------
    // LOADING
    // --------------------------------------------------
    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[var(--bg-color)]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="animate-spin" size={32} />
                    <p className="text-sm text-[var(--text-color)]">
                        Loading author dashboard
                    </p>
                </div>
            </div>
        );
    }

    // --------------------------------------------------
    // NO AUTHOR PROFILE
    // --------------------------------------------------
    if (!profile) {
        return (
            <div className="min-h-screen lg:ml-64 bg-[var(--bg-color)] text-[var(--text-color)] p-4">
                <div className="max-w-3xl mx-auto mt-10">
                    <div className="rounded-2xl border border-gray-200 dark:border-gray-700 p-8 text-center shadow-sm">
                        <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto mb-4">
                            <BookOpen size={30} />
                        </div>

                        <h2 className="text-xl font-bold mb-2">
                            Create Your Author Profile
                        </h2>

                        <p className="text-sm  mb-6">
                            Set up your author profile before generating
                            your public author profile link.
                        </p>

                        <button
                            type="button"
                            onClick={() => setShowProfileModal(true)}
                            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-black text-white hover:bg-gray-800 transition"
                        >
                            <Plus size={18} />
                            Create Author Profile
                        </button>
                    </div>
                </div>

                {showProfileModal && (
                    <AuthorCreateProfileModal
                        profile={null}
                        onClose={() => setShowProfileModal(false)}
                        onSaved={handleProfileSaved}
                    />
                )}
            </div>
        );
    }

    // --------------------------------------------------
    // DASHBOARD
    // --------------------------------------------------
    return (
        <div className="min-h-screen lg:ml-64 bg-[var(--bg-color)] text-[var(--text-color)] p-3 sm:p-5">
            <div className="max-w-6xl mx-auto space-y-5">

                {/* HEADER */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold">
                            Author Dashboard
                        </h1>

                        <p className="text-sm  mt-1">
                            Manage your author profile and content.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={loadProfile}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800"
                    >
                        <RefreshCw size={16} />
                        Refresh
                    </button>
                </div>

                {/* AUTHOR PROFILE CARD */}
                <div className="rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-700 shadow-sm">

                    {/* COVER */}
                    <div className="h-36 sm:h-48 bg-gray-200 dark:bg-gray-800 relative">
                        {getCoverImage() && (
                            <img
                                src={getCoverImage()}
                                alt="Author cover"
                                className="w-full h-full object-cover"
                            />
                        )}

                        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                    </div>

                    <div className="p-4 sm:p-6">

                        {/* AUTHOR DETAILS */}
                        <div className="flex flex-col sm:flex-row sm:items-start gap-4">

                            <div className="w-20 h-20 rounded-2xl bg-gray-100 dark:bg-gray-800 border-4 border-[var(--bg-color)] flex items-center justify-center -mt-12 relative shrink-0">
                                <UserRound size={35} />
                            </div>

                            <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="text-xl font-bold">
                                        {profile.display_name || "Author"}
                                    </h2>

                                    <span className="text-xs px-2 py-1 rounded-full bg-green-100 text-green-700 font-semibold">
                                        Author
                                    </span>
                                </div>

                                <p className="text-sm  mt-1">
                                    @{profile.username}
                                </p>

                                {profile.specialization && (
                                    <p className="text-sm mt-2 font-medium">
                                        {profile.specialization}
                                    </p>
                                )}

                                {profile.bio && (
                                    <p className="text-sm  mt-3 whitespace-pre-line">
                                        {profile.bio}
                                    </p>
                                )}

                                {profile.website && (
                                    <a
                                        href={profile.website}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline mt-2"
                                    >
                                        <ExternalLink size={14} />
                                        Visit Website
                                    </a>
                                )}
                            </div>
                        </div>

                        {/* ACTION BUTTONS */}
                        <div className="flex flex-wrap items-center gap-2 mt-6">

                            {/* MANAGE AUTHOR */}
                            <button
                                type="button"
                                onClick={() => setShowProfileModal(true)}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-black text-white hover:bg-gray-800 transition"
                            >
                                <Edit3 size={16} />
                                Manage Author
                            </button>

                            {/* GENERATE LINK: ONLY BEFORE LINK EXISTS */}
                            {!publicUrl && (
                                <button
                                    type="button"
                                    onClick={() => setShowLinkModal(true)}
                                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
                                >
                                    <ExternalLink size={16} />
                                    Generate Profile Link
                                </button>
                            )}

                           
                            {/* VIEW PUBLIC PAGE */}
                            <Link
                                to={`/authors/${profile.username}`}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
                            >
                                <ExternalLink size={16} />
                                View Public Page
                            </Link>
                        </div>

                        {/* PUBLIC LINK DISPLAY */}
                        {publicUrl && (
                            <div className="mt-5 p-3 rounded-xl border border-gray-200 dark:border-gray-700">
                                <p className="text-sm font-semibold mb-2">
                                    Public Author Profile Link
                                </p>

                                <div className="flex flex-col sm:flex-row gap-2">
                                    <a
                                        href={publicUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="min-w-0 flex-1 text-sm text-blue-600 hover:underline p-2 break-all rounded-lg bg-gray-50 dark:bg-gray-800"
                                    >
                                        {publicUrl}
                                    </a>

                                    <button
                                        type="button"
                                        onClick={handleCopyPublicLink}
                                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-gray-900 text-white hover:bg-black shrink-0"
                                    >
                                        {copied ? (
                                            <Check size={15} />
                                        ) : (
                                            <Copy size={15} />
                                        )}

                                        {copied ? "Copied" : "Copy"}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* AUTHOR MANAGEMENT INFORMATION */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                    <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-800">
                                <BookOpen size={20} />
                            </div>

                            <h3 className="font-semibold">
                                Stories and Write-ups
                            </h3>
                        </div>

                        <p className="text-sm ">
                            Create and manage your author stories and
                            write-ups.
                        </p>

                        <button
                            type="button"
                            onClick={() => setShowProfileModal(true)}
                            className="mt-4 text-sm font-semibold inline-flex items-center gap-2 hover:underline"
                        >
                            Manage Stories
                            <ExternalLink size={14} />
                        </button>
                    </div>

                    <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-800">
                                <ShoppingBag size={20} />
                            </div>

                            <h3 className="font-semibold">
                                Purchase Content
                            </h3>
                        </div>

                        <p className="text-sm ">
                            Add and manage content that readers can
                            purchase from your author profile.
                        </p>

                        <button
                            type="button"
                            onClick={() => setShowProfileModal(true)}
                            className="mt-4 text-sm font-semibold inline-flex items-center gap-2 hover:underline"
                        >
                            Manage Purchase Content
                            <ExternalLink size={14} />
                        </button>
                    </div>
                </div>
            </div>

            {/* AUTHOR PROFILE / CONTENT MODAL */}
            {showProfileModal && (
                <AuthorCreateProfileModal
                    profile={profile}
                    onClose={() => setShowProfileModal(false)}
                    onSaved={handleProfileSaved}
                />
            )}

            {/* GENERATE PUBLIC LINK MODAL */}
            {showLinkModal && (
                <div className="fixed inset-0 z-[9999] bg-black/60 flex items-center justify-center p-4">
                    <div className="w-full max-w-md rounded-2xl bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-2xl border border-gray-200 dark:border-gray-700">

                        <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700">
                            <div className="flex items-center gap-2">
                                <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-800">
                                    <Sparkles size={19} />
                                </div>

                                <h3 className="font-bold">
                                    Generate Profile Link
                                </h3>
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowLinkModal(false)}
                                disabled={generatingLink}
                                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <div className="p-5">
                            <p className="text-sm text-gray-600 dark:text-gray-300 leading-6">
                                Generate a permanent public link for your
                                author profile. You can share this link with
                                readers so they can visit your public author
                                page.
                            </p>

                            <div className="mt-4 p-3 rounded-lg bg-gray-100 dark:bg-gray-800">
                                <p className="text-xs  mb-1">
                                    Your public profile address
                                </p>

                                <p className="text-sm font-medium break-all">
                                    /authors/{profile.username}
                                </p>
                            </div>

                            <div className="flex items-center justify-end gap-2 mt-6">
                                <button
                                    type="button"
                                    onClick={() => setShowLinkModal(false)}
                                    disabled={generatingLink}
                                    className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    onClick={handleGeneratePublicLink}
                                    disabled={generatingLink}
                                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-black text-white hover:bg-gray-800 disabled:opacity-60"
                                >
                                    {generatingLink && (
                                        <Loader2
                                            size={16}
                                            className="animate-spin"
                                        />
                                    )}

                                    {generatingLink
                                        ? "Generating..."
                                        : "Generate Link"}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
