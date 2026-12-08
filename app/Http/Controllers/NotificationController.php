<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\LiveClassRequest;
use App\Models\AdminFriendRequest;
use App\Models\StudentFriendRequest;
use App\Models\Message;
use App\Models\Notification;
use App\Models\Post;

class NotificationController extends Controller
{
// requestCount
    
public function index()
{
    $user = auth()->user();

    $notifications = Notification::where('user_id', $user->id)
        ->orderBy('created_at', 'desc')
        ->get()
        ->map(function ($n) {

            // ---------------------------------------
            // Decode notification data
            // ---------------------------------------
            $data = is_array($n->data)
                ? $n->data
                : (json_decode($n->data ?? '{}', true) ?: []);

            if (!is_array($data)) {
                $data = [];
            }

            $message = '';
            $names = collect();
            $action = '';

            // ---------------------------------------
            // Notification types
            // ---------------------------------------
            switch ($n->type) {

                case 'mention':

                    $names = collect([
                        $data['mentioned_by'] ?? null
                    ])->filter()->values();

                    $action = "mentioned you in a comment";

                    $message = $names->first()
                        ? "{$names->first()} {$action}"
                        : "You were mentioned in a comment";

                    break;


                case 'friend_suggestion':

                    $names = collect([
                        $data['name'] ?? null
                    ])->filter()->values();

                    $message = $names->first()
                        ? "New friend suggestion: {$names->first()}"
                        : "New friend suggestion available";

                    $action = "Your new friend suggestion";

                    break;


                case 'teacher_suggestion':

                    $names = collect([
                        $data['teacher_name'] ?? null
                    ])->filter()->values();

                    $message = $names->first()
                        ? "New teacher available: {$names->first()}"
                        : "New teacher available";

                    $action = "New teacher suggestion";

                    break;


                case 'post_reaction':

                    $reactors = collect($data['reactors'] ?? [])
                        ->filter()
                        ->values();

                    $names = $reactors;

                    $count = $reactors->count();

                    if ($count === 0) {
                        $message = "Someone reacted to your post";
                    } elseif ($count === 1) {
                        $message = "{$reactors[0]} reacted to your post";
                    } elseif ($count === 2) {
                        $message = "{$reactors[0]} and {$reactors[1]} reacted to your post";
                    } else {
                        $message = "{$reactors[0]} and " .
                            ($count - 1) .
                            " others reacted to your post";
                    }

                    $action = "reacted to your post";

                    break;


                case 'post_comment':

                    $commenters = collect($data['commenters'] ?? [])
                        ->filter()
                        ->values();

                    $names = $commenters;

                    $isReply = !empty($n->parent_id);

                    $actionText = $isReply
                        ? 'replied to your comment'
                        : 'commented on your post';

                    $count = $commenters->count();

                    if ($count === 0) {
                        $message = "Someone {$actionText}";
                    } elseif ($count === 1) {
                        $message = "{$commenters[0]} {$actionText}";
                    } elseif ($count === 2) {
                        $message = "{$commenters[0]} and {$commenters[1]} {$actionText}";
                    } else {
                        $message = "{$commenters[0]} and " .
                            ($count - 1) .
                            " others {$actionText}";
                    }

                    $action = $actionText;

                    break;


                case 'comment_reaction_comment':
                case 'comment_reaction_reply':

                    $reactors = collect($data['reactors'] ?? [])
                        ->filter()
                        ->values();

                    $names = $reactors;

                    $count = $reactors->count();

                    $typeText = $n->type === 'comment_reaction_reply'
                        ? 'reply'
                        : 'comment';

                    $emojiText = $data['emoji'] ?? '';

                    if ($count === 0) {
                        $message = "Someone reacted to your {$typeText} {$emojiText}";
                    } elseif ($count === 1) {
                        $message = "{$reactors[0]} reacted to your {$typeText} {$emojiText}";
                    } elseif ($count === 2) {
                        $message = "{$reactors[0]} and {$reactors[1]} reacted to your {$typeText} {$emojiText}";
                    } else {
                        $message = "{$reactors[0]} and " .
                            ($count - 1) .
                            " others reacted to your {$typeText} {$emojiText}";
                    }

                    $action = "reacted to your {$typeText}";

                    break;


                case 'post_repost':

                    $reposters = collect($data['reposters'] ?? [])
                        ->filter()
                        ->values();

                    $names = $reposters;

                    $count = $reposters->count();

                    if ($count === 0) {
                        $message = "Someone reposted your post";
                    } elseif ($count === 1) {
                        $message = "Your post was reposted by {$reposters[0]}";
                    } elseif ($count === 2) {
                        $message = "Your post was reposted by {$reposters[0]} and {$reposters[1]}";
                    } else {
                        $message = "Your post was reposted by {$reposters[0]} and " .
                            ($count - 1) .
                            " others";
                    }

                    $action = "reposted your post";

                    break;


                case 'chat_blocked':

                    $fullName = $data['full_name'] ??
                        trim(($data['first_name'] ?? '') . ' ' . ($data['last_name'] ?? ''));

                    $names = collect([$fullName])
                        ->filter()
                        ->values();

                    $message = $names->first()
                        ? "{$names->first()} blocked you"
                        : "Someone blocked you";

                    $action = "blocked you";

                    break;


                case 'chat_unblocked':

                    $fullName = $data['full_name'] ??
                        trim(($data['first_name'] ?? '') . ' ' . ($data['last_name'] ?? ''));

                    $names = collect([$fullName])
                        ->filter()
                        ->values();

                    $message = $names->first()
                        ? "{$names->first()} unblocked you"
                        : "Someone unblocked you";

                    $action = "unblocked you";

                    break;


                case 'chat_reported':

                    $reporterId = $data['reporter_id'] ?? null;

                    $reporter = $reporterId
                        ? \App\Models\User::find($reporterId)
                        : null;

                    $reporterName = $reporter
                        ? trim($reporter->first_name . ' ' . $reporter->last_name)
                        : ($data['reporter_name'] ?? null);

                    $names = collect([$reporterName])
                        ->filter()
                        ->values();

                    $action = "reported you in chat";

                    $message = $names->first()
                        ? "{$names->first()} reported you in chat"
                        : "Someone reported you in chat";

                    break;


                case 'post_reported':

                    $reporterId = $data['reporter_id'] ?? null;

                    $reporter = $reporterId
                        ? \App\Models\User::find($reporterId)
                        : null;

                    $reporterName = $reporter
                        ? trim($reporter->first_name . ' ' . $reporter->last_name)
                        : ($data['reporter_name'] ?? null);

                    $names = collect([$reporterName])
                        ->filter()
                        ->values();

                    $action = "reported your post";

                    $message = $names->first()
                        ? "{$names->first()} reported your post"
                        : "Someone reported your post";

                    break;


                case 'comment_reported':

                    $reporterId = $data['reporter_id'] ?? null;

                    $reporter = $reporterId
                        ? \App\Models\User::find($reporterId)
                        : null;

                    $reporterName = $reporter
                        ? trim($reporter->first_name . ' ' . $reporter->last_name)
                        : ($data['reporter_name'] ?? null);

                    $names = collect([$reporterName])
                        ->filter()
                        ->values();

                    $typeText = !empty($data['parent_id'])
                        ? 'reply'
                        : 'comment';

                    $action = "reported your {$typeText}";

                    $message = $names->first()
                        ? "{$names->first()} reported your {$typeText}"
                        : "Someone reported your {$typeText}";

                    break;


                case 'community_reported':

                    $reporterName = $data['reporter_name'] ?? null;

                    $names = collect([$reporterName])
                        ->filter()
                        ->values();

                    $action = "reported your community";

                    $message = $reporterName
                        ? "{$reporterName} reported your community"
                        : "Someone reported your community";

                    break;
// is now available 

                case 'new_product':

                    $sellerName = $data['seller_name'] ?? null;
                    $productTitle = $data['title'] ?? null;

                    $names = collect([
                        $sellerName ?: $productTitle
                    ])->filter()->values();

                    if ($sellerName) {
                        $action = "added a new product";

                        $message = "{$sellerName} added a new product: " .
                            ($productTitle ?? 'a new product');
                    } else {
                        $action = "is now available in your location";

                        $message = $productTitle
                            ? "{$productTitle} is now available in your location"
                            : "A new product is available in your location";
                    }

                    break;


                case 'teacher_proposal':

                    $teacherName = $data['teacher_name'] ?? null;

                    $names = collect([$teacherName])
                        ->filter()
                        ->values();

                    $action = "sent you a teacher proposal";

                    $message = $teacherName
                        ? "{$teacherName} sent you a teacher proposal"
                        : "A teacher sent you a proposal";

                    break;


                case 'live_class_request':

                    $studentName = $data['student_name'] ?? null;

                    $names = collect([$studentName])
                        ->filter()
                        ->values();

                    $action = "requested a live class with you";

                    $message = $studentName
                        ? "{$studentName} requested an online class with you"
                        : "A student requested an online class with you";

                    break;


                case 'new_job':

                $companyName = $data['company_name'] ?? 'A company';
                $jobTitle = $data['title'] ?? 'a new job';

                $names = collect([$companyName])
                    ->filter()
                    ->values();

                $action = "posted a new job";

                $message = "{$companyName} posted a new job: {$jobTitle}";

                break;

                case 'new_followed_post':

                    $authorName = $data['name'] ?? null;

                    $names = collect([$authorName])
                        ->filter()
                        ->values();

                    $action = "created a new post";

                    $message = $authorName
                        ? "{$authorName} created a new post"
                        : "Someone you follow created a new post";

                    break;


                case 'post_tagged':

                    $authorName = $data['tagged_by'] ?? null;

                    $names = collect([$authorName])
                        ->filter()
                        ->values();

                    $action = "created a post and included you";

                    $message = $authorName
                        ? "{$authorName} created a post and included you"
                        : "Someone included you in a post";

                    break;


                case 'advertisement_visibility_expired':

                    $advertisementTitle = $data['title'] ?? null;

                    $names = collect([$advertisementTitle])
                        ->filter()
                        ->values();

                    $action = "advertisement visibility has expired";

                    $message = $advertisementTitle
                        ? "{$advertisementTitle} advertisement visibility has expired"
                        : "Your advertisement visibility has expired";

                    break;


                case 'new_advertisement_post':

                    $authorName = $data['name'] ?? null;
                    $advertisementTitle = $data['title'] ?? 'Advertisement';

                    $names = collect([$authorName])
                        ->filter()
                        ->values();

                    $action = "published a new advertisement";

                    $message = $authorName
                        ? "{$authorName} published a new advertisement: {$advertisementTitle}"
                        : "A new advertisement has been published: {$advertisementTitle}";

                    break;


                case 'product_visibility_expired':

                    $productName = $data['name'] ?? null;

                    $names = collect([$productName])
                        ->filter()
                        ->values();

                    $action = "product visibility has expired";

                    $message = $productName
                        ? "{$productName} product visibility has expired"
                        : "Your product visibility has expired";

                    break;


                default:

                    $message = "You have a new notification";

                    $names = collect();

                    $action = "";

                    break;
            }

            // ---------------------------------------
            // Return notification
            // ---------------------------------------
            return [
                'id' => $n->id,
                'type' => $n->type,
                'names' => $names->values()->all(),
                'action' => $action,
                'message' => $message,
                'data' => $data,
                'redirect_url' => $n->redirect_url,
                'read' => (bool) $n->read,
                'created_at' => $n->created_at
                    ? $n->created_at->diffForHumans()
                    : null,
            ];
        });

    return response()->json($notifications);
}


public function markAsReadNotification($id)
    {
        $notification = Notification::where('id', $id)
            ->where('user_id', auth()->id())
            ->firstOrFail();

        $notification->update(['read' => true]);

        return response()->json(['status' => true]);
    }

