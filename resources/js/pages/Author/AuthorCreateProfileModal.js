import React, { useEffect, useState } from "react";
import api from "../../Api/axios";
import toast from "react-hot-toast";
import {
    X,
    UserRound,
    ImagePlus,
    BookOpen,
    ShoppingBag,
    Plus,
    Trash2,
    Loader2,
    Save,
    Send,
    ExternalLink,
    Wallet,
} from "lucide-react";

const STORAGE_URL = "http://127.0.0.1:8000/storage";

const initialForm = {
    username: "",
    display_name: "",
    bio: "",
    website: "",
    specialization: "",
};

export default function AuthorCreateProfileModal({
    profile,
    onClose,
    onSaved,
}) {
    const [activeSection, setActiveSection] = useState("story");

    const [form, setForm] = useState(initialForm);
    const [coverImage, setCoverImage] = useState(null);
    const [coverPreview, setCoverPreview] = useState("");

    const [story, setStory] = useState("");
    const [publishingStory, setPublishingStory] = useState(false);

    const [savingProfile, setSavingProfile] = useState(false);
    

    const [purchaseForm, setPurchaseForm] = useState({
        title: "",
        amount: "",
        description: "",
        currency: ""
    });

    const [savingPurchase, setSavingPurchase] = useState(false);
    const [purchaseContents, setPurchaseContents] = useState([]);
    const [loadingPurchases, setLoadingPurchases] = useState(true);
    const [deletingId, setDeletingId] = useState(null);
    const [visibility, setVisibility] = useState("public");
    
    useEffect(() => {
        if (profile) {
            setForm({
                username: profile.username || "",
                display_name: profile.display_name || "",
                bio: profile.bio || "",
                website: profile.website || "",
                specialization: profile.specialization || "",
            });

            if (profile.cover_image) {
                setCoverPreview(
                    `${STORAGE_URL}/${profile.cover_image}`
                );
            }
        }

        loadPurchaseContents();
    }, [profile]);

    const loadPurchaseContents = async () => {
        setLoadingPurchases(true);

        try {
            const { data } = await api.get(
                "/api/author/purchase-content"
            );

            setPurchaseContents(data.contents || []);
        } catch (error) {
            console.error("Purchase content loading error:", error);

            toast.error(
                error.response?.data?.message ||
                "Unable to load purchase content."
            );
        } finally {
            setLoadingPurchases(false);
        }
    };


    const updateForm = (e) => {
        const { name, value } = e.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const updatePurchaseForm = (e) => {
        const { name, value } = e.target;

        setPurchaseForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const handleCoverChange = (e) => {
        const file = e.target.files?.[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            toast.error("Please select a valid image.");
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            toast.error("Cover image must not exceed 5MB.");
            return;
        }

        setCoverImage(file);

        const preview = URL.createObjectURL(file);
        setCoverPreview(preview);
    };

    // Publish story through the existing normal post system.
    const handlePublishStory = async (e) => {
        e.preventDefault();

        if (!story.trim()) {
            toast.error("Write something before publishing.");
            return;
        }

        setPublishingStory(true);

        try {
            await api.post("/api/posts", {
                content: story.trim(),
                visibility: visibility,
                post_type: "post",
            });

            toast.success("Your story has been published.");
            setStory("");
            setActiveSection("profile");
        } catch (error) {
            console.error(
                "Author story publishing error:",
                error.response?.data || error
            );

            toast.error(
                error.response?.data?.message ||
                "Unable to publish your story."
            );
        } finally {
            setPublishingStory(false);
        }
    };

    // Create or update author profile.
    const handleSaveProfile = async (e) => {
        e.preventDefault();

        if (!form.username.trim() || !form.display_name.trim()) {
            toast.error("Username and display name are required.");
            return;
        }

        const data = new FormData();

        Object.entries(form).forEach(([key, value]) => {
            data.append(key, value || "");
        });

        if (coverImage) {
            data.append("cover_image", coverImage);
        }

        setSavingProfile(true);

        try {
            const response = await api.post(
                "/api/author/profile",
                data,
                {
                    headers: {
                        "Content-Type": "multipart/form-data",
                    },
                }
            );

            toast.success(
                response.data.message || "Profile saved successfully."
            );

            onSaved?.(response.data.profile);
        } catch (error) {
            console.error(
                "Author profile save error:",
                error.response?.data || error
            );

            const errors = error.response?.data?.errors;

            if (errors) {
                Object.values(errors)
                    .flat()
                    .forEach((message) => toast.error(message));
            } else {
                toast.error(
                    error.response?.data?.message ||
                    "Unable to save author profile."
                );
            }
        } finally {
            setSavingProfile(false);
        }
    };

    // Create purchase content.
    const handleCreatePurchase = async (e) => {
        e.preventDefault();

        if (
            !purchaseForm.title.trim() ||
            !purchaseForm.description.trim() ||
            !purchaseForm.amount ||
            !purchaseForm.currency
        ) {
            toast.error("Complete all purchase content fields.");
            return;
        }

        if (Number(purchaseForm.amount) <= 0) {
            toast.error("Enter a valid purchase amount.");
            return;
        }

        setSavingPurchase(true);

        try {
            const { data } = await api.post(
                "/api/author/purchase-content",
                {
                    title: purchaseForm.title.trim(),
                    currency: purchaseForm.currency.trim(),
                    amount: Number(purchaseForm.amount),
                    description: purchaseForm.description.trim(),
                }
            );

            setPurchaseContents((previous) => [
                data.content,
                ...previous,
            ]);

            setPurchaseForm({
                title: "",
                amount: "",
                description: "",
                currency: "",
            });

            toast.success(
                data.message || "Purchase content created successfully."
            );
        } catch (error) {
            console.error(
                "Purchase content creation error:",
                error.response?.data || error
            );

            toast.error(
                error.response?.data?.message ||
                "Unable to create purchase content."
            );
        } finally {
            setSavingPurchase(false);
        }
    };

    // Delete purchase content.
    const handleDeletePurchase = async (id) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this purchase content?"
        );

        if (!confirmed) return;

        setDeletingId(id);

        try {
            const { data } = await api.delete(
                `/api/author/purchase-content/${id}`
            );

            setPurchaseContents((previous) =>
                previous.filter((item) => item.id !== id)
            );

            toast.success(
                data.message || "Purchase content deleted."
            );
        } catch (error) {
            console.error(
                "Purchase content deletion error:",
                error.response?.data || error
            );

            toast.error(
                error.response?.data?.message ||
                "Unable to delete purchase content."
            );
        } finally {
            setDeletingId(null);
        }
    };

    const sections = [
        {
            id: "story",
            label: "Create Story",
            icon: BookOpen,
        },
        {
            id: "profile",
            label: profile ? "Edit Profile" : "Create Profile",
            icon: UserRound,
        },
        {
            id: "purchase",
            label: "Purchase Content",
            icon: ShoppingBag,
        },
    ];

    return (
        <div
            className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="w-full max-w-3xl max-h-[95vh] flex flex-col bg-white 
            dark:bg-gray-950 text-gray-900 dark:text-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden">

                {/* HEADER */}
                <div className="flex items-center justify-between gap-3 p-4 sm:p-6 border-b border-gray-200 dark:border-gray-800">
                    <div className="min-w-0">
                        <h2 className="text-lg sm:text-xl font-bold">
                            {profile
                                ? "Manage Author Profile"
                                : "Create Author Profile"}
                        </h2>

                        <p className="text-xs sm:text-sm  mt-1">
                            Manage your stories, profile and paid content.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-800"
                    >
                        <X size={21} />
                    </button>
                </div>

                {/* NAVIGATION */}
                <div className="px-3 sm:px-5 pt-4">
                    <div className="grid grid-cols-3 gap-2 bg-gray-100 dark:bg-gray-900 p-1.5 rounded-xl">
                        {sections.map((section) => {
                            const Icon = section.icon;
                            const active = activeSection === section.id;

                            return (
                                <button
                                    key={section.id}
                                    type="button"
                                    onClick={() => setActiveSection(section.id)}
                                    className={`
                                        flex flex-col sm:flex-row items-center justify-center gap-1.5
                                        px-2 py-3 rounded-lg text-[11px] sm:text-sm font-semibold
                                        transition
                                        ${active
                                            ? "bg-white dark:bg-gray-800 text-green-700 dark:text-green-400 shadow-sm"
                                            : " hover:text-gray-900 dark:hover:text-white"
                                        }
                                    `}
                                >
                                    <Icon size={17} />
                                    <span className="text-center">
                                        {section.label}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* BODY */}
                <div className="flex-1 overflow-y-auto overflow-y-auto
  scrollbar scrollbar-thumb-gray-200 scrollbar-track-transparent scrollbar-thin p-3 sm:p-6">

                    {/* CREATE STORY */}
                    {activeSection === "story" && (
                        <div>
                            <div className="mb-2">
                                <div className="flex items-center gap-2">
                                    <BookOpen className="text-green-600" />
                                    <h3 className="font-bold text-lg">
                                        Create Story or Write-up
                                    </h3>
                                </div>

                                <p className="text-sm  mt-2">
                                    Share your knowledge with your audience.
                                    Your story will be published as a normal post.
                                </p>
                            </div>

                            <form onSubmit={handlePublishStory}>
                                <div className="border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden">
                                    <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
                                        <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                                            <UserRound className="text-green-700 dark:text-green-400" />
                                        </div>

                                        <div>
                                            <p className="font-semibold text-sm">
                                                {profile?.display_name || "Your Author Name"}
                                            </p>

                                            <p className="text-xs ">
                                                Author write-up
                                            </p>
                                        </div>
                                    </div>

                                    <textarea
                                        value={story}
                                        onChange={(e) => setStory(e.target.value)}
                                        rows={9}
                                        maxLength={10000}
                                        placeholder="Write your story, knowledge or message here..."
                                        className="w-full no-scrollbar resize-y min-h-[180px] p-4 outline-none bg-white dark:bg-gray-950 text-sm leading-7 placeholder:text-gray-400"
                                    />

                                    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-gray-200 dark:border-gray-700">
                                        <span className="text-xs text-gray-400">
                                            {story.length}/10,000 characters
                                        </span>

                                        <button
                                            type="submit"
                                            disabled={publishingStory || !story.trim()}
                                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-xl text-sm font-semibold"
                                        >
                                            {publishingStory ? (
                                                <Loader2 size={17} className="animate-spin" />
                                            ) : (
                                                <Send size={17} />
                                            )}

                                            {publishingStory
                                                ? "Publishing..."
                                                : "Publish Story"}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </div>
                    )}

                    {/* PROFILE FORM */}
                    {activeSection === "profile" && (
                        <div>
                            <div className="mb-5">
                                <div className="flex items-center gap-2">
                                    <UserRound className="text-green-600" />
                                    <h3 className="font-bold text-lg">
                                        {profile ? "Edit Your Profile" : "Create Your Profile"}
                                    </h3>
                                </div>

                                <p className="text-sm  mt-2">
                                    These details will appear on your public author page.
                                </p>
                            </div>

                            <form
                                onSubmit={handleSaveProfile}
                                className="space-y-5"
                            >
                                {/* COVER IMAGE */}
                                <div>
                                    <label className="block text-sm font-semibold mb-2">
                                        Author Cover Book
                                    </label>

                                    <label className="block cursor-pointer">
                                        <div className="h-40 sm:h-52 rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 overflow-hidden bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
                                            {coverPreview ? (
                                                <img
                                                    src={coverPreview}
                                                    alt="Author cover"
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <div className="text-center text-gray-400">
                                                    <ImagePlus size={30} className="mx-auto mb-2" />
                                                    <p className="text-sm font-medium">
                                                        Choose cover image
                                                    </p>
                                                    <p className="text-xs mt-1">
                                                        JPG, PNG or WEBP · Max 5MB
                                                    </p>
                                                </div>
                                            )}
                                        </div>

                                        <input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            onChange={handleCoverChange}
                                            className="hidden"
                                        />
                                    </label>
                                </div>

                                <div className="grid sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold mb-2">
                                            Username
                                        </label>

                                        <input
                                            name="username"
                                            value={form.username}
                                            onChange={updateForm}
                                            placeholder="e.g. islamicwriter"
                                            required
                                            className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 text-sm outline-none focus:border-green-500"
                                        />

                                        <p className="text-xs text-gray-400 mt-1">
                                            Used in your public profile URL.
                                        </p>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-semibold mb-2">
                                            Display Name
                                        </label>

                                        <input
                                            name="display_name"
                                            value={form.display_name}
                                            onChange={updateForm}
                                            placeholder="Your author name"
                                            required
                                            className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 text-sm outline-none focus:border-green-500"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold mb-2">
                                        Specialization
                                    </label>

                                    <input
                                        name="specialization"
                                        value={form.specialization}
                                        onChange={updateForm}
                                        placeholder="e.g. Islamic Studies, History, Education"
                                        className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 text-sm outline-none focus:border-green-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold mb-2">
                                        Biography
                                    </label>

                                    <textarea
                                        name="bio"
                                        value={form.bio}
                                        onChange={updateForm}
                                        rows={5}
                                        maxLength={2000}
                                        placeholder="Tell readers about yourself..."
                                        className="w-full resize-y no-scrollbar rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 text-sm outline-none focus:border-green-500"
                                    />

                                    <p className="text-xs text-gray-400 mt-1 text-right">
                                        {form.bio.length}/2000
                                    </p>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold mb-2">
                                        Website
                                    </label>

                                    <input
                                        type="url"
                                        name="website"
                                        value={form.website}
                                        onChange={updateForm}
                                        placeholder="https://example.com"
                                        className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 text-sm outline-none focus:border-green-500"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={savingProfile}
                                    className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-xl p-3.5 font-semibold"
                                >
                                    {savingProfile ? (
                                        <Loader2 size={18} className="animate-spin" />
                                    ) : (
                                        <Save size={18} />
                                    )}

                                    {savingProfile
                                        ? "Saving Profile..."
                                        : "Save Author Profile"}
                                </button>
  
                            </form>
                        </div>
                    )}

                    {/* PURCHASE CONTENT */}
                    {activeSection === "purchase" && (
                        <div>
                            <div className="mb-5">
                                <div className="flex items-center gap-2">
                                    <ShoppingBag className="text-amber-600" />
                                    <h3 className="font-bold text-lg">
                                        Create Purchase Content
                                    </h3>
                                </div>

                                <p className="text-sm  mt-2">
                                    Add content that readers can purchase from your public author page.
                                </p>
                            </div>

                            {!profile && (
                                <div className="mb-5 p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 text-sm">
                                    Save your author profile before creating purchase content.
                                </div>
                            )}

                            <form
                                onSubmit={handleCreatePurchase}
                                className="space-y-4 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 sm:p-5"
                            >
                                <div>
                                    <label className="block text-sm font-semibold mb-2">
                                        Content Title
                                    </label>

                                    <input
                                        name="title"
                                        value={purchaseForm.title}
                                        onChange={updatePurchaseForm}
                                        placeholder="e.g. Complete Islamic Studies Guide"
                                        maxLength={200}
                                        required
                                        className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 text-sm outline-none focus:border-green-500"
                                    />
                                </div>

                                 <div>
                                    <label className="block text-sm font-semibold mb-2">
                                        Currency
                                    </label>

                                    <select
                                        name="currency"
                                        value={purchaseForm.currency}
                                        onChange={updatePurchaseForm}
                                        required
                                        className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 text-sm outline-none focus:border-green-500"
                                    >
                                        <option value="">Currency</option>
                                        <option value="$">USD ($)</option>
                                        <option value="₦">NGN (₦)</option>
                                        <option value="€">EUR (€)</option>
                                        </select>
                                </div>
 
                                <div>
                                    <label className="block text-sm font-semibold mb-2">
                                        Purchase Amount  
                                    </label>

                                    <div className="relative">
                                        <input
                                            type="number"
                                            name="amount"
                                            value={purchaseForm.amount}
                                            onChange={updatePurchaseForm}
                                            min="0.01"
                                            step="0.01"
                                            placeholder="5000"
                                            required
                                            className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 pl-9 text-sm outline-none focus:border-green-500"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold mb-2">
                                        Short Description
                                    </label>

                                    <textarea
                                        name="description"
                                        value={purchaseForm.description}
                                        onChange={updatePurchaseForm}
                                        rows={3}
                                        maxLength={1000}
                                        placeholder="Briefly explain what buyers will receive..."
                                        required
                                        className="w-full resize-y rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 text-sm outline-none focus:border-green-500"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={savingPurchase || !profile}
                                    className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-xl p-3.5 font-semibold"
                                >
                                    {savingPurchase ? (
                                        <Loader2 size={18} className="animate-spin" />
                                    ) : (
                                        <Plus size={18} />
                                    )}

                                    {savingPurchase
                                        ? "Creating..."
                                        : "Create Purchase Content"}
                                </button>
                            </form>

                            {/* EXISTING PURCHASE CONTENT */}
                            <div className="mt-8">
                                <div className="flex items-center justify-between gap-3 mb-4">
                                    <div>
                                        <h4 className="font-bold">
                                            Your Purchase Content
                                        </h4>

                                        <p className="text-xs  mt-1">
                                            Manage content listed on your author page.
                                        </p>
                                    </div>

                                    <span className="text-xs font-semibold bg-gray-100 dark:bg-gray-800 px-3 py-1.5 rounded-full">
                                        {purchaseContents.length} items
                                    </span>
                                </div>

                                {loadingPurchases ? (
                                    <div className="py-8 flex justify-center">
                                        <Loader2 className="animate-spin text-green-600" />
                                    </div>
                                ) : purchaseContents.length === 0 ? (
                                    <div className="text-center py-10 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700">
                                        <ShoppingBag
                                            size={32}
                                            className="mx-auto text-gray-400"
                                        />

                                        <p className="font-semibold mt-3">
                                            No purchase content yet
                                        </p>

                                        <p className="text-xs  mt-1">
                                            Your created content will appear here.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {purchaseContents.map((item) => (
                                            <div
                                                key={item.id}
                                                className="flex items-start gap-3 p-4 rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900"
                                            >
                                                <div className="w-10 h-10 shrink-0 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                                                    <Wallet className="text-amber-700 dark:text-amber-400" />
                                                </div>

                                                <div className="flex-1 min-w-0">
                                                    <h5 className="font-semibold text-sm break-words">
                                                        {item.title}
                                                    </h5>

                                                    <p className="text-green-700 dark:text-green-400 font-bold text-sm mt-1">
                                                        {item.currency}{Number(item.amount).toLocaleString("en-NG")}
                                                    </p>

                                                    <p className="text-xs  mt-2 whitespace-pre-wrap break-words">
                                                        {item.description}
                                                    </p>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => handleDeletePurchase(item.id)}
                                                    disabled={deletingId === item.id}
                                                    title="Delete purchase content"
                                                    className="shrink-0 w-9 h-9 flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-50"
                                                >
                                                    {deletingId === item.id ? (
                                                        <Loader2 size={17} className="animate-spin" />
                                                    ) : (
                                                        <Trash2 size={17} />
                                                    )}
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                        
                {/* FOOTER */}
                <div className="border-t border-gray-200 dark:border-gray-800 p-3 sm:px-6 flex justify-between items-center gap-3">
                    {profile?.username ? (
                        <a
                            href={`/authors/${profile.username}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 text-sm text-green-700 dark:text-green-400 font-semibold hover:underline"
                        >
                            <ExternalLink size={15} />
                            Public page
                        </a>
                    ) : (
                        <span className="text-xs text-gray-400">
                            Create your profile to get a public page.
                        </span>
                    )}

                    <button
                        type="button"
                        onClick={onClose}
                        className="px-5 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-sm font-semibold"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}