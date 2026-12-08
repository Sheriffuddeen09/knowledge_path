
import { useState } from "react";
import api from "../Api/axios";
import toast, { Toaster } from "react-hot-toast";

export default function StudentRequest({
    setMessages,
    setActiveChat,
    togglePopup,
    fetchMyRequests,
    myRequests = [],
    loading = false,
}) {
    const [actionLoading, setActionLoading] = useState({});
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [loadingMessageId, setLoadingMessageId] = useState(null);

    // Always ensure requests is an array
    const requests = Array.isArray(myRequests) ? myRequests : [];

    const clearStudentRequest = async (id) => {
        if (deleteLoading) return;

        setDeleteLoading(true);

        try {
            await api.delete(`/api/live-class/request/${id}/clear-student`);

            await fetchMyRequests?.();

            toast.success("History request removed successfully");
        } catch (err) {
            console.error("Failed to remove request:", err);
            toast.error("Failed to remove request");
        } finally {
            setDeleteLoading(false);
        }
    };

    const handleResend = async (requestId, teacherId) => {
        setActionLoading(prev => ({ ...prev, [requestId]: true }));

        try {
            await api.post("/api/live-class/request", {
                teacher_id: teacherId,
            });

            await fetchMyRequests?.();

            toast.success("Request resent successfully!");
        } catch (err) {
            console.error(err);
            toast.error(
                err.response?.data?.message || "Failed to resend request"
            );
        } finally {
            setActionLoading(prev => ({ ...prev, [requestId]: false }));
        }
    };

    const showRemoveColumn = requests.some(req =>
        ["accepted", "declined"].includes(req.status)
    );

    if (loading) {
        return (
            <div className="lg:ml-64 grid grid-cols-1 gap-2 p-6">
                {[...Array(4)].map((_, i) => (
                    <div
                        key={i}
                        className="bg-white rounded-2xl border p-5 animate-pulse"
                    >
                        <div className="flex flex-col flex-1 gap-1">
                            <div className="h-6 w-full rounded bg-gray-300" />
                            <div className="h-4 w-1/2 rounded bg-gray-200" />
                            <div className="h-4 w-2/3 rounded bg-gray-200" />
                            <div className="h-4 w-full mt-1 rounded bg-gray-200" />
                            <div className="h-4 w-4/5 mt-1 rounded bg-gray-200" />
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="p- lg:p-6 lg:ml-60 max-w-7xl mx-auto overflow-hidden">
            <Toaster position="top-right" />

            <h2 className="text-xl font-bold mb-6 pb-2 text-start border-b-2 text-[var(--text-color)] border-blue-500">
                Live Class Requests
            </h2>

            <div className="overflow-x-auto max-h-[70vh] border rounded-lg shadow-md w-80 no-scrollbar sm:w-full scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-100">
                <table className="min-w-full divide-y divide-white bg-white">
                    {requests.length === 0 && (
                        <caption className="text-gray-500 p-4 text-center">
                            No Teacher Request Sent
                        </caption>
                    )}

                    <thead className="bg-gray-50 sticky top-0 z-10">
                        <tr>
                            <th className="px-4 py-3 text-sm text-left text-gray-600 font-medium uppercase tracking-wider">Teacher</th>
                            <th className="px-4 py-3 text-sm text-left text-gray-600 font-medium whitespace-nowrap uppercase tracking-wider">Gender</th>
                            <th className="px-4 py-3 text-sm text-left text-gray-600 font-medium uppercase whitespace-nowrap tracking-wider">Date Sent</th>
                            <th className="px-4 py-3 text-sm text-left text-gray-600 font-medium uppercase tracking-wider">Action</th>
                            <th className="px-4 py-3 text-sm text-left text-gray-600 font-medium uppercase tracking-wider">Status</th>
                            {showRemoveColumn && (
                                <th className="px-4 py-3 text-sm text-left text-gray-600 font-medium uppercase">
                                    Remove
                                </th>
                            )}
                        </tr>
                    </thead>

                    <tbody className="bg-white divide-y divide-gray-200">
                        {requests.map(req => {
                            const teacherInfo = (() => {
                                try {
                                    return typeof req.teacher?.teacher_info === "string"
                                        ? JSON.parse(req.teacher.teacher_info)
                                        : req.teacher?.teacher_info || {};
                                } catch {
                                    return {};
                                }
                            })();

                            return (
                                <tr key={req.id} className="hover:bg-gray-50 transition-colors duration-200">
                                    <td className="px-4 py-3 font-medium text-gray-800 whitespace-nowrap">
                                        {req.teacher
                                            ? `${req.teacher.first_name || ""} ${req.teacher.last_name || ""}`
                                            : "Teacher unavailable"}
                                        {" "}{req.teacher_id}
                                    </td>

                                    <td className="px-4 py-3 text-gray-600 font-medium capitalize whitespace-nowrap">
                                        {teacherInfo.coursetitle || "N/A"} &bull; {teacherInfo.experience || "N/A"}
                                    </td>

                                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                                        {req.created_at
                                            ? new Date(req.created_at).toLocaleDateString()
                                            : "N/A"}
                                    </td>

                                    <td className="px-4 py-3 whitespace-nowrap">
                                        {req.status === "accepted" && (
                                            <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-semibold">
                                                Accepted
                                            </span>
                                        )}

                                        {req.status === "declined" && (
                                            <span className="bg-red-100 text-red-800 px-3 py-1 rounded-full text-sm font-semibold">
                                                Declined
                                            </span>
                                        )}

                                        {req.status === "pending" && (
                                            <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-semibold">
                                                Pending
                                            </span>
                                        )}
                                    </td>

                                    <td className="px-4 py-2 space-x-2 whitespace-nowrap">
                                        {req.status === "accepted" && (
                                            <button
                                                onClick={async () => {
                                                    if (!req.teacher_id) {
                                                        toast.error("Teacher information is unavailable");
                                                        return;
                                                    }

                                                    try {
                                                        setLoadingMessageId(req.id);

                                                        const { data } = await api.get(
                                                            `/api/chat/user/${req.teacher_id}`
                                                        );

                                                        setActiveChat(data.chat);
                                                        setMessages(data.messages);
                                                        togglePopup();
                                                    } catch (err) {
                                                        toast.error("Failed to open chat");
                                                        console.error(err);
                                                    } finally {
                                                        setLoadingMessageId(null);
                                                    }
                                                }}
                                                disabled={loadingMessageId === req.id}
                                                className="mt-1 px-4 text-sm py-3 rounded-lg bg-blue-800 hover:bg-blue-700 text-white"
                                            >
                                                {loadingMessageId === req.id ? (
                                                    <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full inline-block" />
                                                ) : (
                                                    "💬 Message"
                                                )}
                                            </button>
                                        )}

                                        {req.status === "declined" && (
                                            <button
                                                onClick={() => handleResend(req.id, req.teacher_id)}
                                                disabled={actionLoading[req.id]}
                                                className="bg-orange-500 text-white px-3 py-1 rounded-md hover:bg-orange-600 transition disabled:opacity-50"
                                            >
                                                {actionLoading[req.id] ? "Resending..." : "Resend"}
                                            </button>
                                        )}

                                        {req.status === "pending" && (
                                            <span className="text-gray-500 italic">Pending</span>
                                        )}
                                    </td>

                                    {(req.status === "declined" ||
                                        (req.status === "accepted" && req.has_review)) && (
                                        <td>
                                            <button
                                                onClick={() => clearStudentRequest(req.id)}
                                                disabled={deleteLoading}
                                                className="text-xs text-gray-900 hover:text-red-600 translate-x-5 disabled:opacity-50"
                                            >
                                                {deleteLoading ? (
                                                    <svg
                                                        className="animate-spin h-5 w-5 text-blue-800"
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        fill="none"
                                                        viewBox="0 0 24 24"
                                                    >
                                                        <circle
                                                            className="opacity-25"
                                                            cx="12"
                                                            cy="12"
                                                            r="10"
                                                            stroke="currentColor"
                                                            strokeWidth="4"
                                                        />
                                                        <path
                                                            className="opacity-75"
                                                            fill="currentColor"
                                                            d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                                                        />
                                                    </svg>
                                                ) : (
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
                                                            d="M6 18 18 6M6 6l12 12"
                                                        />
                                                    </svg>
                                                )}
                                            </button>
                                        </td>
                                    )}

                                    {req.status === "pending" && showRemoveColumn && (
                                        <td>
                                            <span className="text-gray-500 italic">None</span>
                                        </td>
                                    )}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
