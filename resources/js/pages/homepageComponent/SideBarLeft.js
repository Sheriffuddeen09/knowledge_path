
import { useState, useEffect, useRef } from "react";
import { linkList, islamicApps } from "./LinkData";
import JobProfileModal from "../../job/JobProfileModal";
import {
    Briefcase,
    PlusCircle,
    Search,
    CheckCircle2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../layout/AuthProvider";
import CreateAdvertisementModal from "../../advertisement/CreateAdvertisementModal";
import CreateJobModal from "../../job/CreateJobModal";
import CreatePostHome from "../post/CreatePostHome";

export default function SidebarLeft({
    fetchJobProfile,
    show,
    setShow,
    jobProfile,
    showSuccessModal,
    setShowSuccessModal,
    setShowAdvertisement,
    showAdvertisement,
    showJobCreate,
    setShowJobCreate,
    videoCount,
    handleVideoClick,
    handlePostCreated}) {

    const [showCreatePost, setShowCreatePost] = useState(false);

    const [showAppDownload, setShowAppDownload] = useState(true);
    const [seeMoreApps, setSeeMoreApps] = useState(false);

    const navigate = useNavigate();
    const authUser = useAuth();

    const [successMessage, setSuccessMessage] = useState("");
    const [showHeader, setShowHeader] = useState(true);

    const lastScrollY = useRef(0);
    const scrollTimeout = useRef(null);

    const [isScrolling, setIsScrolling] = useState(false);
    const scrollTimerRef = useRef(null);

    const handleMessagesScroll = () => {
        setIsScrolling(true);

        clearTimeout(scrollTimerRef.current);

        scrollTimerRef.current = setTimeout(() => {
            setIsScrolling(false);
        }, 700);
    };

    useEffect(() => {
        return () => {
            clearTimeout(scrollTimerRef.current);
            clearTimeout(scrollTimeout.current);
        };
    }, []);

    useEffect(() => {
        const handleScroll = () => {
            const currentScrollY = window.scrollY;

            if (currentScrollY <= 10) {
                setShowHeader(true);
                lastScrollY.current = currentScrollY;
                return;
            }

            if (currentScrollY > lastScrollY.current) {
                setShowHeader(false);
            }

            if (currentScrollY < lastScrollY.current) {
                setShowHeader(true);
            }

            lastScrollY.current = currentScrollY;

            clearTimeout(scrollTimeout.current);

            scrollTimeout.current = setTimeout(() => {
                setShowHeader(true);
            }, 500);
        };

        window.addEventListener("scroll", handleScroll, {
            passive: true,
        });

        return () => {
            window.removeEventListener("scroll", handleScroll);
            clearTimeout(scrollTimeout.current);
        };
    }, []);

    const handleJobCreated = (job) => {

        setShowJobCreate(false);

        setSuccessMessage(
            "🎉 Job created successfully. It is now waiting for admin approval."
        );

        setTimeout(() => {
            setSuccessMessage("");
        }, 5000);

    };

    const filteredLinks = linkList.filter((item) => {

        if (
            item.admin_choice &&
            item.admin_choice !== authUser?.admin_choice
        ) {
            return false;
        }

        return true;
    });

    const isPendingProfile = !jobProfile;
    const isApprovedProfile = jobProfile;

    return (
        <>

            <aside
                onScroll={handleMessagesScroll}
                className={`
                    fixed hidden sm:block
                    top-[75px] left-2
                    h-[90vh] w-72
                    shadow-md p-4 z-40
                    bg-[var(--bg-color)]
                    text-[var(--text-color)] border-r
                    transform transition-transform duration-300
                    overflow-y-auto
                    scrollbar-thin
                    scrollbar-track-transparent
                    ${
                        isScrolling
                            ? "scrollbar-thumb-gray-200"
                            : "scrollbar-thumb-transparent"
                    }
                `}
            >

                <div className="mb-6">

                    <ul>

                        {filteredLinks.map((list) => (

                            list.jobAction ? (

                                // JOB PROFILE / FIND JOB

                                <li
                                    key={list.id}
                                    onClick={() => {

                                        if (isPendingProfile) {
                                            setShow(true);
                                            return;
                                        }

                                        if (
                                            isApprovedProfile &&
                                            jobProfile?.type === "creator"
                                        ) {
                                            setShowJobCreate(true);
                                            return;
                                        }

                                        if (
                                            isApprovedProfile &&
                                            jobProfile?.type === "finder"
                                        ) {
                                            navigate("/job-finder");
                                            return;
                                        }

                                    }}
                                    className="
                                        flex items-center gap-3 p-2
                                        hover:border border-green-700
                                        rounded-lg transition cursor-pointer
                                    "
                                >

                                    <div
                                        className="
                                            w-8 h-8 flex items-center
                                            justify-center rounded-full
                                            text-[var(--text-color)]
                                            text-lg font-semibold
                                        "
                                    >

                                        {isPendingProfile ? (
                                            <Briefcase size={22} />
                                        ) : jobProfile?.type === "creator" ? (
                                            <PlusCircle size={22} />
                                        ) : (
                                            <Search size={22} />
                                        )}

                                    </div>

                                    <div className="flex flex-col">

                                        <span
                                            className="
                                                text-[var(--text-color)]
                                                text-sm
                                            "
                                        >
                                            {isPendingProfile
                                                ? "Post / Find Halal Job"
                                                : jobProfile?.type === "creator"
                                                    ? "Post Job"
                                                    : "Find Job"}
                                        </span>

                                    </div>

                                </li>

                            ) : (

                                // OTHER SIDEBAR ITEMS

                                <li key={list.id}>

                                    <div
                                        onClick={() => {

                                            // CREATE POST
                                            if (list.createPost) {
                                                setShowCreatePost(
                                                    (prev) => !prev
                                                );
                                                return;
                                            }

                                            // ADVERTISEMENT
                                            if (list.toggle) {
                                                setShowAdvertisement(
                                                    !showAdvertisement
                                                );
                                                return;
                                            }

                                            // APP DOWNLOAD
                                            if (list.appDownload) {
                                                setShowAppDownload(
                                                    !showAppDownload
                                                );
                                                return;
                                            }

                                            // VIDEO
                                            if (list.link === "/post/video") {
                                                handleVideoClick();
                                                navigate(list.link);
                                                return;
                                            }

                                            // NORMAL NAVIGATION bold
                                            if (list.link) {
                                                navigate(list.link);
                                            }

                                        }}
                                        className={`
                                            flex items-center gap-3 p-2
                                            rounded-lg transition
                                            cursor-pointer
                                            hover:border border-green-700
                                            ${
                                                list.createPost
                                                    ? "font-semibold"
                                                    : ""
                                            }
                                        `}
                                    >

                                        <div
                                            className="
                                                relative w-8 h-8
                                                flex items-center
                                                justify-center rounded-full
                                                text-[var(--text-color)]
                                                text-lg font-semibold
                                            "
                                        >

                                            {list.icon}

                                            {/* VIDEO COUNT */}
                                            {list.link === "/post/video" &&
                                                videoCount > 0 && (

                                                    <span
                                                        className="
                                                            absolute -top-2 -right-2
                                                            min-w-[18px] h-[18px]
                                                            flex items-center justify-center
                                                            bg-red-500 text-white
                                                            text-[10px]
                                                            px-1 rounded-full
                                                        "
                                                    >
                                                        {videoCount > 15
                                                            ? "15+"
                                                            : videoCount}
                                                    </span>

                                                )}

                                        </div>

                                        <div className="flex flex-col flex-1">

                                            <span
                                                className="
                                                    text-sm
                                                    text-[var(--text-color)]
                                                "
                                            >
                                                {list.name}
                                            </span>

                                        </div>

                                    </div>


                                    {/* ISLAMIC APP DOWNLOAD LIST */}

                                    {list.appDownload && showAppDownload && (

                                        <div className="ml-10 space-y-2">

                                            {(seeMoreApps
                                                ? islamicApps
                                                : islamicApps.slice(0, 5)
                                            ).map((app) => (

                                                <button
                                                    key={app.id}
                                                    type="button"
                                                    onClick={() =>
                                                        window.open(
                                                            app.link,
                                                            "_blank",
                                                            "noopener,noreferrer"
                                                        )
                                                    }
                                                    className="
                                                        w-full text-left
                                                        hover:border border-green-700
                                                        flex items-center gap-2
                                                        text-sm p-2 rounded-lg
                                                        text-[var(--text-color)]
                                                    "
                                                >

                                                    {app.icon}

                                                    <span>{app.name}</span>

                                                </button>

                                            ))}

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setSeeMoreApps(!seeMoreApps)
                                                }
                                                className="
                                                    text-sm font-semibold
                                                    text-blue-600 pb-2
                                                "
                                            >
                                                {seeMoreApps
                                                    ? "See Less"
                                                    : "See More"}
                                            </button>

                                        </div>

                                    )}

                                </li>

                            )

                        ))}

                    </ul>

                </div>

            </aside>


            {/* CREATE bold POST MODAL */}

            {showCreatePost && (

              <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3">
                <CreatePostHome
                    handlePostCreated={handlePostCreated}
                    onClose={() => setShowCreatePost(false)}
                />
            </div>
            )}
              


            {/* JOB PROFILE MODAL */}

            <JobProfileModal
                onClose={() => setShow(false)}
                show={show}
                fetchJobProfile={fetchJobProfile}
                showSuccessModal={showSuccessModal}
                setShowSuccessModal={setShowSuccessModal}
            />


            {/* JOB PROFILE SUCCESS MODAL */}

            {showSuccessModal && (

                <div
                    className="
                        fixed inset-0 z-50
                        flex items-center justify-center
                        bg-black/50 p-4
                    "
                >

                    <div
                        className="
                            bg-white rounded-3xl shadow-2xl
                            max-w-lg w-full p-8 text-center
                        "
                    >

                        <div
                            className="
                                w-20 h-20 rounded-full
                                bg-green-700 mx-auto
                                flex items-center justify-center mb-5
                            "
                        >

                            <CheckCircle2
                                size={50}
                                className="text-green-600"
                            />

                        </div>

                        <h2 className="text-2xl font-bold mb-3">
                            Thank You!
                        </h2>

                        <p className="text-gray-600 leading-7">
                            Your Job Profile has been
                            submitted successfully.
                        </p>

                        <p className="text-gray-600 leading-7 mt-3">
                            Please wait for platform
                            approval before you can
                            continue to post jobs or
                            search for jobs on our
                            platform.
                        </p>

                        <div
                            className="
                                mt-6 rounded-2xl
                                bg-blue-50 border border-blue-200
                                p-4 text-sm text-gray-700
                            "
                        >
                            Your profile is currently
                            under review. You will gain
                            access to job-related
                            features once it has been
                            approved.
                        </div>

                        <button
                            onClick={() =>
                                setShowSuccessModal(false)
                            }
                            className="
                                mt-8 bg-blue-600 text-white
                                px-8 py-3 rounded-xl
                                hover:bg-blue-700 transition-all
                            "
                        >
                            Continue
                        </button>

                    </div>

                </div>

            )}


            {/* ADVERTISEMENT MODAL */}

            {showAdvertisement && (

                <div>

                    <CreateAdvertisementModal
                        onClose={() => setShowAdvertisement(false)}
                        isOpen={showAdvertisement}
                    />

                </div>

            )}


            {/* CREATE JOB MODAL */}

            <CreateJobModal
                open={showJobCreate}
                onClose={() => setShowJobCreate(false)}
                onCreated={handleJobCreated}
            />

        </>
    );
}