    public function requestCount(Request $request)
{
    $user = $request->user();

    if ($user->role === 'admin') {
        $count = LiveClassRequest::where('teacher_id', $user->id)
            ->where('status', 'pending')
            ->count();
    } else {
        $count = LiveClassRequest::where('user_id', $user->id)
            ->where('status', 'pending')
            ->count();
    }

    return response()->json([
        'pending_requests' => $count
    ]);
}
    // 🔴 Unread chat messages badge
   public function messageCount(Request $request)
{
    $userId = (int) $request->user()->id;

    $count = Message::query()
        ->active()
        ->where('sender_id', '!=', $userId)
        ->whereDoesntHave('messageUsers', function ($q) use ($userId) {
            $q->where('user_id', $userId)
                ->where('deleted', 1);
        })
        ->whereExists(function ($query) use ($userId) {
            $query->selectRaw('1')
                ->from('chat_user')
                ->whereColumn(
                    'chat_user.chat_id',
                    'messages.chat_id'
                )
                ->where('chat_user.user_id', $userId)
                ->whereRaw(
                    'messages.id > COALESCE(
                        chat_user.last_read_message_id, 0
                    )'
                );
        })
        ->count();

    return response()->json([
        'unread_messages' => $count,
    ]);
}


public function markAsRead($chatId, Request $request)
{
    Message::where('chat_id', $chatId)
        ->whereNull('seen_at')
        ->where('sender_id', '!=', $request->user()->id)
        ->update(['seen_at' => now()]);

    return response()->json(['status' => true]);
}


    public function friendRequestCount(Request $request)
    {
        $user = auth()->user();

        if ($user->role === 'admin') {

            $count = AdminFriendRequest::where('admin_id', $user->id)
                ->where('status', 'pending')
                ->where('is_seen', 0)
                ->count();

        } else {

            $count = StudentFriendRequest::where('student_id', $user->id)
                ->where('status', 'pending')
                ->where('is_seen', 0)
                ->count();
        }

        return response()->json([
            'count' => $count
        ]);
    }

    public function clearFriendRequests(Request $request)
    {
        $user = auth()->user();

        if ($user->role === 'admin') {

            AdminFriendRequest::where('admin_id', $user->id)
                ->where('status', 'pending')
                ->update(['is_seen' => 1]);

        } else {

            StudentFriendRequest::where('student_id', $user->id)
                ->where('status', 'pending')
                ->update(['is_seen' => 1]);
        }

        return response()->json(['success' => true]);
    }


    
