
import { useState } from "react";
import ProposalTeacherProfileModal from "./ProposalTeacherProfileModal";

export default function ProposalTeacherRequests({
    setActiveChat,
    setMessages,
    togglePopup,
    setChats,
    proposalCounts = 0,
    loading = false,
    requests = [],
    setRequests,
}) {

    const [selectedTeacher, setSelectedTeacher] = useState(null);

    const [actionLoading, setActionLoading] = useState(null);
    const [rejectLoading, setRejectLoading] = useState(null);

    /*
    |--------------------------------------------------------------------------
    | SAFE REQUESTS
    |--------------------------------------------------------------------------
    */

    const safeRequests = Array.isArray(requests)
        ? requests
        : [];

    /*
    |--------------------------------------------------------------------------
    | CURRENCY SYMBOL
    |--------------------------------------------------------------------------
    */

    const currencySymbol = (currency) => {

        switch (currency) {

            case "NGN":
                return "₦";

            case "USD":
                return "$";

            case "EUR":
                return "€";

            default:
                return currency || "";
        }

    };

    /*
    |--------------------------------------------------------------------------
    | AVATAR COLORS
    |--------------------------------------------------------------------------
    */

    const getColor = (name = "") => {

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

        return colors[
            String(name).length % colors.length
        ];

    };

    /*
    |--------------------------------------------------------------------------
    | AVATAR INITIAL
    |--------------------------------------------------------------------------
    */

    const getInitial = (name = "") => {

        return String(name || "?")
            .charAt(0)
            .toUpperCase();

    };

    /*
    |--------------------------------------------------------------------------
    | NORMALIZE ARRAYS
    |--------------------------------------------------------------------------
    */

    const normalizeArray = (value) => {

        if (Array.isArray(value)) {
            return value;
        }

        if (
            typeof value === "string" &&
            value.trim() !== ""
        ) {

            try {

                const parsed = JSON.parse(value);

                return Array.isArray(parsed)
                    ? parsed
                    : [value];

            } catch {

                return [value];

            }

        }

        return [];

    };

    /*
    |--------------------------------------------------------------------------
    | LOADING SKELETON
    |--------------------------------------------------------------------------
    */

    if (loading) {

        return (

            <div className="grid grid-cols-1 gap-1 p-2 lg:ml-64">

                {[...Array(4)].map((_, i) => (

                    <div
                        key={i}
                        className="bg-white rounded-2xl border p-6 animate-pulse"
                    >

                        <div className="flex gap-5">

                            <div className="w-24 h-24 rounded-full bg-gray-200" />

                            <div className="flex-1 space-y-3">

                                <div className="h-5 bg-gray-200 rounded" />

                                <div className="h-4 bg-gray-200 rounded w-2/3" />

                                <div className="h-4 bg-gray-200 rounded" />

                                <div className="h-4 bg-gray-200 rounded w-3/4" />

                            </div>

                        </div>

                    </div>

                ))}

            </div>

        );

    }

    /*
    |--------------------------------------------------------------------------
    | MAIN COMPONENT
    |--------------------------------------------------------------------------
    */

    return (

        <>

            <div className="lg:ml-64">

                <h1
                    className="
                        w-full
                        text-[var(--text-color)]
                        border-b-2
                        border-blue-500
                        mb-6
                        pb-2
                        text-2xl
                        font-bold
                    "
                >
                    Teacher Proposal ({proposalCounts || 0}) Pending
                </h1>

                {safeRequests.length === 0 && (

                    <div className="col-span-full">

                        <div
                            className="
                                bg-[var(--bg-color)]
                                text-[var(--text-color)]
                                border-2
                                rounded-2xl
                                shadow
                                p-10
                                text-center
                            "
                        >

                            <h2 className="text-2xl font-bold">

                                No Teacher Requests

                            </h2>

                            <p className="mt-3">

                                No teacher has applied for your proposal yet.

                            </p>

                        </div>

                    </div>

                )}

                {safeRequests.map((request) => {

                    /*
                    |--------------------------------------------------------------------------
                    | SAFE DATA
                    |--------------------------------------------------------------------------
                    */

                    const teacher = request?.teacher || {};

                    const teacherForm = request?.teacher_form || {};

                    const proposal = request?.proposal || {};

                    const teacherName = [
                        teacher.first_name || "",
                        teacher.last_name || "",
                    ]
                        .filter(Boolean)
                        .join(" ");

                    const teacherFirstName =
                        teacher.first_name || "?";

                    /*
                    |--------------------------------------------------------------------------
                    | CV
                    |--------------------------------------------------------------------------
                    */

                    const cvUrl = teacherForm.cv
                        ? `http://127.0.0.1:8000/storage/${teacherForm.cv}`
                        : null;

                    /*
                    |--------------------------------------------------------------------------
                    | SPECIALIZATION
                    |--------------------------------------------------------------------------
                    */

                    const specs = normalizeArray(
                        teacherForm.specialization
                    );

                    const isOther =
                        teacherForm.coursetitle_name
                            ?.toLowerCase() === "other";

                    const displayTitle =
                        isOther
                            ? "Other"
                            : teacherForm.coursetitle_name;

                    /*
                    |--------------------------------------------------------------------------
                    | QUALIFICATION
                    |--------------------------------------------------------------------------
                    */

                    const qualification =
                        teacherForm.qualification || "";

                    const shortQualification =
                        qualification.length > 200
                            ? qualification.slice(0, 200) + "..."
                            : qualification;

                    return (

                        <div
                            key={request.id}
                            className="
                                bg-white
                                rounded-2xl
                                border
                                shadow-sm
                                hover:shadow-xl
                                hover:-translate-y-1
                                hover:scale-[1.01]
                                transition-all
                                duration-300
                                cursor-pointer
                                overflow-hidden
                                p-5
                                text-black
                                mt-3
                            "
                        >

                            <div className="flex flex-col md:flex-row gap-5">

                                {/* AVATAR */}

                                <div
                                    className="flex justify-start md:block"
                                    onClick={() =>
                                        setSelectedTeacher(request)
                                    }
                                >

                                    {teacherForm.logo_url ? (

                                        <img
                                            src={teacherForm.logo_url}
                                            alt="Teacher Logo"
                                            className="
                                                w-24
                                                h-24
                                                md:w-28
                                                md:h-28
                                                rounded-full
                                                border-4
                                                border-black
                                                object-cover
                                                shadow-lg
                                            "
                                        />

                                    ) : (

                                        <div
                                            className={`
                                                w-24
                                                h-24
                                                md:w-28
                                                md:h-28
                                                rounded-full
                                                border-4
                                                border-black
                                                flex
                                                items-center
                                                justify-center
                                                text-4xl
                                                text-white
                                                font-bold
                                                ${getColor(teacherFirstName)}
                                            `}
                                        >

                                            {getInitial(teacherFirstName)}

                                        </div>

                                    )}

                                </div>

                                {/* RIGHT CONTENT */}

                                <div
                                    className="flex-1"
                                    onClick={() =>
                                        setSelectedTeacher(request)
                                    }
                                >

                                    {/* PROPOSAL TITLE */}

                                    <div className="inline-flex items-center flex-wrap gap-2">

                                        <span
                                            className="
                                                bg-green-200
                                                rounded-lg
                                                text-gray-500
                                                p-1
                                                text-[8px]
                                                font-semibold
                                            "
                                        >
                                            Applied for :
                                        </span>

                                        <h2 className="font-bold text-xs text-gray-800">

                                            {proposal.title || "Untitled proposal"}

                                            <span className="mx-2 text-black">
                                                •
                                            </span>

                                            <span className="text-blue-600">

                                                {proposal.subject || "No subject"}

                                            </span>

                                        </h2>

                                    </div>

                                    <br />

                                    {/* BUDGET */}

                                    <div className="inline-flex items-center flex-wrap gap-2">

                                        <span
                                            className="
                                                bg-blue-200
                                                rounded-lg
                                                text-gray-500
                                                p-1
                                                text-[8px]
                                            "
                                        >
                                            Amount Budget
                                        </span>

                                        <h2 className="font-bold text-sm text-gray-800">

                                            {currencySymbol(proposal.currency)}

                                            {proposal.price ?? "0"}

                                        </h2>

                                    </div>

                                    <br />

                                    {/* TEACHING HOURS */}

                                    <div className="inline-flex items-center flex-wrap text-xs mt-1 gap-3">

                                        <span>

                                            ⏰ {proposal.teaching_hours ?? 0} hrs

                                        </span>

                                        <span>

                                            🕒 {proposal.from_time || "--:--"}

                                            {" - "}

                                            {proposal.to_time || "--:--"}

                                        </span>

                                    </div>

                                    {/* TEACHER NAME */}

                                    <h2 className="font-bold text-xl mt-3 sm:mt-0">

                                        {teacherName || "Unknown Teacher"}

                                    </h2>

                                    {/* TEACHER DETAILS */}

                                    <div
                                        className="
                                            inline-flex
                                            flex-wrap
                                            items-center
                                            gap-2
                                            text-black
                                            text-sm
                                        "
                                    >

                                        {displayTitle && (

                                            <span className="font-semibold">

                                                📚 {displayTitle}

                                            </span>

                                        )}

                                        {isOther && specs.map((spec, index) => (

                                            <span
                                                key={index}
                                                className="font-semibold"
                                            >

                                                {spec}

                                            </span>

                                        ))}

                                        {displayTitle && (
                                            <span className="mx-2 text-black">
                                                •
                                            </span>
                                        )}

                                        <span className="text-sm">

                                            💼 {teacherForm.experience || "Experience not provided"}

                                        </span>

                                        <span>

                                            💰

                                            {teacherForm.currency || ""}

                                            {" "}

                                            {teacherForm.course_payment ?? "Not specified"}

                                        </span>

                                    </div>

                                </div>

                                {/* CV AND STATUS */}

                                <div className="mb-3">

                                    {cvUrl && (

                                        <a
                                            href={cvUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            onClick={(e) => e.stopPropagation()}
                                            className="
                                                inline-flex
                                                items-center
                                                gap-2
                                                mt-4
                                                px-4
                                                py-2
                                                rounded-lg
                                                bg-blue-600
                                                hover:bg-blue-700
                                                text-white
                                                text-sm
                                                font-semibold
                                                mb-3
                                            "
                                        >

                                            📄 View CV

                                        </a>

                                    )}

                                    {request.status === "pending" && (

                                        <span
                                            className="
                                                bg-yellow-100
                                                text-yellow-700
                                                px-4
                                                py-2
                                                rounded-lg
                                                ml-2
                                                text-sm
                                            "
                                        >

                                            Pending

                                        </span>

                                    )}

                                    {request.status === "accepted" && (

                                        <span
                                            className="
                                                bg-green-100
                                                text-green-700
                                                px-4
                                                py-2
                                                rounded-lg
                                                ml-2
                                                text-sm
                                            "
                                        >

                                            Accepted

                                        </span>

                                    )}

                                    {request.status === "declined" && (

                                        <span
                                            className="
                                                bg-red-100
                                                text-red-700
                                                px-4
                                                py-2
                                                rounded-lg
                                                ml-2
                                                text-sm
                                            "
                                        >

                                            Declined

                                        </span>

                                    )}

                                    {request.status === "cancelled" && (

                                        <span
                                            className="
                                                bg-gray-100
                                                text-gray-700
                                                whitespace-nowrap
                                                px-4
                                                py-2
                                                rounded-lg
                                                mt-2
                                                sm:ml-2
                                                text-sm
                                            "
                                        >

                                            Cancelled by Teacher

                                        </span>

                                    )}

                                </div>

                            </div>

                            {/* QUALIFICATION */}

                            <span
                                className="text-sm font-semibold mt-2"
                                onClick={() =>
                                    setSelectedTeacher(request)
                                }
                            >

                                🎓 {shortQualification || "Qualification not provided"}

                            </span>

                        </div>

                    );

                })}

            </div>

            {/* TEACHER PROFILE MODAL */}

            {selectedTeacher && (

                <ProposalTeacherProfileModal

                    teacher={selectedTeacher}

                    setRequests={setRequests}

                    setSelectedTeacher={setSelectedTeacher}

                    actionLoading={actionLoading}

                    setActionLoading={setActionLoading}

                    rejectLoading={rejectLoading}

                    setRejectLoading={setRejectLoading}

                    onClose={() => setSelectedTeacher(null)}

                    setActiveChat={setActiveChat}

                    setMessages={setMessages}

                    togglePopup={togglePopup}

                    setChats={setChats}

                />

            )}

        </>

    );

}
