<?php

namespace App\Http\Controllers;
use App\Models\Community;
use App\Models\User;
use App\Models\Chat;
use App\Models\CommunityMember;
use Illuminate\Http\Request;
use App\Models\CommunityMessage;
use App\Models\Message;
use App\Events\NewCommunityMessage;
use App\Models\CommunityMessageReaction;
use App\Models\CommunityPendingResponse;
use App\Models\CommunityMessageApproval;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use App\Models\CommunityReport;
use App\Models\Notification;
use App\Mail\UserReportedMail;
use App\Mail\ReporterConfirmationMail;
use Illuminate\Support\Facades\Mail;
use App\Mail\CommunityMessageNotification;
class CommunityController extends Controller

{
// store

    
public function messages($id)
{
    $community = Community::findOrFail($id);

    /*
    |--------------------------------------------------------------------------
    | Automatically expire pinned messages
    |--------------------------------------------------------------------------
    */

    CommunityMessage::where('community_id', $community->id)
        ->where('is_pinned', true)
        ->whereNotNull('pin_expires_at')
        ->where('pin_expires_at', '<=', now())
        ->update([
            'is_pinned' => false,
            'pin_expires_at' => null,
        ]);

    /*
    |--------------------------------------------------------------------------
    | Load community messages and relationships
    |--------------------------------------------------------------------------
    */

    $community->load([
        'messages.sender',
        'messages.repliedMessage.sender',
        'messages.approvals',

        'messages.poll',
        'messages.poll.sender',
        'messages.poll.options',
        'messages.poll.options.voteUsers',
    ]);

    /*
    |--------------------------------------------------------------------------
    | Get last read message ID
    |--------------------------------------------------------------------------
    */

    $lastReadId = DB::table('community_members')
        ->where('community_id', $id)
        ->where('user_id', auth()->id())
        ->value('last_read_message_id');

    $firstUnreadMessageId = null;

    /*
    |--------------------------------------------------------------------------
    | Process messages
    |--------------------------------------------------------------------------
    */

    $messages = $community->messages
        ->sortBy('id')
        ->map(function ($msg) use (
            &$firstUnreadMessageId,
            $lastReadId
        ) {

            // Unread logic
            if (
                $lastReadId &&
                !$firstUnreadMessageId &&
                $msg->id > $lastReadId
            ) {
                $firstUnreadMessageId = $msg->id;
            }

            /*
            |--------------------------------------------------------------------------
            | File URL - Cloudflare R2 + public fallback
            |--------------------------------------------------------------------------
            */

            if ($msg->file) {

                $fileUrl = null;

                // Check R2 first
                if (
                    Storage::disk('r2')->exists($msg->file)
                ) {
                    $fileUrl = Storage::disk('r2')->url(
                        $msg->file
                    );
                }

                // Fall back to public storage
                elseif (
                    Storage::disk('public')->exists($msg->file)
                ) {
                    $fileUrl = Storage::disk('public')->url(
                        $msg->file
                    );
                }

                $msg->files = [[
                    'file_url' => $fileUrl,
                    'file_name' => basename($msg->file),
                    'type' => $msg->type,
                ]];

            } else {

                $msg->files = [];

            }

            /*
            |--------------------------------------------------------------------------
            | Reply information
            |--------------------------------------------------------------------------
            */

            if ($msg->repliedMessage) {

                $msg->replied_message = [
                    'id' => $msg->repliedMessage->id,

                    'message' => $msg->repliedMessage->message,

                    'sender' => $msg->repliedMessage->sender,
                ];

            }

            /*
            |--------------------------------------------------------------------------
            | Poll information
            |--------------------------------------------------------------------------
            */

            if (
                $msg->type === 'poll' &&
                $msg->poll
            ) {

                $totalVotes = $msg->poll
                    ->options
                    ->sum('votes');

                $poll = [

                    'id' => $msg->poll->id,

                    'question' => $msg->poll->question,

                    'multiple_choice' => $msg->poll->multiple_choice,

                    'expires_at' => $msg->poll->expires_at,

                    'total_votes' => $totalVotes,

                    'options' => $msg->poll
                        ->options
                        ->map(function ($option) use ($totalVotes) {

                            return [

                                'id' => $option->id,

                                'option' => $option->option,

                                'votes' => $option->votes,

                                'user_voted' => $option
                                    ->voteUsers
                                    ->contains(
                                        'user_id',
                                        auth()->id()
                                    ),

                                'percentage' => $totalVotes > 0
                                    ? round(
                                        ($option->votes / $totalVotes) * 100
                                    )
                                    : 0,

                            ];

                        })
                        ->values(),

                ];

                $msg->setRelation(
                    'poll',
                    collect($poll)
                );

            }

            /*
            |--------------------------------------------------------------------------
            | Approval count
            |--------------------------------------------------------------------------
            */

            $msg->approval_count = $msg->approvals->count();

            return $msg;

        })
        ->values();

    return response()->json([
        'messages' => $messages,
        'first_unread_message_id' => $firstUnreadMessageId,
    ]);
}



public function index()
{
    $userId = auth()->id();

    $communities = Community::with([
        'members' => function ($query) {
            $query->wherePivot(
                'membership_status',
                'approved'
            );
        },

        'lastMessage.sender'
    ])

    ->whereHas('members', function ($q) use ($userId) {

        $q->where(
            'community_members.user_id',
            $userId
        )
        ->where(
            'community_members.membership_status',
            'approved'
        )
        ->whereNull(
            'community_members.hidden_until'
        )
        ->where(
            'community_members.hidden_for_admin',
            0
        );

    })

    ->orderByDesc('last_activity_at')

    ->get()

    ->map(function ($community) use ($userId) {

        $member = $community->members->firstWhere(
            'id',
            $userId
        );

        $community->my_role =
            $member?->pivot?->role;

        $community->membership_status =
            $member?->pivot?->membership_status;

        $lastReadMessageId =
            $member?->pivot?->last_read_message_id ?? 0;

        // Approved members count
        $community->members_count = DB::table(
            'community_members'
        )
            ->where('community_id', $community->id)
            ->where('membership_status', 'approved')
            ->count();

        // Deleted channel message
        $community->deleted_message = $community->is_deleted
            ? 'This channel has been deleted by the administrator.'
            : null;

        // Unread messages count
        $community->unread_count = CommunityMessage::where(
            'community_id',
            $community->id
        )
            ->where('id', '>', $lastReadMessageId)
            ->where('sender_id', '!=', $userId)
            ->count();

        return $community;

    });

    return response()->json([
        'communities' => $communities,
    ]);
}

// download

public function markAsRead($communityId)
{
    $lastMessageId = CommunityMessage::where(
        'community_id',
        $communityId
    )->max('id');

    $updated = CommunityMember::where(
        'community_id',
        $communityId
    )
    ->where(
        'user_id',
        auth()->id()
    )
    ->update([
        'last_read_message_id' => $lastMessageId,
    ]);

    return response()->json([
        'success' => true,
        'updated' => $updated,
        'last_message_id' => $lastMessageId,
        'user_id' => auth()->id(),
        'community_id' => $communityId,
    ]);
}



public function create(Request $request)
{
    $request->validate([
        'community_name' => 'required|string|max:255',
        'community_description' => 'nullable|string',
        'community_image' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:20480',
        'only_admin_can_message' => 'nullable|boolean',
        'users' => 'nullable|array',
        'users.*' => 'exists:users,id',
    ]);

    $imagePath = null;

    // Upload community image to Cloudflare R2
    if ($request->hasFile('community_image')) {
        $imagePath = $request->file('community_image')
            ->store('community_images', 'r2');
    }

    $community = Community::create([
        'creator_id' => auth()->id(),
        'owner_id' => auth()->id(),
        'community_name' => $request->community_name,
        'community_description' => $request->community_description,
        'community_image' => $imagePath,
        'only_admin_can_message' => $request->only_admin_can_message ?? true,
        'last_activity_at' => now(),
    ]);

    // Add owner
    $community->members()->attach(auth()->id(), [
        'role' => 'owner',
        'can_message' => true,
        'muted' => false,
        'joined_at' => now(),
    ]);

    // Add selected users
    if ($request->users) {
        foreach ($request->users as $userId) {
            if ($userId != auth()->id()) {
                $community->members()->syncWithoutDetaching([
                    $userId => [
                        'role' => 'member',
                        'can_message' => true,
                        'muted' => false,
                        'joined_at' => now(),
                    ],
                ]);
            }
        }
    }

    return response()->json([
        'message' => 'Community created',
        'community' => $community->load('members'),
    ]);
}



public function sendCommunityMessage(Request $request)
{
    $request->validate([
        'action' => 'required|in:send,edit,delete,clear',
        'community_id' => 'required|exists:communities,id',
        'message_id' => 'nullable|exists:community_messages,id',
        'type' => 'nullable|in:text,image,voice,video,file,audio',
        'message' => 'nullable|string',
        'file' => 'nullable|file|max:20480',
        'replied_to' => 'nullable|exists:community_messages,id',
        'response_mode' => 'nullable|boolean',
    ]);

    $community = Community::findOrFail(
        $request->community_id
    );

    $userId = auth()->id();

    $member = CommunityMember::where([
        'community_id' => $community->id,
        'user_id' => $userId,
    ])->first();

    if (!$member) {
        return response()->json([
            'message' => 'Not a member',
        ], 403);
    }

    /*
    |--------------------------------------------------------------------------
    | Helper: Delete R2 or legacy public files
    |--------------------------------------------------------------------------
    */

    $deleteStoredFile = function ($path) {
        if (!$path) {
            return;
        }

        if (Storage::disk('r2')->exists($path)) {
            Storage::disk('r2')->delete($path);
        } elseif (Storage::disk('public')->exists($path)) {
            Storage::disk('public')->delete($path);
        }
    };

    /*
    |--------------------------------------------------------------------------
    | DELETE MESSAGE
    |--------------------------------------------------------------------------
    */

    if ($request->action === 'delete') {

        $message = CommunityMessage::where(
            'community_id',
            $community->id
        )->findOrFail($request->message_id);

        if ($message->sender_id != $userId) {
            return response()->json([
                'message' => 'Unauthorized',
            ], 403);
        }

        $deleteStoredFile($message->file);

        $message->deleted_at = now();
        $message->save();

        return response()->json([
            'success' => true,
            'action' => 'delete',
            'message_id' => $message->id,
            'deleted_at' => $message->deleted_at,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | CLEAR MESSAGE
    |--------------------------------------------------------------------------
    */

    if ($request->action === 'clear') {

        $message = CommunityMessage::where(
            'community_id',
            $community->id
        )->findOrFail($request->message_id);

        if ($message->sender_id != $userId) {
            return response()->json([
                'message' => 'Unauthorized',
            ], 403);
        }

        $deleteStoredFile($message->file);

        $message->update([
            'message' => null,
            'file' => null,
            'type' => 'text',
        ]);

        return response()->json([
            'success' => true,
            'action' => 'clear',
            'message' => $message,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | EDIT MESSAGE
    |--------------------------------------------------------------------------
    */

    if ($request->action === 'edit') {

        $request->validate([
            'message' => 'required|string',
        ]);

        $message = CommunityMessage::where(
            'community_id',
            $community->id
        )->findOrFail($request->message_id);

        if ($message->sender_id != $userId) {
            return response()->json([
                'message' => 'Unauthorized',
            ], 403);
        }

        $message->update([
            'message' => $request->message,
            'edited' => true,
        ]);

        $message->load([
            'sender',
            'community',
            'repliedMessage.sender',
        ]);

        return response()->json([
            'success' => true,
            'action' => 'edit',
            'message' => $message,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | CHECK COMMUNITY PERMISSIONS
    |--------------------------------------------------------------------------
    */

    if ($community->is_deleted) {
        return response()->json([
            'message' => 'This channel has been deleted.',
        ], 403);
    }

    if (
        $community->only_admin_can_message &&
        !in_array($member->role, ['owner', 'admin'])
    ) {
        return response()->json([
            'message' => 'Only admins can send messages',
        ], 403);
    }

    /*
    |--------------------------------------------------------------------------
    | DISAPPEARING MESSAGE
    |--------------------------------------------------------------------------
    */

    $mode = $community->disappearing_mode;

    $expiresAt = match ($mode) {
        '24h' => now()->addHours(24),
        '7d' => now()->addDays(7),
        '90d' => now()->addDays(90),
        default => null,
    };

    /*
    |--------------------------------------------------------------------------
    | MESSAGE DATA
    |--------------------------------------------------------------------------
    */

    $data = [
        'community_id' => $community->id,
        'sender_id' => $userId,
        'type' => $request->type ?? 'text',
        'message' => $request->message,
        'replied_to' => $request->replied_to,
        'expires_at' => $expiresAt,
        'response_mode' => $request->boolean('response_mode'),
    ];

    /*
    |--------------------------------------------------------------------------
    | UPLOAD MESSAGE FILE TO CLOUDFLARE R2
    |--------------------------------------------------------------------------
    */

    if ($request->hasFile('file')) {

        $file = $request->file('file');

        $original = pathinfo(
            $file->getClientOriginalName(),
            PATHINFO_FILENAME
        );

        $clean = preg_replace(
            '/[^A-Za-z0-9_\-]/',
            '_',
            $original
        );

        $extension = $file->getClientOriginalExtension();

        $storedName = $clean . '_' . \Illuminate\Support\Str::uuid()
            . '.' . $extension;

        $path = $file->storeAs(
            'community_files',
            $storedName,
            'r2'
        );

        $data['file'] = $path;
    }

    /*
    |--------------------------------------------------------------------------
    | CREATE MESSAGE
    |--------------------------------------------------------------------------
    */

    $message = CommunityMessage::create($data);

    $community->update([
        'last_activity_at' => now(),
    ]);

    $message->load([
        'sender',
        'community',
        'repliedMessage.sender',
    ]);

    /*
    |--------------------------------------------------------------------------
    | EMAIL NOTIFICATIONS FOR OFFLINE MEMBERS
    |--------------------------------------------------------------------------
    */

    $members = CommunityMember::where(
        'community_id',
        $community->id
    )
        ->where('user_id', '!=', $userId)
        ->with('user')
        ->get();

    Log::info('Community email members', [
        'community_id' => $community->id,
        'count' => $members->count(),
    ]);

    foreach ($members as $communityMember) {

        $user = $communityMember->user;

        if (!$user || !$user->email) {
            continue;
        }

        $minutes = $user->last_seen_at
            ? abs(now()->diffInMinutes($user->last_seen_at))
            : 60;

        if ($minutes > 5) {

            Mail::to($user->email)->send(
                new CommunityMessageNotification(
                    $message,
                    $community
                )
            );
        }
    }

    /*
    |--------------------------------------------------------------------------
    | REALTIME BROADCAST
    |--------------------------------------------------------------------------
    */

    broadcast(
        new NewCommunityMessage($message)
    )->toOthers();

    return response()->json([
        'success' => true,
        'action' => 'send',
        'message' => $message,
    ]);
}


public function sendCommunityVoice(Request $request)
{
    $request->validate([
        'community_id' => 'required|exists:communities,id',
        'voice' => 'required|file|mimes:webm,mp3,wav,ogg',
        'message' => 'nullable|string',
        'replied_to' => 'nullable|exists:community_messages,id',
    ]);

    $community = Community::findOrFail(
        $request->community_id
    );

    $member = CommunityMember::where([
        'community_id' => $community->id,
        'user_id' => auth()->id(),
    ])->first();

    if (!$member) {
        return response()->json([
            'message' => 'Not a member of this community'
        ], 403);
    }

    if ($community->is_deleted) {
        return response()->json([
            'message' => 'This channel has been deleted.'
        ], 403);
    }

    // ONLY ADMIN CAN MESSAGE
    if (
        $community->only_admin_can_message &&
        !in_array($member->role, ['owner', 'admin'])
    ) {
        return response()->json([
            'message' => 'Only admins can send messages'
        ], 403);
    }

    // DISAPPEARING MODE
    $mode = $community->disappearing_mode;

    $expiresAt = match ($mode) {
        '24h' => now()->addHours(24),
        '7d' => now()->addDays(7),
        '90d' => now()->addDays(90),
        default => null,
    };

    // STORE VOICE FILE IN CLOUDFLARE R2
    $path = $request->file('voice')->store(
        'community_voices',
        'r2'
    );

    // CREATE MESSAGE
    $message = CommunityMessage::create([
        'community_id' => $community->id,
        'sender_id' => auth()->id(),
        'type' => 'voice',
        'file' => $path,
        'message' => $request->message,
        'replied_to' => $request->replied_to,
        'expires_at' => $expiresAt,
    ]);

    $community->update([
        'last_activity_at' => now(),
    ]);

    $message->load([
        'sender',
        'community',
        'replyTo.sender'
    ]);

    broadcast(
        new NewCommunityMessage($message)
    )->toOthers();

    return response()->json([
        'message' => $message
    ]);
}

  public function react(Request $request)
    {
        $request->validate([
            'message_id' => 'required|exists:community_messages,id',
            'emoji' => 'required|string|max:20',
        ]);

        $userId = auth()->id();

        $message = CommunityMessage::findOrFail(
            $request->message_id
        );

        // ✅ REMOVE IF SAME REACTION EXISTS
        $existing = CommunityMessageReaction::where(
            'community_message_id',
            $message->id
        )
        ->where('user_id', $userId)
        ->where('emoji', $request->emoji)
        ->first();

        if ($existing) {

            $existing->delete();

        } else {

            // ✅ ONE REACTION PER USER
            CommunityMessageReaction::where(
                'community_message_id',
                $message->id
            )
            ->where('user_id', $userId)
            ->delete();

            CommunityMessageReaction::create([
                'community_message_id' => $message->id,
                'user_id' => $userId,
                'emoji' => $request->emoji,
            ]);
        }

        $message->load([
            'sender',
            'reactions.user',
            'repliedTo.sender',
        ]);

        return response()->json($message);
    }

    
    public function approve(Request $request, $id)
{
    $request->validate([
        'text' => 'nullable|string|max:200',
    ]);

    $pending = CommunityPendingResponse::find($id);

    if (!$pending) {
        return response()->json([
            'message' => 'Pending message not found'
        ], 404);
    }

    $message = CommunityMessage::create([
        'community_id'    => $pending->community_id,
        'sender_id'       => $pending->sender_id,
        'message'         => $pending->message,
        'type'            => 'text',
        'replied_to'      => $pending->reply_to,
        'response_mode'   => true,
        'approval_status' => 'approved',
    ]);

    if ($request->filled('text')) {

        CommunityMessageApproval::create([
            'message_id'     => $message->id,
            'admin_id'       => auth()->id(),
            'admin_response' => $request->text,
            'status'         => 'approved',
        ]);
    }

    $message->load([
        'sender',
        'repliedMessage.sender',
        'approvals'
    ]);

    $pending->delete();

    return response()->json([
        'success' => true,
        'message' => $message,
    ]);
}

public function reject(Request $request, $id)
{
    $pending = CommunityPendingResponse::find($id);

    if (!$pending) {
        return response()->json([
            'message' => 'Pending message not found'
        ], 404);
    }

    $pending->delete();

    return response()->json([
        'success' => true,
    ]);
}

public function sendPending(Request $request)
{
    $request->validate([
        'community_id' => 'required',
        'message' => 'required|string|max:200',
        'reply_to' => 'nullable'
    ]);

    CommunityPendingResponse::create([
        'community_id' => $request->community_id,
        'sender_id' => auth()->id(),
        'message' => $request->message,
        'reply_to' => $request->reply_to,
        'status' => 'pending',
    ]);

    return response()->json([
        'success' => true,
    ]);
}

    public function pendingMessages($id)
        {
            $pending = CommunityPendingResponse::with([
                'sender',
                'originalMessage.sender'
            ])
            ->where('community_id', $id)
            ->where('status', 'pending')
            ->latest()
            ->get();

            // ADD THIS
            $pending = $pending->map(function ($msg) {

    if ($msg->originalMessage) {

        $original = $msg->originalMessage;

        if ($original->file) {
            $original->files = [[
                'file_url' => asset('storage/' . $original->file),
                'file_name' => basename($original->file),
                'type' => $original->type,
            ]];
        } else {
            $original->files = [];
        }

        $msg->original_message = $original;

    } else {

        $msg->original_message = null;
    }

    return $msg;
    });

    return response()->json([
        'pending' => $pending
    ]);
    }

    public function download($id)
{
    $message = CommunityMessage::findOrFail($id);

    // Only image and video files are downloadable
    if (!in_array($message->type, ['image', 'video'])) {
        return response()->json([
            'message' => 'File not downloadable'
        ], 403);
    }

    if (!$message->file) {
        return response()->json([
            'message' => 'File not found'
        ], 404);
    }

    // Check R2 first, then fall back to public storage
    $disk = null;

    if (Storage::disk('r2')->exists($message->file)) {
        $disk = 'r2';
    } elseif (Storage::disk('public')->exists($message->file)) {
        $disk = 'public';
    }

    if (!$disk) {
        return response()->json([
            'message' => 'File not found'
        ], 404);
    }

    $extension = pathinfo(
        $message->file,
        PATHINFO_EXTENSION
    );

    $filename = 'community_' .
        $message->id .
        '_' .
        time() .
        '.' .
        $extension;

    $mimeType = Storage::disk($disk)->mimeType(
        $message->file
    ) ?: 'application/octet-stream';

    return Storage::disk($disk)->download(
        $message->file,
        $filename,
        [
            'Content-Type' => $mimeType,
        ]
    );
}

   public function pin(Request $request)
        {
            $request->validate([
                'message_id' => 'required|exists:community_messages,id',
                'days' => 'required|integer|in:7,14,30',
            ]);

            $message = CommunityMessage::findOrFail(
                $request->message_id
            );
 

            $message->is_pinned = true;

            $message->pin_expires_at = now()->addDays(
                (int) $request->days
            );

            $message->save();

            return response()->json([
                'message' =>
                    "Message pinned for {$request->days} days",

                'data' => $message,
            ]);
        }

    public function unpin(Request $request)
{
    $request->validate([
        'message_id' =>
            'required|exists:community_messages,id',
    ]);

    $message = CommunityMessage::findOrFail(
        $request->message_id
    );

    $message->is_pinned = false;
    $message->pin_expires_at = null;

    $message->save();

    return response()->json([
        'message' =>
            'Message unpinned successfully',

        'data' => $message,
    ]);
}
    
    
public function forward(Request $request)
{
    $request->validate([
        'message_ids' => 'required|array|min:1',
        'message_ids.*' => 'required|integer|distinct|exists:community_messages,id',

        'targets' => 'required|array|min:1',
        'targets.*.id' => 'required|integer',
        'targets.*.type' => 'required|in:user,group',
    ]);

    $authId = auth()->id();

    $communityMessages = CommunityMessage::with([
        'sender',
        'community',
        'approvals',
    ])
        ->whereIn('id', $request->message_ids)
        ->get();

    if ($communityMessages->isEmpty()) {
        return response()->json([
            'message' => 'No messages found.'
        ], 404);
    }

    $createdMessages = [];
    $lastChat = null;
    $lastForwardedMessageId = null;

    foreach ($request->targets as $target) {

        /*
        |--------------------------------------------------------------------------
        | Forward to private user
        |--------------------------------------------------------------------------
        */

        if ($target['type'] === 'user') {

            if ($target['id'] == $authId) {
                continue;
            }

            $recipient = User::find($target['id']);

            if (!$recipient) {
                continue;
            }

            $pair = [
                'user_one_id' => min($authId, $target['id']),
                'user_two_id' => max($authId, $target['id']),
            ];

            $chat = Chat::firstOrCreate(
                $pair,
                [
                    'type' => 'private',
                ]
            );

            foreach ($communityMessages as $original) {

                $messageText = $original->message;

                // Use the latest approval response when available
                if ($original->approvals->isNotEmpty()) {

                    $latestApproval = $original->approvals->last();

                    $messageText =
                        $latestApproval->admin_response
                        ?: $original->message;
                }

                $message = Message::create([
                    'chat_id' => $chat->id,
                    'sender_id' => $authId,

                    'message' => $messageText,
                    'type' => $original->type,

                    // Keep the original R2/public storage path
                    'file' => $original->file,

                    'receiver_id' => $target['id'],

                    'is_forwarded' => true,
                    'forwarded_from' => $original->id,

                    'forward_source' => 'community',

                    'forward_source_name' =>
                        $original->community?->community_name,

                    'forward_source_image' =>
                        $original->community?->community_image,

                    'forward_source_message_id' =>
                        $original->id,

                    'forward_source_community_id' =>
                        $original->community_id,
                ]);

                $message->load('sender');

                $lastForwardedMessageId = $message->id;

                $createdMessages[] = $message;
            }

            $lastChat = $chat;
        }

        /*
        |--------------------------------------------------------------------------
        | Forward to group chat
        |--------------------------------------------------------------------------
        */

        if ($target['type'] === 'group') {

            $chat = Chat::where('id', $target['id'])
                ->where('type', 'group')
                ->whereHas('users', function ($query) use ($authId) {
                    $query->where('users.id', $authId);
                })
                ->first();

            if (!$chat) {
                continue;
            }

            foreach ($communityMessages as $original) {

                $messageText = $original->message;

                // Use the latest approval response when available
                if ($original->approvals->isNotEmpty()) {

                    $latestApproval = $original->approvals->last();

                    $messageText =
                        $latestApproval->admin_response
                        ?: $original->message;
                }

                $message = Message::create([
                    'chat_id' => $chat->id,
                    'sender_id' => $authId,

                    'message' => $messageText,
                    'type' => $original->type,

                    // Keep the original R2/public storage path
                    'file' => $original->file,

                    'is_forwarded' => true,
                    'forwarded_from' => $original->id,

                    'forward_source' => 'community',

                    'forward_source_name' =>
                        $original->community?->community_name,

                    'forward_source_image' =>
                        $original->community?->community_image,

                    'forward_source_message_id' =>
                        $original->id,

                    'forward_source_community_id' =>
                        $original->community_id,
                ]);

                $message->load('sender');

                $lastForwardedMessageId = $message->id;

                $createdMessages[] = $message;
            }

            $lastChat = $chat;
        }
    }

    return response()->json([
        'success' => true,

        'chat_id' => $lastChat?->id,
        'chat_type' => $lastChat?->type,

        'message_id' => $lastForwardedMessageId,

        'forwarded_count' => count($createdMessages),

        'messages' => $createdMessages,
    ]);
}

    private function getPrivateCommunity($userA, $userB)
    {
    $pair = [
        'min' => min($userA, $userB),
        'max' => max($userA, $userB),
    ];

    $community = Community::where('type', 'private')
        ->whereHas('members', function ($q) use ($pair) {
            $q->where('user_id', $pair['min']);
        })
        ->whereHas('members', function ($q) use ($pair) {
            $q->where('user_id', $pair['max']);
        })
        ->first();

    if ($community) {
        return $community->id;
    }

    $community = Community::create([
        'creator_id' => $userA,
        'owner_id' => $userA,
        'community_name' => 'Private Chat',
    ]);

    CommunityMember::insert([
        [
            'community_id' => $community->id,
            'user_id' => $pair['min']
        ],
        [
            'community_id' => $community->id,
            'user_id' => $pair['max']
        ],
    ]);

    return $community->id;
}

    public function explore()
{
    $userId = auth()->id();

    $communities = Community::whereDoesntHave(
        'members',
        function ($query) use ($userId) {

            $query->where(
                'user_id',
                $userId
            )
            ->where(
                'membership_status',
                'approved'
            );

        }
    )
    ->withCount([
        'members as followers_count' => function ($query) {

            $query->where(
                'membership_status',
                'approved'
            );

        }
    ])
    ->get();

    return response()->json([
        'communities' => $communities,
    ]);
}


public function follow(Community $community)
{
    $user = auth()->user();

    $community->members()->syncWithoutDetaching([
        $user->id => [
            'membership_status' => 'approved',
            'joined_at' => now(),
        ]
    ]);

    return response()->json([
        'message' => 'Community followed successfully.',
    ]);
}


public function unfollow($id)
{
    $member = CommunityMember::where(
        'community_id',
        $id
    )
    ->where(
        'user_id',
        auth()->id()
    )
    ->where(
        'membership_status',
        'approved'
    )
    ->first();

    if (!$member) {
        return response()->json([
            'success' => false,
            'message' => 'You are not a member of this channel.',
        ], 404);
    }

    $member->update([
        'membership_status' => 'left',
        'last_read_message_id' => null,
    ]);

    return response()->json([
        'success' => true,
        'community_id' => $id,
        'message' => 'Channel left successfully.',
    ]);
}



public function hideCommunity($communityId)
{
    DB::table('community_members')
        ->where(
            'community_id',
            $communityId
        )
        ->where(
            'user_id',
            auth()->id()
        )
        ->update([
            'hidden_until' => now()
                ->addDays(30),
        ]);

    return response()->json([
        'success' => true,
    ]);
}
    

public function removeMember(
    Request $request,
    Community $community
)
{
    CommunityMember::where(
        'community_id',
        $community->id
    )
    ->where(
        'user_id',
        $request->user_id
    )
    ->update([
        'membership_status' => 'removed',
    ]);

    return response()->json([
        'success' => true,
    ]);
}



public function availableMembers($communityId)
{
    $userId = auth()->id();

    $communityMemberIds = DB::table('community_members')
        ->where('community_id', $communityId)
        ->whereIn('membership_status', ['approved'])
        ->pluck('user_id');

    $chatUserIds = Chat::where(function ($query) use ($userId) {

        $query->where('teacher_id', $userId)
            ->orWhere('student_id', $userId)
            ->orWhere('user_one_id', $userId)
            ->orWhere('user_two_id', $userId);

    })
    ->get()
    ->flatMap(function ($chat) use ($userId) {

        $ids = [];

        if (
            $chat->user_one_id &&
            $chat->user_two_id
        ) {

            $ids[] =
                $chat->user_one_id == $userId
                    ? $chat->user_two_id
                    : $chat->user_one_id;
        }

        if (
            $chat->teacher_id &&
            $chat->teacher_id != $userId
        ) {

            $ids[] = $chat->teacher_id;
        }

        if (
            $chat->student_id &&
            $chat->student_id != $userId
        ) {

            $ids[] = $chat->student_id;
        }

        return $ids;

    })
    ->unique()
    ->values();

    $users = User::whereIn(
            'id',
            $chatUserIds
        )
        ->whereNotIn(
            'id',
            $communityMemberIds
        )
        ->get([
            'id',
            'first_name',
            'last_name',
            'profile_photo',
        ]);

    return response()->json([
        'users' => $users,
    ]);
}


public function addMember(
    Request $request,
    Community $community
) {
    $request->validate([
        'user_id' => [
            'required',
            'exists:users,id',
        ],
    ]);

    $userId = $request->user_id;

    $existingMember = CommunityMember::where(
        'community_id',
        $community->id
    )
    ->where(
        'user_id',
        $userId
    )
    ->first();

    if (
        $existingMember &&
        $existingMember->membership_status === 'approved'
    ) {

        return response()->json([
            'success' => false,
            'message' => 'User is already a member.',
        ], 422);
    }

    if ($existingMember) {

        $existingMember->membership_status = 'approved';
        $existingMember->joined_at = now();


        $result = $existingMember->save();


        $existingMember->refresh();

        $existingMember->refresh();


    } else {

        $memberRecord = CommunityMember::create([
            'community_id' => $community->id,
            'user_id' => $userId,
            'role' => 'member',
            'membership_status' => 'approved',
            'joined_at' => now(),
            'can_message' => true,
            'muted' => false,
        ]);

    }

    $member = User::select(
        'id',
        'first_name',
        'last_name',
        'profile_photo'
    )->find($userId);

    return response()->json([
        'success' => true,
        'message' => 'Member added successfully.',
        'member' => $member,
    ]);
}


public function update(
    Request $request,
    Community $community
) {
    $request->validate([
        'community_name' => 'required|string|max:255',
        'community_description' => 'nullable|string',
        'community_image' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:20480',
        'only_admin_can_message' => 'nullable|boolean',
    ]);

    /*
    |--------------------------------------------------------------------------
    | Check owner/admin permission
    |--------------------------------------------------------------------------
    */

    $member = CommunityMember::where(
        'community_id',
        $community->id
    )
        ->where('user_id', auth()->id())
        ->first();

    if (
        !$member ||
        !in_array($member->role, ['owner', 'admin'])
    ) {
        return response()->json([
            'message' => 'Unauthorized',
        ], 403);
    }

    /*
    |--------------------------------------------------------------------------
    | Handle community image upload
    |--------------------------------------------------------------------------
    */

    $imagePath = $community->community_image;

    if ($request->hasFile('community_image')) {

        // Upload new image to Cloudflare R2
        $newImagePath = $request
            ->file('community_image')
            ->store('community_images', 'r2');

        // Delete previous image from R2 or public storage
        if ($community->community_image) {

            if (
                Storage::disk('r2')->exists(
                    $community->community_image
                )
            ) {
                Storage::disk('r2')->delete(
                    $community->community_image
                );
            } elseif (
                Storage::disk('public')->exists(
                    $community->community_image
                )
            ) {
                Storage::disk('public')->delete(
                    $community->community_image
                );
            }
        }

        $imagePath = $newImagePath;
    }

    /*
    |--------------------------------------------------------------------------
    | Update community
    |--------------------------------------------------------------------------
    */

    $community->update([
        'community_name' =>
            $request->community_name,

        'community_description' =>
            $request->community_description,

        'community_image' =>
            $imagePath,

        'only_admin_can_message' =>
            $request->boolean('only_admin_can_message'),
    ]);

    return response()->json([
        'success' => true,

        'message' => 'Channel updated successfully.',

        'community' => $community->load('members'),
    ]);
}


private function deleteCommunityMessageFiles($messages)
{
    foreach ($messages as $message) {

        if (!$message->file) {
            continue;
        }

        // Delete from R2 first
        if (Storage::disk('r2')->exists($message->file)) {

            Storage::disk('r2')->delete($message->file);

        } elseif (Storage::disk('public')->exists($message->file)) {

            // Support older files stored locally
            Storage::disk('public')->delete($message->file);
        }
    }
}

public function clearCommunity(Community $community)
{
    $userId = auth()->id();

    $member = CommunityMember::where(
        'community_id',
        $community->id
    )
        ->where('user_id', $userId)
        ->first();

    if (
        !$member ||
        !in_array($member->role, ['owner', 'admin'])
    ) {
        return response()->json([
            'message' => 'Unauthorized.',
        ], 403);
    }

    // Retrieve messages before deleting database records
    $messages = CommunityMessage::where(
        'community_id',
        $community->id
    )->get();

    // Delete physical attachments from R2/public
    $this->deleteCommunityMessageFiles($messages);

    // Permanently delete community messages
    CommunityMessage::where(
        'community_id',
        $community->id
    )->delete();

    return response()->json([
        'message' => 'Community messages cleared successfully.',
    ]);
}

public function deleteCommunity(Community $community)
{
    $userId = auth()->id();

    $member = CommunityMember::where(
        'community_id',
        $community->id
    )
        ->where('user_id', $userId)
        ->first();

    if (!$member) {
        return response()->json([
            'message' => 'Community not found',
        ], 404);
    }

    // Hide ONLY for this user
    $member->update([
        'hidden_until' => now(),
    ]);

    CommunityMessage::create([
        'community_id' => $community->id,
        'sender_id' => $userId,
        'type' => 'text',
        'is_system' => true,
    ]);

    return response()->json([
        'message' => 'Community removed successfully',
    ]);
}


public function joinCommunityByInvite($token)
{
    $community = Community::where('invite_token', $token)->first();

    if (!$community) {
        return response()->json([
            'message' => 'Invalid invite link'
        ], 404);
    }

    $userId = auth()->id();

    $existing = CommunityMember::where('community_id', $community->id)
        ->where('user_id', $userId)
        ->first();

    if (
        $existing &&
        $existing->membership_status === 'approved'
    ) {
        return response()->json([
            'message' => 'You are already a member of this community.'
        ], 409);
    }

    if (
        $existing &&
        in_array(
            $existing->membership_status,
            ['left', 'removed', 'rejected']
        )
    ) {

        $existing->update([
            'membership_status' => 'approved',
            'role' => 'member',
            'joined_at' => now(),
            'hidden_until' => null,
            'hidden_for_admin' => false,
        ]);

        return response()->json([
            'message' => 'You have rejoined the community successfully.',
        ]);
    }

    CommunityMember::create([
        'community_id' => $community->id,
        'user_id' => $userId,
        'role' => 'member',
        'membership_status' => 'approved',
        'joined_at' => now(),
        'can_message' => true,
        'muted' => false,
    ]);

    return response()->json([
        'message' => 'You joined the community successfully.',
    ]);
}


public function generateCommunityInviteLink(
    Community $community
) {
    $userId = auth()->id();

    $member = CommunityMember::where(
        'community_id',
        $community->id
    )
    ->where(
        'user_id',
        $userId
    )
    ->whereIn(
        'role',
        ['owner', 'admin']
    )
    ->where(
        'membership_status',
        'approved'
    )
    ->first();

    if (!$member) {
        return response()->json([
            'message' => 'Unauthorized.'
        ], 403);
    }

    $community->invite_token = Str::random(40);
    $community->save();

    return response()->json([
        'invite_link' =>
            config('app.frontend_url') .
            '/invite/community/' .
            $community->invite_token,
    ]);
}



public function store(Request $request)
{
    $request->validate([
        'community_id' => 'required|exists:communities,id',
        'reported_user_id' => 'required|exists:users,id',
        'reason' => 'required|string',
        'details' => 'nullable|string',
    ]);

    $authId = auth()->id();

    if ($request->reported_user_id == $authId) {
        return response()->json([
            'message' => 'You cannot report yourself.'
        ], 422);
    }

    $isMember = DB::table('community_members')
        ->where('community_id', $request->community_id)
        ->where('user_id', $authId)
        ->where('membership_status', 'approved')
        ->exists();

    if (!$isMember) {
        return response()->json([
            'message' => 'You are not allowed to report this community.'
        ], 403);
    }

    $community = Community::findOrFail(
        $request->community_id
    );

    $report = CommunityReport::updateOrCreate(
        [
            'community_id' => $request->community_id,
            'reporter_id' => $authId,
            'reported_user_id' => $request->reported_user_id,
        ],
        [
            'reason' => $request->reason,
            'details' => $request->details,
        ]
    );

    $report->load([
        'community',
        'reporter',
        'reportedUser',
    ]);

    $reporter = auth()->user();

    // Notify reported user by email
    Mail::to($report->reportedUser->email)
        ->send(new UserReportedMail($report));

    // Send confirmation to reporter
    Mail::to($reporter->email)
        ->send(new ReporterConfirmationMail($report));

    // Create notification
    Notification::create([
        'user_id' => $request->reported_user_id,
        'type' => 'community_reported',

        'data' => json_encode([
            'community_id' => $community->id,
            'reporter_id' => $authId,

            'reporter_name' => trim(
                $reporter->first_name . ' ' .
                $reporter->last_name
            ),

            'community_name' => $community->community_name,
        ]),

        'redirect_url' => "/community/report/{$community->id}",
        'read' => false,
    ]);

    return response()->json([
        'message' => 'Community report submitted successfully.',
        'report' => $report,
    ]);
}


public function communityReport()
{
    return CommunityReport::with([
        'community',
        'reporter:id,first_name,last_name,email',
        'reportedUser:id,first_name,last_name,email',
    ])
        ->latest()
        ->get();
}


public function show($id)
{
    $report = CommunityReport::with([
        'community:id,community_name,community_image',
        'reporter:id,first_name,last_name,email',
        'reportedUser:id,first_name,last_name,email',
    ])->find($id);

    if (!$report) {
        return response()->json([
            'message' => 'Report not found',
        ], 404);
    }

    return response()->json([
        'report' => $report,
    ]);
}

}
