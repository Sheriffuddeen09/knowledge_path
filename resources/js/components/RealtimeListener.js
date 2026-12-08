import { useEffect } from "react";
import echo from "../services/echo";

export default function RealtimeListener({
    authUser,
    refreshChatList,
    refreshHeaderCounts,
    refreshAdminRequests,
    refreshStudentRequests,
    refreshMentorRequests,
    refreshMyMentorRequests,
    refreshProposals,
    refreshFeed,
    refreshfetchVideoPosts,
    refreshReels,
    refreshNotifications,
    refreshIncomingTeacherRequests,
    refreshJob,
    fetchRequestNotifications
}) {
    useEffect(() => {

        const userId = authUser.id;
        const channelName = `users.${userId}`;

        const channel = echo.private(channelName);

        channel.listen(".activity.updated", async (event) => {

            try {
                switch (event?.type) {
                    case "student_friend_request":
                        await refreshStudentRequests?.();
                        break;

                    case "admin_friend_request":
                        await refreshAdminRequests?.();
                        break;

                    case "mentor_request":
                        await  Promise.all([
                            refreshMentorRequests?.(),
                            fetchRequestNotifications?.()
                        ]);
                        break;

                    case "live_class_request":

                        await Promise.all([
                            refreshMentorRequests?.(),
                            refreshNotifications?.(),
                            refreshHeaderCounts?.(),
                        ]);
                        break;

                    case "live_class_response":

                        await Promise.all([
                            refreshMyMentorRequests?.(),
                            refreshNotifications?.(),
                            refreshHeaderCounts?.(),
                        ]);
                        break;

                    case "proposal_created":
                        await refreshProposals?.();
                        break;

                    case "new_message":
                        await refreshChatList?.();
                        break;

                   case "new_post":

                        await Promise.all([
                            refreshFeed?.(true, false),
                            refreshfetchVideoPosts?.(true, false),
                            refreshHeaderCounts?.(),
                            refreshNotifications?.(),
                        ]);

                        break;
                    
                    case "advertisement_approved":
                        await Promise.all([
                            refreshFeed?.(true, false),
                            refreshHeaderCounts?.(),
                            refreshfetchVideoPosts?.(true, false),
                        ]);
                        break;
                    case "teacher_proposal_request":
                        await Promise.all([
                            refreshIncomingTeacherRequests?.(),
                            refreshNotifications?.(),
                            refreshHeaderCounts?.(),
                        ]);
                        break;

                        case "new_job":
                        console.log("NEW APPROVED JOB RECEIVED:", event);

                        await Promise.all([
                            refreshJob?.(),
                            refreshNotifications?.(),
                            refreshHeaderCounts?.(),
                        ]);

                        break;
                    case "new_reel":

                        await Promise.all([
                            refreshReels?.(),
                            refreshHeaderCounts?.(),
                            refreshNotifications?.(),
                        ]);
                        break;

                    default:
                        console.log(
                            "REALTIME: No refresh handler for event:",
                            event?.type
                        );
                }
            } catch (error) {
                console.error(
                    "REALTIME: Failed to refresh data:",
                    event?.type,
                    error
                );
            }
        });

        return () => {
            echo.leave(channelName);
        };
    }, [
        authUser?.id,
        refreshChatList,
        refreshHeaderCounts,
        refreshAdminRequests,
        refreshStudentRequests,
        refreshMentorRequests,
        refreshMyMentorRequests,
        refreshProposals,
        refreshFeed,
        refreshReels,
        refreshNotifications,
        refreshfetchVideoPosts,
        refreshIncomingTeacherRequests,
        refreshJob,
        fetchRequestNotifications
    ]);

    return null;
}