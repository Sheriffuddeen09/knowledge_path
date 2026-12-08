
import { useState } from "react";
import api, { respondToRequest } from "../Api/axios";
import toast, { Toaster } from "react-hot-toast";

export default function TeacherLiveRequests({
    proposalCounts = 0,
    setMessages,
    setActiveChat,
    togglePopup,
    fetchRequests,
    requests = [],
    loadingRequests = false,
    requestsError = false,
}) {
    const [loadingAction, setLoadingAction] = useState(null);
    const [deleteLoadingId, setDeleteLoadingId] = useState(null);
    const [loadingMessageId, setLoadingMessageId] = useState(null);

    // Skeleton loading cards
    const RequestSkeleton = () => (
        <div className="border p-4 rounded-lg mb-3 animate-pulse">
            <div className="flex flex-wrap justify-between items-center gap-4">
                <div className="flex-1 min-w-[180px] space-y-3">
                    <div className="h-5 bg-gray-200 rounded w-40"></div>
                    <div className="h-3 bg-gray-200 rounded w-52"></div>
                </div>

                <div className="flex gap-2">
                    <div className="h-9 w-20 bg-gray-200 rounded"></div>
                    <div className="h-9 w-20 bg-gray-200 rounded"></div>
                </div>
            </div>
        </div>
    );

    // Clear completed request from teacher history
    const clearByTeacher = async (id) => {
        if (deleteLoadingId !== null) return;

        setDeleteLoadingId(id);

        try {
            await api.delete(
                `/api/live-class/request/${id}/clear-teacher`
            );

            await fetchRequests();

            toast.success("Request history removed successfully");
        } catch (err) {
            console.error("Failed to remove request:", err);
            toast.error("Failed to remove request");
        } finally {
            setDeleteLoadingId(null);
        }
    };

    // Accept or decline request
    const handleResponse = async (id, action) => {
        if (loadingAction || deleteLoadingId !== null) return;

        setLoadingAction({ id, action });

        try {
            await respondToRequest(id, action);

            await fetchRequests();

            if (action === "accepted") {
                toast.success(
                    "Request accepted! You can start the live class now."
                );
            } else {
                toast.success("Student request declined successfully");
            }
        } catch (err) {
            console.error("Failed to respond to request:", err);
            toast.error("Something went wrong!");
        } finally {
            setLoadingAction(null);
        }
    };

    // Open private chat with student
    const handleMessage = async (req) => {
        if (loadingMessageId !== null) return;

        const studentId = req.student?.id;

        if (!studentId) {
            toast.error("Student information is unavailable");
            return;
        }

        setLoadingMessageId(req.id);

        try {
            const { data } = await api.get(
                `/api/chat/user/${studentId}`
            );

            setActiveChat(data.chat);
            setMessages(data.messages);

            togglePopup();
        } catch (err) {
            console.error("Failed to open chat:", err);
            toast.error("Failed to open chat");
        } finally {
            setLoadingMessageId(null);
        }
    };

    return (
        <div className="bg-white p-6 text-black rounded-xl shadow lg:ml-60">
            <Toaster position="top-right" />

            <h2 className="font-bold text-lg mb-6 border-b-2 border-blue-800 pb-2">
                Student Requests ({proposalCounts} pending)
            </h2>

            {/* Initial loading skeleton */}
            {loadingRequests && (
                <div>
                    {[1, 2, 3].map((item) => (
                        <RequestSkeleton key={item} />
                    ))}
                </div>
            )}

            {/* Error state */}
            {!loadingRequests && requestsError && (
                <div className="text-center py-8">
                    <p className="text-red-500 mb-3">
                        Failed to load student requests.
                    </p>

                    <button
                        onClick={fetchRequests}
                        className="px-4 py-2 bg-blue-800 text-white rounded-lg hover:bg-blue-700"
                    >
                        Try Again
                    </button>
                </div>
            )}

            {/* Empty state */}
            {!loadingRequests &&
                !requestsError &&
                requests.length === 0 && (
                    <div className="text-center py-10">
                        <div className="text-4xl mb-3">📭</div>

                        <p className="text-gray-500 font-medium">
                            No student requests yet
                        </p>

                        <p className="text-gray-400 text-sm mt-1">
                            New live class requests will appear here.
                        </p>
                    </div>
                )}

            {/* Request list */}
            {!loadingRequests &&
                !requestsError &&
                requests.map((req) => {
                    const isAccepting =
                        loadingAction?.id === req.id &&
                        loadingAction?.action === "accepted";

                    const isDeclining =
                        loadingAction?.id === req.id &&
                        loadingAction?.action === "declined";

                    const isDeleting = deleteLoadingId === req.id;

                    const isMessaging = loadingMessageId === req.id;

                    const studentName = [
                        req.student?.first_name,
                        req.student?.last_name,
                    ]
                        .filter(Boolean)
                        .join(" ") || "Unknown student";

                    return (
                        <div
                            key={req.id}
                            className="border p-4 rounded-lg mb-3 text-black flex flex-wrap justify-between items-center gap-3"
                        >
                            {/* Student details */}
                            <div className="min-w-[180px]">
                                <p className="font-semibold text-lg">
                                    {studentName}
                                </p>

                                <p className="text-sm text-gray-600 font-semibold mt-1">
                                    Requested{" "}
                                    {req.created_at
                                        ? new Date(
                                              req.created_at
                                          ).toLocaleString("en-GB", {
                                              year: "numeric",
                                              month: "2-digit",
                                              day: "2-digit",
                                              hour: "2-digit",
                                              minute: "2-digit",
                                              hour12: false,
                                          })
                                        : "Date unavailable"}
                                </p>

                                <span
                                    className={`inline-block mt-2 text-xs px-2 py-1 rounded-full ${
                                        req.status === "pending"
                                            ? "bg-yellow-100 text-yellow-800"
                                            : req.status === "accepted"
                                            ? "bg-green-100 text-green-800"
                                            : "bg-red-100 text-red-800"
                                    }`}
                                >
                                    {req.status}
                                </span>
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-2 flex-wrap">
                                {req.status === "pending" && (
                                    <>
                                        <button
                                            onClick={() =>
                                                handleResponse(
                                                    req.id,
                                                    "accepted"
                                                )
                                            }
                                            disabled={
                                                loadingAction !== null ||
                                                deleteLoadingId !== null
                                            }
                                            className="px-3 py-2 text-sm bg-green-600 hover:bg-green-700 text-white rounded flex items-center justify-center gap-2 disabled:opacity-60"
                                        >
                                            {isAccepting ? (
                                                <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                                            ) : (
                                                "Accept"
                                            )}
                                        </button>

                                        <button
                                            onClick={() =>
                                                handleResponse(
                                                    req.id,
                                                    "declined"
                                                )
                                            }
                                            disabled={
                                                loadingAction !== null ||
                                                deleteLoadingId !== null
                                            }
                                            className="px-3 py-2 text-sm bg-red-600 hover:bg-red-700 text-white rounded flex items-center justify-center gap-2 disabled:opacity-60"
                                        >
                                            {isDeclining ? (
                                                <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                                            ) : (
                                                "Decline"
                                            )}
                                        </button>
                                    </>
                                )}

                                {/* Message after acceptance */}
                                {req.status === "accepted" && (
                                    <button
                                        onClick={() => handleMessage(req)}
                                        disabled={isMessaging}
                                        className="px-4 py-2 text-sm rounded-lg bg-blue-800 hover:bg-blue-700 text-white flex items-center gap-2 disabled:opacity-60"
                                    >
                                        {isMessaging ? (
                                            <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                                        ) : (
                                            "💬 Message"
                                        )}
                                    </button>
                                )}

                                {/* Clear history for completed requests */}
                                {req.status !== "pending" && (
                                    <button
                                        onClick={() =>
                                            clearByTeacher(req.id)
                                        }
                                        disabled={
                                            deleteLoadingId !== null ||
                                            loadingAction !== null
                                        }
                                        title="Remove from history"
                                        className="p-2 text-gray-500 hover:text-red-600 rounded disabled:opacity-50"
                                    >
                                        {isDeleting ? (
                                            <span className="animate-spin block h-5 w-5 border-2 border-blue-800 border-t-transparent rounded-full" />
                                        ) : (
                                            <svg
                                                xmlns="http://www.w3.org/2000/svg"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                strokeWidth={1.5}
                                                stroke="currentColor"
                                                className="h-6 w-6"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    d="M6 18 18 6M6 6l12 12"
                                                />
                                            </svg>
                                        )}
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
        </div>
    );
}