public function postCount()
{
    $homeCount = Post::where('is_new_home', 1)
        ->where('post_type', '!=', 'reel')
        ->count();

    $videoCount = Post::where('is_new_video', 1)
        ->where('post_type', '!=', 'reel')
        ->count();

    return response()->json([
        'home_count' => $homeCount,
        'video_count' => $videoCount,
    ]);
}

public function clearHomePosts()
{
    Post::where('is_new_home', 1)
        ->update(['is_new_home' => 0]);

    return response()->json(['success' => true]);
}

public function clearVideoPosts()
{
    Post::where('is_new_video', 1)
        ->update(['is_new_video' => 0]);

    return response()->json(['success' => true]);
}

public function unreadMessageSendersCount()
{
    $userId = auth()->id();

    $count = Message::where('receiver_id', $userId)
        ->where('sender_id', '!=', $userId)
        ->whereNull('seen_at')
        ->distinct()
        ->count('sender_id');

    return response()->json([
        'message' => $count,
    ]);
}



public function clearUnreadMessages()
{
    $userId = auth()->id();

    Message::where('receiver_id', $userId)
        ->whereNull('seen_at')
        ->update([
            'seen_at' => now()
        ]);

    return response()->json(['success' => true]);
}


public function unreadNotificationsCount()
{
    $userId = auth()->id();

    // Count all unread notifications for the authenticated user
    $count = Notification::where('user_id', $userId)
        ->where('read', false)
        ->count();

    return response()->json([
        'notification' => $count, // clear key for frontend
    ]);
}



public function markNotificationsAsRead()
{
    $userId = auth()->id();

    // Mark all notifications as read
    Notification::where('user_id', $userId)
        ->where('read', false)
        ->update([
            'read' => true
        ]);

    return response()->json([
        'success' => true,
        'unread_count' => 0, // immediately reflect zero in frontend markAsReadNotification
    ]);
}

public function markRequestsAsSeen(Request $request)
{
    $user = $request->user();

    // Change this query to match your actual request table
    NotificationRequest::where('user_id', $user->id)
        ->where('seen', false)
        ->update([
            'seen' => true,
        ]);

    return response()->json([
        'success' => true,
    ]);
}

public function reelCount()
{
    $homeCount = Post::where(
        'is_new_home',
        1
    )->count();

    $reelCount = Post::where(
        'post_type',
        'reel'
    )
        ->where(
            'is_new_video',
            1
        )
        ->count();

    return response()->json([
        'home_count' => $homeCount,

        'reel_count' => $reelCount,
    ]);
}

public function clearReelPosts()
{
    Post::where(
        'post_type',
        'reel'
    )
        ->where(
            'is_new_video',
            1
        )
        ->update([
            'is_new_video' => 0
        ]);

    return response()->json([
        'success' => true
    ]);
}

}
