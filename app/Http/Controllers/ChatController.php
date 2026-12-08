<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Post;
use App\Models\PostMedia;
use App\Models\Chat;
use App\Models\Message;
use App\Models\MessageDownload;
use App\Events\NewMessage;
use Illuminate\Support\Facades\Storage;
use App\Events\TypingEvent;
use App\Models\User;
use App\Models\Block;
use App\Models\MessageReport;
use App\Models\MessageReaction;
use App\Events\MessageSent;
use ProtoneMedia\LaravelFFMpeg\Support\FFMpeg;
use FFMpeg\Coordinate\TimeCode;
use FFMpeg\Format\Video\X264;
use App\Helpers\VideoHelper;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
use App\Models\Group;
use App\Models\MessageFile;
use Illuminate\Support\Facades\Hash;
use App\Services\MessageCryptoService;
use Illuminate\Support\Str;
use App\Mail\NewMessageNotification;
use Illuminate\Support\Facades\Mail;
use Carbon\Carbon;
use App\Events\ChatListUpdated;
use App\Events\UserActivityUpdated;
use Illuminate\Support\Facades\Auth;
use Illuminate\Http\File;


class ChatController extends Controller
{


protected function chatFileUrl($path)
{
    if (!$path) {
        return null;
    }

    if (filter_var($path, FILTER_VALIDATE_URL)) {
        return $path;
    }

    if (Storage::disk('r2')->exists($path)) {
        return Storage::disk('r2')->url($path);
    }

    if (Storage::disk('public')->exists($path)) {
        return Storage::disk('public')->url($path);
    }

    return null;
}


public function messages(Chat $chat)
{
    $userId = auth()->id();

        $isAdmin = DB::table('chat_user')
        ->where('chat_id', $chat->id)
        ->where('user_id', $userId)
        ->where('role', 'admin')
        ->exists();

    $onlyAdminCanSend = $chat->only_admin_send ?? false;
 
    if ($chat->isBlockedFor($userId)) {
        return response()->json([
            'message' => 'This chat is blocked'
        ], 403);
    }
 

    Message::where('chat_id', $chat->id)
        ->where('is_pinned', true)
        ->whereNotNull('pin_expires_at')
        ->where('pin_expires_at', '<=', now())
        ->update([
            'is_pinned' => false,
            'pin_expires_at' => null,
        ]);
 

    $myLastReadId = DB::table('chat_user')
        ->where('chat_id', $chat->id)
        ->where('user_id', $userId)
        ->value('last_read_message_id');

    $otherLastReadId = DB::table('chat_user')
        ->where('chat_id', $chat->id)
        ->where('user_id', '!=', $userId)
        ->value('last_read_message_id');

    Message::where('chat_id', $chat->id)
        ->active()
        ->whereNull('delivered_at')
        ->where('sender_id', '!=', $userId)
        ->update([
            'delivered_at' => now()
        ]);
 
    $membership = DB::table('chat_user')
        ->where('chat_id', $chat->id)
        ->where('user_id', $userId)
        ->first();

    $joinedAt = $membership?->joined_at;
 

    $messages = Message::where('chat_id', $chat->id)
        ->active()
        ->whereDoesntHave('messageUsers', function ($q) use ($userId) {
            $q->where('user_id', $userId)
                ->where('deleted', 1);
        })
        ->when($joinedAt, function ($query) use ($joinedAt) {
            $query->where(function ($q) use ($joinedAt) {
                $q->where('created_at', '>=', $joinedAt)
                    ->orWhere('type', 'system');
            });
        })
        ->with([
            'sender:id,first_name,last_name,role',

            'reactions:id,message_id,user_id,emoji',

            'reactions.user:id,first_name,last_name',

            'post',

            'postMedia' => function ($query) {
                $query
                    ->select([
                        'id',
                        'post_id',
                        'type',
                        'path',
                        'order',
                    ])
                    ->with([
                        'description:id,post_media_id,type,content',
                    ]);
            },
        ])
        ->orderBy('id', 'asc')
        ->get();
 

    $lastReadId = $myLastReadId ?? 0;

    $lastOpenedAt = DB::table('chat_user')
        ->where('chat_id', $chat->id)
        ->where('user_id', $userId)
        ->value('last_opened_at');

    $unreadCount = Message::where('chat_id', $chat->id)
        ->active()
        ->where('sender_id', '!=', $userId)
        ->where('id', '>', $lastReadId)
        ->count();
 

    $result = [];
    $groupMap = [];
 

    $readerUser = DB::table('chat_user')
        ->join(
            'users',
            'users.id',
            '=',
            'chat_user.user_id'
        )
        ->where('chat_user.chat_id', $chat->id)
        ->where('chat_user.user_id', '!=', $userId)
        ->select(
            'users.id',
            'users.first_name',
            'users.last_name'
        )
        ->first();
 

    foreach ($messages as $msg) {
 

        $status = 'sent';

        if ($msg->sender_id == $userId) {

            if (
                $otherLastReadId &&
                $msg->id <= $otherLastReadId
            ) {
                $status = 'read';
            } elseif ($msg->delivered_at) {
                $status = 'delivered';
            }
        }
 

        $readBy = null;
        $readByName = null;

        if (
            $status === 'read' &&
            $readerUser
        ) {
            $readBy = [
                'id' => $readerUser->id,
                'first_name' => $readerUser->first_name,
                'last_name' => $readerUser->last_name,
            ];

            $readByName =
                $readerUser->first_name .
                ' ' .
                $readerUser->last_name;
        }

         

        $replyData = null;

        if ($msg->replied_to) {

            $repliedArray = is_string($msg->replied_to)
                ? json_decode(
                    $msg->replied_to,
                    true
                )
                : $msg->replied_to;

            if (is_array($repliedArray)) {

                $replyData = [
                    'id' =>
                        $repliedArray['id'] ?? null,

                    'type' =>
                        $repliedArray['type'] ?? 'text',

                    'message' =>
                        $repliedArray['message'] ?? null,

                    'iv' =>
                        $repliedArray['iv'] ?? null,

                    'sender' => [
                        'id' =>
                            $repliedArray['sender']['id']
                            ?? null,

                        'first_name' =>
                            $repliedArray['sender']['first_name']
                            ?? 'User',

                        'last_name' =>
                            $repliedArray['sender']['last_name']
                            ?? '',
                    ],
                ];
            }
        }
 

        $base = [
            'id' => $msg->id,

            'chat_id' => $msg->chat_id,

            'sender_id' => $msg->sender_id,

            'type' => $msg->type,

            'message' => $msg->message,

            'iv' => $msg->iv,

            'reel_preview' => null,

            'post_id' => $msg->post_id,

            'post_media_id' =>
                $msg->post_media_id,

            'reactions' =>
                $msg->reactions->map(
                    function ($reaction) {
                        return [
                            'id' =>
                                $reaction->id,

                            'emoji' =>
                                $reaction->emoji,

                            'user_id' =>
                                $reaction->user_id,

                            'user' =>
                                $reaction->user
                                    ? [
                                        'id' =>
                                            $reaction->user->id,

                                        'first_name' =>
                                            $reaction->user->first_name,

                                        'last_name' =>
                                            $reaction->user->last_name,
                                    ]
                                    : null,
                        ];
                    }
                ),

            'group_id' =>
                $msg->group_id,

            'sender' =>
                $msg->sender,

            'is_forwarded' =>
                $msg->is_forwarded ?? false,

            'created_at' =>
                $msg->created_at?->toISOString(),

            'is_pinned' =>
                (bool) $msg->is_pinned,

            'pin_expires_at' =>
                $msg->pin_expires_at
                    ? \Carbon\Carbon::parse(
                        $msg->pin_expires_at
                    )->toISOString()
                    : null,

            'status' =>
                $status,

            'delivered_at' =>
                $msg->delivered_at,

            'read_by' =>
                $readBy,

            'read_by_name' =>
                $readByName,

            'replied_to' =>
                $replyData,

            'forward_source' =>
                $msg->forward_source,

            'forward_source_name' =>
                $msg->forward_source_name,

            'forward_source_image' =>
            $this->chatFileUrl($msg->forward_source_image),
            
            'forward_source_message_id' =>
                $msg->forward_source_message_id,

            'forward_source_community_id' =>
                $msg->forward_source_community_id,

            'meeting_call_type' =>
                $msg->meeting_call_type,

            'meeting_expires_at' =>
                $msg->meeting_expires_at,

            'meeting_room_id' =>
                $msg->meeting_room_id,

            'meeting_link' =>
                $msg->meeting_link,
        ];
 

        if (
            $msg->type === 'reel' &&
            $msg->post
        ) {

            if ($msg->postMedia) {

                $base['reel_preview'] = [
                    'post_id' =>
                        $msg->post->id,

                    'media_id' =>
                        $msg->postMedia->id,

                    'type' =>
                        $msg->postMedia->type,

                    'url' => $this->chatFileUrl(
                            $msg->postMedia->path
                        ),

                    'description' =>
                        $msg->postMedia->description
                            ? [
                                'id' =>
                                    $msg->postMedia
                                        ->description
                                        ->id,

                                'type' =>
                                    $msg->postMedia
                                        ->description
                                        ->type,

                                'content' =>
                                    $msg->postMedia
                                        ->description
                                        ->content,
                            ]
                            : null,

                    'content' =>
                        $msg->post->content,

                    'reel_type' =>
                        $msg->post->reel_type,
                ];

            } else {

                $base['reel_preview'] = [
                    'post_id' =>
                        $msg->post->id,

                    'media_id' =>
                        null,

                    'type' =>
                        'content',

                    'url' =>
                        null,

                    'content' =>
                        $msg->post->content,

                    'description' =>
                        null,

                    'reel_type' =>
                        $msg->post->reel_type,
                ];
            }
        }
 
        if ($msg->group_id) {

            if (!isset(
                $groupMap[$msg->group_id]
            )) {

                $groupMap[$msg->group_id] = $base;

                $groupMap[
                    $msg->group_id
                ]['files'] = [];

                $result[] =
                    &$groupMap[$msg->group_id];
            }
 

            $groupMap[
                $msg->group_id
            ]['files'][] = [

                'id' =>
                    $msg->id,

                'file_url' => $this->chatFileUrl(
                        $msg->file
                    ),

                'file_name' =>
                    $msg->file_name,

                'type' =>
                    $msg->type,

                'description' =>
                    $msg->description,

                'duration' =>
                    $msg->duration ?? null,
            ];

        } else {

            
            $base['files'] = [[

                'id' =>
                    $msg->id,

                'file_url' => $this->chatFileUrl(
                        $msg->file
                    ),

                'file_name' =>
                    $msg->file_name,

                'type' =>
                    $msg->type,

                'description' =>
                    $msg->description,

                'duration' =>
                    $msg->duration ?? null,
            ]];

            $result[] = $base;
        }
    }
 

    
    

    if (!$chat->chat_key_user1) {
            $chatKey = base64_encode(
                random_bytes(32)
            );

            $chat->update([
                'chat_key_user1' => encrypt($chatKey),
                'chat_key_user2' => encrypt($chatKey),
            ]);
                    } else {
                try {
                    $chatKey = decrypt(
                        $chat->chat_key_user1
                    );
                } catch (\Throwable $e) {

                    \Log::error(
                        'CHAT ENCRYPTION KEY DECRYPTION FAILED',
                        [
                            'chat_id' => $chat->id,
                            'error' => $e->getMessage(),
                        ]
                    );

                    return response()->json([
                        'message' =>
                            'Chat encryption key is corrupted. Please contact support.',
                    ], 422);
                }
            }


    return response()->json([
        'messages' =>
            $result,

        'last_read_message_id' =>
            $myLastReadId,

        'unread_count' =>
            $unreadCount,

        'is_admin' =>
            $isAdmin,

        'only_admin_can_send' =>
            $onlyAdminCanSend,

        'chat_key' =>
            $chatKey,
    ]);
}

public function deleteChat(Chat $chat)
{
    $userId = auth()->id();

    // ✅ CHECK USER EXISTS IN CHAT
    $member = DB::table('chat_user')
        ->where('chat_id', $chat->id)
        ->where('user_id', $userId)
        ->first();

    if (!$member) {
        return response()->json([
            'message' => 'Chat not found'
        ], 404);
    }

    // ✅ HIDE CHAT FOR CURRENT USER ONLY
    DB::table('chat_user')
        ->where('chat_id', $chat->id)
        ->where('user_id', $userId)
        ->update([
            'hidden_at' => now(),
        ]);

    return response()->json([
        'message' => 'Chat removed successfully'
    ]);
}


public function oldMessage(Request $request)
{
    $userId = auth()->id();

    if (!$userId) {
        return response()->json([
            'message' => 'Unauthenticated'
        ], 401);
    }

    $chatId = $request->query('chat_id');
    $before = $request->query('before');

    if (!$chatId) {
        return response()->json([
            'message' => 'chat_id is required'
        ], 422);
    }

    // Validate chat membership.
    $member = DB::table('chat_user')
        ->where('chat_id', $chatId)
        ->where('user_id', $userId)
        ->first();

    if (!$member) {
        return response()->json([
            'message' => 'Chat not found'
        ], 404);
    }

    // Retrieve older messages.
    $query = Message::where('chat_id', $chatId)
        ->active()
        ->whereDoesntHave('messageUsers', function ($q) use ($userId) {
            $q->where('user_id', $userId)
                ->where('deleted', 1);
        });

    // Load messages older than the current first message.
    if ($before) {
        $query->where('id', '<', $before);
    }

    $messages = $query
        ->with([
            'sender:id,first_name,last_name,role',
            'reactions:id,message_id,user_id,emoji',
            'reactions.user:id,first_name,last_name',
        ])
        ->orderBy('id', 'desc')
        ->limit(30)
        ->get()
        ->reverse()
        ->values()
        ->map(function ($msg) {

            $data = $msg->toArray();

            $data['created_at'] =
                $msg->created_at?->toISOString();

            $data['status'] = match (true) {
                !is_null($msg->read_at) => 'read',
                !is_null($msg->delivered_at) => 'delivered',
                default => 'sent',
            };

            // R2/public storage URL.
            $data['file_url'] = $this->chatFileUrl(
                $msg->file
            );

            // Preserve original file information.
            $data['file_name'] = $msg->file_name;

            return $data;
        });

    return response()->json([
        'data' => $messages
    ]);
}

 
public function index()
{
    $userId = auth()->id();

    if (!$userId) {
        return response()->json([
            'message' => 'Unauthenticated.',
        ], 401);
    }

    $chats = Chat::query()
        ->where(function ($q) use ($userId) {
            $q->where('teacher_id', $userId)
                ->orWhere('student_id', $userId)
                ->orWhere('user_one_id', $userId)
                ->orWhere('user_two_id', $userId)
                ->orWhereHas('users', function ($sub) use ($userId) {
                    $sub->where('chat_user.user_id', $userId);
                });
        })

        // Remove private chats whose other user no longer exists.
        ->where(function ($q) use ($userId) {
            $q->where('type', 'group')
                ->orWhere(function ($sub) use ($userId) {
                    $sub->where('type', '!=', 'group')
                        ->where(function ($other) use ($userId) {
                            $other
                                ->where(function ($x) use ($userId) {
                                    $x->where('user_one_id', $userId)
                                        ->whereExists(function ($exists) {
                                            $exists->selectRaw('1')
                                                ->from('users')
                                                ->whereColumn(
                                                    'users.id',
                                                    'chats.user_two_id'
                                                );
                                        });
                                })
                                ->orWhere(function ($x) use ($userId) {
                                    $x->where('user_two_id', $userId)
                                        ->whereExists(function ($exists) {
                                            $exists->selectRaw('1')
                                                ->from('users')
                                                ->whereColumn(
                                                    'users.id',
                                                    'chats.user_one_id'
                                                );
                                        });
                                });
                        });
                });
        })

        ->with([
            'teacher',
            'student',
            'blocks',

            'messages' => function ($q) use ($userId) {
                $q->active()
                    ->whereDoesntHave('messageUsers', function ($sub) use ($userId) {
                        $sub->where('user_id', $userId)
                            ->where('deleted', 1);
                    })
                    ->with([
                        'sender:id,first_name,last_name',
                        'reader:id,first_name,last_name',
                    ])
                    ->orderByDesc('id')
                    ->limit(1);
            },
        ])

        ->orderByDesc('last_activity_at')
        ->get();

    // Load the current user's membership rows in one query.
    $membershipRows = DB::table('chat_user')
        ->where('user_id', $userId)
        ->whereIn('chat_id', $chats->pluck('id'))
        ->get()
        ->keyBy('chat_id');

    // Check hidden group memberships and restore visibility only
    // when a new active message arrived after the user hid the group.
    $groupIdsToCheck = $chats
        ->where('type', 'group')
        ->filter(function ($chat) use ($membershipRows) {
            $membership = $membershipRows->get($chat->id);

            return $membership
                && $membership->hidden_at
                && in_array(
                    $membership->status,
                    ['approved', 'pending']
                );
        })
        ->pluck('id')
        ->values();

    $groupLatestMessages = collect();

    if ($groupIdsToCheck->isNotEmpty()) {
        $groupLatestMessages = Message::query()
            ->whereIn('chat_id', $groupIdsToCheck)
            ->active()
            ->orderByDesc('id')
            ->get(['id', 'chat_id', 'created_at'])
            ->groupBy('chat_id')
            ->map(fn ($messages) => $messages->first());
    }

    $visibleChats = $chats->filter(function ($chat) use (
        $userId,
        $membershipRows,
        $groupLatestMessages
    ) {
        if ($chat->type !== 'group') {
                $membership = $membershipRows->get($chat->id);

                // Hide private chats that the user has hidden.
                if ($membership?->hidden_at) {
                    return false;
                }

                return true;
            }

        $membership = $membershipRows->get($chat->id);
        // Provide the existing chat encryption key to this participant.
        try {
            $chat->chat_key = $chat->chat_key_user1
                ? decrypt($chat->chat_key_user1)
                : null;
        } catch (\Throwable $e) {
            \Log::error('Chat list key decryption failed', [
                'chat_id' => $chat->id,
                'error' => $e->getMessage(),
            ]);

            $chat->chat_key = null;
        }

        if (!$membership) {
            return false;
        }

        if (
            $membership->hidden_at &&
            in_array(
                $membership->status,
                ['left', 'removed', 'rejected']
            )
        ) {
            return false;
        }

        if (
            $membership->hidden_at &&
            in_array(
                $membership->status,
                ['approved', 'pending']
            )
        ) {
            $latestMessage = $groupLatestMessages->get($chat->id);

            if (
                !$latestMessage ||
                $latestMessage->created_at <= $membership->hidden_at
            ) {
                return false;
            }

            DB::table('chat_user')
                ->where('chat_id', $chat->id)
                ->where('user_id', $userId)
                ->update(['hidden_at' => null]);
        }

        return true;
    })->values();

    $visibleIds = $visibleChats->pluck('id');

    // Count unread messages for all visible chats in one query.
    $unreadCounts = Message::query()
        ->select('chat_id', DB::raw('COUNT(*) as unread_count'))
        ->whereIn('chat_id', $visibleIds)
        ->active()
        ->where('sender_id', '!=', $userId)
        ->whereDoesntHave('messageUsers', function ($q) use ($userId) {
            $q->where('user_id', $userId)
                ->where('deleted', 1);
        })
        ->whereRaw(
            'messages.id > COALESCE((
                SELECT chat_user.last_read_message_id
                FROM chat_user
                WHERE chat_user.chat_id = messages.chat_id
                AND chat_user.user_id = ?
                LIMIT 1
            ), 0)',
            [$userId]
        )
        ->groupBy('chat_id')
        ->pluck('unread_count', 'chat_id');

    // Load group members for all visible groups in one query.
    $groupIds = $visibleChats
        ->where('type', 'group')
        ->pluck('id');

    $groupMembers = collect();

    if ($groupIds->isNotEmpty()) {
        $groupMembers = DB::table('chat_user')
            ->join('users', 'users.id', '=', 'chat_user.user_id')
            ->whereIn('chat_user.chat_id', $groupIds)
            ->where(function ($q) {
                $q->where('chat_user.status', 'approved')
                    ->orWhere('chat_user.role', 'admin');
            })
            ->select(
                'chat_user.chat_id',
                'users.id',
                'users.first_name',
                'users.last_name',
                'chat_user.role'
            )
            ->get()
            ->groupBy('chat_id');
    }

    $visibleChats->each(function ($chat) use (
        $userId,
        $membershipRows,
        $unreadCounts,
        $groupMembers
    ) {
        $membership = $membershipRows->get($chat->id);

        $chat->unread_count = (int) ($unreadCounts[$chat->id] ?? 0);

        // The eager-loaded messages relation contains at most one message.
        $latest = $chat->messages->first();

        $chat->latest_message = $latest;

        unset($chat->messages);

        if ($chat->type === 'group') {
            $chat->group_name = $chat->name;
            $chat->my_role = $membership?->role;
            $chat->membership_status = $membership?->status;
            $chat->members = $groupMembers->get($chat->id, collect())
                ->map(function ($member) {
                    return [
                        'id' => $member->id,
                        'first_name' => $member->first_name,
                        'last_name' => $member->last_name,
                        'role' => $member->role,
                    ];
                })
                ->values();
        } else {
            $otherId = (int) $chat->user_one_id === (int) $userId
                ? $chat->user_two_id
                : $chat->user_one_id;

            $chat->other_user = $otherId
                ? User::find($otherId)
                : null;
        }

        $block = $chat->blocks->first();

        $chat->block_info = $block ? [
            'blocked' => true,
            'blocker_id' => $block->blocker_id,
            'blocked_id' => $block->blocked_id,
            'is_blocked_by_me' =>
                (int) $block->blocker_id === (int) $userId,
            'is_blocked_by_other' =>
                (int) $block->blocker_id !== (int) $userId,
        ] : null;

        $chat->latest_message_status = $latest
            ? (
                $latest->read_at
                    ? 'read'
                    : (
                        $latest->delivered_at
                            ? 'delivered'
                            : 'sent'
                    )
            )
            : null;

        $chat->latest_message_read_by_name =
            $latest?->reader?->first_name;
    });

    return response()->json($visibleChats->values());
}


// $type === 'video' &&
public function send(Request $request)
{
    $request->validate([
        'chat_id' => 'required|exists:chats,id',

        'type' => 'nullable|in:text,image,voice,video,file,audio',

        'types' => 'nullable|array',
        'types.*' => 'in:image,video,voice,file,audio',

        'message' => 'nullable|string',

        'file' => 'nullable|file|max:20480',

        'files' => 'nullable|array',
        'files.*' => 'file|max:20480',

        /*
        |--------------------------------------------------------------------------
        | MEDIA DESCRIPTIONS
        |--------------------------------------------------------------------------
        */

        'descriptions' => 'nullable|array',
        'descriptions.*' => 'nullable|string|max:700',

        'trim_start' => 'nullable|array',
        'trim_end' => 'nullable|array',

        'replied_to' => 'nullable|exists:messages,id',

        'group_id' => 'nullable|string',

        'iv' => 'nullable|string',
    ]);

    $chat = Chat::findOrFail($request->chat_id);
 

    if (
        !$chat->chat_key_user1 ||
        !$chat->chat_key_user2
    ) {
        $chatKey = base64_encode(
            random_bytes(32)
        );

        $chat->chat_key_user1 = encrypt($chatKey);
        $chat->chat_key_user2 = encrypt($chatKey);

        $chat->save();
    }

    if (
        empty($chat->chat_key_user1) ||
        empty($chat->chat_key_user2)
    ) {
        $chatKey = base64_encode(
            random_bytes(32)
        );

        $chat->update([
            'chat_key_user1' => encrypt($chatKey),
            'chat_key_user2' => encrypt($chatKey),
        ]);
    } else {
        try {
            $chatKey = decrypt(
                $chat->chat_key_user1
            );
        } catch (\Throwable $e) {

            \Log::error(
                'CHAT KEY DECRYPT FAILED',
                [
                    'chat_id' => $chat->id,
                    'error' => $e->getMessage(),
                ]
            );

            return response()->json([
                'message' =>
                    'Chat encryption key is corrupted.',
            ], 422);
        }
    }

    if (empty($chatKey)) {
        return response()->json([
            'message' =>
                'Chat encryption key missing.',
        ], 422);
    }

    

    $repliedMessage = $request->replied_to
        ? Message::find($request->replied_to)
        : null;
 

        $messageText = $request->message;
        $iv = $request->iv;

        if ($request->filled('message') && !$request->filled('iv')) {
            return response()->json([
                'message' => 'Encrypted message IV is required.',
            ], 422);
        }
    

    if (
        $chat->isBlockedFor(
            auth()->id()
        )
    ) {
        return response()->json([
            'message' =>
                'You are blocked in this chat',
        ], 403);
    }

     
        $senderId = auth()->id();

        $receiverId = null;
 

        if (
            $chat->teacher_id &&
            $chat->student_id
        ) {
            $receiverId =
                $chat->teacher_id == $senderId
                    ? $chat->student_id
                    : $chat->teacher_id;
        }
 

        if (
            !$receiverId &&
            $chat->user_one_id &&
            $chat->user_two_id
        ) {
            $receiverId =
                $chat->user_one_id == $senderId
                    ? $chat->user_two_id
                    : $chat->user_one_id;
        }
 

        if (!$receiverId) {

            $receiverId = DB::table('chat_user')
                ->where('chat_id', $chat->id)
                ->where('user_id', '!=', $senderId)
                ->value('user_id');
        }
 

        if (
            !$receiverId &&
            $chat->type !== 'group'
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Unable to determine the recipient for this chat.',
            ], 422);
        }
    

    $mode = $chat->disappearing_mode;

    $expiresAt = match ($mode) {
        '24h' => now()->addHours(24),
        '7d' => now()->addDays(7),
        '90d' => now()->addDays(90),
        default => null,
    };
 

    $generateFileName = function ($file) {

        $original = pathinfo(
            $file->getClientOriginalName(),
            PATHINFO_FILENAME
        );

        $extension =
            $file->getClientOriginalExtension();

        $clean = preg_replace(
            '/[^A-Za-z0-9_\-]/',
            '_',
            $original
        );

        return $clean .
            '_' .
            time() .
            '_' .
            uniqid() .
            '.' .
            $extension;
    };
 

    $starts =
        $request->trim_start ?? [];

    $ends =
        $request->trim_end ?? [];

    $types =
        $request->types ?? [];

    $descriptions =
        $request->descriptions ?? [];
 

    $repliedData = $repliedMessage
        ? [
            'id' =>
                $repliedMessage->id,

            'type' =>
                $repliedMessage->type,

            'message' =>
                $repliedMessage->message,

            'iv' =>
                $repliedMessage->iv,

            'sender' =>
                $repliedMessage->sender
                    ? [
                        'id' =>
                            $repliedMessage->sender->id,

                        'first_name' =>
                            $repliedMessage
                                ->sender
                                ->first_name,

                        'last_name' =>
                            $repliedMessage
                                ->sender
                                ->last_name,
                    ]
                    : null,
        ]
        : null;

    $messages = [];


    if (
        $request->hasFile('files')
    ) {

        $files =
            $request->file('files');
 

        $hasDescription = collect($files)
            ->keys()
            ->contains(function ($index) use ($descriptions) {

                $description =
                    isset($descriptions[$index])
                        ? trim(
                            (string) $descriptions[$index]
                        )
                        : '';

                return $description !== '';
            });
 
        $onlyImagesAndVideos =
            collect($files)
                ->keys()
                ->every(function ($index) use ($types) {

                    $type =
                        $types[$index]
                        ?? 'file';

                    return in_array(
                        $type,
                        [
                            'image',
                            'video',
                        ],
                        true
                    );
                });

        $shouldGroup =
            count($files) > 1 &&
            $onlyImagesAndVideos &&
            !$hasDescription;

       
        if ($shouldGroup) {

            $groupId =
                $request->input('group_id')
                ?: uniqid('grp_');

        } else {

           
            $groupId = null;
        }

        

        foreach (
            $files as $index => $file
        ) {

            $storedName =
                $generateFileName($file);

         

            $type =
                $types[$index]
                ?? 'file';
 

            $description =
                isset($descriptions[$index])
                    ? trim(
                        (string) $descriptions[$index]
                    )
                    : null;

            if (
                $description === ''
            ) {
                $description = null;
            }
 

            $start =
                $starts[$index] ?? 0;

            $end =
                $ends[$index] ?? 0;

            $path = null;


        if (
            $type === 'video' &&
            $end > $start
        ) {
            $tempPath = $file->getRealPath();

            $outputName = 'trimmed_' . $storedName;

            // FFmpeg must process the video on the local server first.
            $outputDirectory = storage_path('app/temp/chat_files');

            if (!is_dir($outputDirectory)) {
                mkdir($outputDirectory, 0775, true);
            }

            $outputFullPath = $outputDirectory . DIRECTORY_SEPARATOR . $outputName;

            $command =
                "ffmpeg -ss " .
                escapeshellarg($start) .
                " -i " .
                escapeshellarg($tempPath) .
                " -to " .
                escapeshellarg($end - $start) .
                " -c:v libx264 -c:a aac " .
                escapeshellarg($outputFullPath) .
                " 2>&1";

            exec($command, $output, $returnCode);

            if (
                $returnCode !== 0 ||
                !file_exists($outputFullPath)
            ) {
                // If trimming fails, upload the original video to R2.
                $path = $file->storeAs(
                    'chat_files',
                    $storedName,
                    'r2'
                );
            } else {
                // Upload the trimmed video to R2.
                $path = Storage::disk('r2')->putFileAs(
                    'chat_files',
                    new File($outputFullPath),
                    $outputName
                );

                // Remove the temporary local copy after uploading.
                if (file_exists($outputFullPath)) {
                    unlink($outputFullPath);
                }
            }
        } else {
            // Upload untrimmed files directly to R2.
            $path = $file->storeAs(
                'chat_files',
                $storedName,
                'r2'
            );
        }
 
            $originalName =
                $file->getClientOriginalName();

            $cleanName =
                preg_replace(
                    '/[^A-Za-z0-9_\-\.]/',
                    '_',
                    $originalName
                );

            /*
            |--------------------------------------------------------------------------
            | CREATE MESSAGE
            |--------------------------------------------------------------------------
            */

            $messages[] =
                Message::create([
                    'chat_id' =>
                        $chat->id,

                    'sender_id' =>
                        auth()->id(),

                    'receiver_id' =>
                        $receiverId,

                    'type' =>
                        $type,

                    'message' =>
                        $messageText,

                    'iv' =>
                        $iv,

                    'file' =>
                        $path,

                    'file_name' =>
                        $cleanName,

                    'description' =>
                        $description,

                    'replied_to' =>
                        $repliedData,

                    'is_read' =>
                        false,

                    'expires_at' =>
                        $expiresAt,

                   
                    'group_id' =>
                        $groupId,
                ]);
        }
    }
 
    elseif (
        $request->hasFile('file')
    ) {

        $file =
            $request->file('file');

        $storedName =
            $generateFileName($file);

        $type =
            $request->type ?? 'file';

        $start =
            $request->trim_start[0]
            ?? 0;

        $end =
            $request->trim_end[0]
            ?? 0;
 

        $description =
            $request->input(
                'description'
            );

        if (
            $description !== null
        ) {
            $description =
                trim($description);
        }

        if (
            $description === ''
        ) {
            $description = null;
        }

        $path = null;


        if (
            $type === 'video' &&
            $end > $start
        ) {
            $tempPath = $file->getRealPath();

            $outputName = 'trimmed_' . $storedName;

            $outputDirectory = storage_path('app/temp/chat_files');

            if (!is_dir($outputDirectory)) {
                mkdir($outputDirectory, 0775, true);
            }

            $outputFullPath = $outputDirectory . DIRECTORY_SEPARATOR . $outputName;

            $command =
                "ffmpeg -ss " .
                escapeshellarg($start) .
                " -i " .
                escapeshellarg($tempPath) .
                " -to " .
                escapeshellarg($end - $start) .
                " -c:v libx264 -c:a aac " .
                escapeshellarg($outputFullPath) .
                " 2>&1";

            exec($command, $output, $returnCode);

            if (
                $returnCode !== 0 ||
                !file_exists($outputFullPath)
            ) {
                $path = $file->storeAs(
                    'chat_files',
                    $storedName,
                    'r2'
                );
            } else {
                $path = Storage::disk('r2')->putFileAs(
                    'chat_files',
                    new File($outputFullPath),
                    $outputName
                );

                if (file_exists($outputFullPath)) {
                    unlink($outputFullPath);
                }
            }
        } else {
            $path = $file->storeAs(
                'chat_files',
                $storedName,
                'r2'
            );
        }
        

        $originalName =
            $file->getClientOriginalName();

        $cleanName =
            preg_replace(
                '/[^A-Za-z0-9_\-\.]/',
                '_',
                $originalName
            );
 

        $messages[] =
            Message::create([
                'chat_id' =>
                    $chat->id,

                'sender_id' =>
                    auth()->id(),

                'receiver_id' =>
                    $receiverId,

                'type' =>
                    $type,

                'message' =>
                    $messageText,

                'iv' =>
                    $iv,

                'file' =>
                    $path,

                'file_name' =>
                    $cleanName,

                'description' =>
                    $description,

                'replied_to' =>
                    $repliedData,

                'is_read' =>
                    false,

                'expires_at' =>
                    $expiresAt,

                'group_id' =>
                    $request->group_id,
            ]);
    }
 

    else {

        $messages[] =
            Message::create([
                'chat_id' =>
                    $chat->id,

                'sender_id' =>
                    auth()->id(),

                'receiver_id' =>
                    $receiverId,

                'type' =>
                    'text',

                'message' =>
                    $messageText,

                'iv' =>
                    $iv,

                'replied_to' =>
                    $repliedData,

                'is_read' =>
                    false,

                'expires_at' =>
                    $expiresAt,
            ]);
    }
 

    foreach (
        $messages as $message
    ) {

        $userIds = collect([
            $chat->teacher_id,
            $chat->student_id,
            $chat->user_one_id,
            $chat->user_two_id,
        ])
            ->filter()
            ->unique();

        foreach (
            $userIds as $userId
        ) {

            $message
                ->users()
                ->syncWithoutDetaching([
                    $userId => [
                        'deleted' =>
                            false,
                    ],
                ]);
        }

        

        DB::table('chat_user')
            ->where(
                'chat_id',
                $chat->id
            )
            ->where(
                'user_id',
                '!=',
                auth()->id()
            )
            ->update([
                'hidden_at' =>
                    null,
            ]);

        
        $message->load(['sender', 'receiver']);

        broadcast(new NewMessage($message))->toOthers();

        
        if ($message->receiver && $message->receiver->email) {
            Mail::to($message->receiver->email)
                ->send(new NewMessageNotification($message));
        }

    }
 

    Chat::where(
        'id',
        $chat->id
    )->update([
        'last_activity_at' =>
            now(),
    ]);

     

    $responseMessages = [];

        
    
 

    $recipientIds = DB::table('chat_user')
        ->where('chat_id', $chat->id)
        ->pluck('user_id')
        ->merge([
            $chat->teacher_id,
            $chat->student_id,
            $chat->user_one_id,
            $chat->user_two_id,
        ])
        ->filter()
        ->map(fn ($id) => (int) $id)
        ->unique()
        ->reject(fn ($id) => $id === (int) auth()->id());

    foreach ($messages as $message) {

        $senderName = trim(
            ($message->sender->first_name ?? '') . ' ' .
            ($message->sender->last_name ?? '')
        );

        foreach ($recipientIds as $recipientId) {

            // 1. Update the recipient's chat list.
            broadcast(new \App\Events\ChatListUpdated(
                (int) $recipientId,
                (int) $chat->id
            ));

            // 2. Notify the central Reverb listener.
            broadcast(new \App\Events\UserActivityUpdated(
                recipientId: (int) $recipientId,
                type: 'new_message',
                entityId: (int) $message->id,
                data: [
                    'chat_id' => (int) $chat->id,
                    'message_id' => (int) $message->id,
                    'sender_id' => (int) $message->sender_id,
                    'sender_name' => $senderName,
                    'message_type' => $message->type,
                ]
            ));
        }

        \Log::info('CHAT REALTIME: Message broadcasts sent', [
            'chat_id' => $chat->id,
            'message_id' => $message->id,
            'message_type' => $message->type,
            'recipient_ids' => $recipientIds->values()->all(),
        ]);
    }

    $groups = collect($messages)
        ->filter(function ($message) {
            return !empty($message->group_id);
        })
        ->groupBy('group_id');

    foreach (
        $groups as $group
    ) {

        $first =
            $group->first();

        $responseMessages[] = [

            'id' =>
                $first->id,

            'chat_id' =>
                $first->chat_id,

            'sender_id' =>
                $first->sender_id,

            'receiver_id' =>
                $first->receiver_id,

            'type' =>
                $first->type,

            'message' =>
                $first->message,

            'iv' =>
                $first->iv,

            'group_id' =>
                $first->group_id,

            'sender' =>
                $first->sender,

            'receiver' =>
                $first->receiver,

            'created_at' =>
                $first->created_at,

            'updated_at' =>
                $first->updated_at,

            'replied_to' =>
                $first->replied_to,

            'files' =>
                $group
                    ->map(
                        function ($msg) {

                            return [

                                'id' =>
                                    $msg->id,

                                'file_url' => $msg->file
                                    ? $this->chatFileUrl($msg->file)
                                    : null,

                                'file_name' =>
                                    $msg->file_name,

                                'type' =>
                                    $msg->type,

                                'description' =>
                                    $msg->description,

                                'duration' =>
                                    $msg->duration
                                    ?? null,
                            ];
                        }
                    )
                    ->values()
                    ->all(),
        ];
    }

    

    $individualMessages = collect($messages)
        ->filter(function ($message) {
            return empty($message->group_id);
        });

    foreach (
        $individualMessages as $msg
    ) {

        $fileData = [

            'id' =>
                $msg->id,

            'file_url' => $msg->file
                ? $this->chatFileUrl($msg->file)
                : null,

            'file_name' =>
                $msg->file_name,

            'type' =>
                $msg->type,

            'description' =>
                $msg->description,

            'duration' =>
                $msg->duration
                ?? null,
        ];

        $responseMessages[] = [

            'id' =>
                $msg->id,

            'chat_id' =>
                $msg->chat_id,

            'sender_id' =>
                $msg->sender_id,

            'receiver_id' =>
                $msg->receiver_id,

            'type' =>
                $msg->type,

            'message' =>
                $msg->message,

            'iv' =>
                $msg->iv,

            'group_id' =>
                null,

            'sender' =>
                $msg->sender,

            'receiver' =>
                $msg->receiver,

            'created_at' =>
                $msg->created_at,

            'updated_at' =>
                $msg->updated_at,

            'replied_to' =>
                $msg->replied_to,

           

            'file_url' =>
                $fileData['file_url'],

            'file_name' =>
                $fileData['file_name'],

            'description' =>
                $fileData['description'],

            'duration' =>
                $fileData['duration'],

            

            'files' => [
                $fileData,
            ],
        ];
    }

    

    $responseMessages =
        collect($responseMessages)
            ->sortBy(function ($message) {
                return $message['created_at'];
            })
            ->values();
 
    return response()->json([
        'messages' =>
            $responseMessages,
    ]);
}



public function sendVoice(Request $request)
{
    $request->validate([
        'chat_id' => 'required|exists:chats,id',
        'voice' => 'required|file|mimes:webm,mp3,wav,ogg',
        'replied_to' => 'nullable|exists:messages,id',
    ]);

    $user = $request->user();

    if (!$user) {
        return response()->json([
            'message' => 'Unauthenticated.',
        ], 401);
    }

    $chat = Chat::findOrFail($request->chat_id);

    /*
    |--------------------------------------------------------------------------
    | COLLECT CHAT PARTICIPANTS
    |--------------------------------------------------------------------------
    */

    $userIds = collect([
        $chat->teacher_id,
        $chat->student_id,
        $chat->user_one_id,
        $chat->user_two_id,
    ])
        ->merge(
            DB::table('chat_user')
                ->where('chat_id', $chat->id)
                ->pluck('user_id')
        )
        ->filter()
        ->map(fn ($id) => (int) $id)
        ->unique()
        ->values();

    /*
    |--------------------------------------------------------------------------
    | VERIFY CHAT MEMBERSHIP
    |--------------------------------------------------------------------------
    */

    if (!$userIds->contains((int) $user->id)) {
        return response()->json([
            'message' => 'You are not a participant in this chat.',
        ], 403);
    }

    /*
    |--------------------------------------------------------------------------
    | VERIFY REPLIED MESSAGE
    |--------------------------------------------------------------------------
    */

    if ($request->filled('replied_to')) {
        $repliedMessage = Message::where(
            'id',
            $request->replied_to
        )
            ->where('chat_id', $chat->id)
            ->exists();

        if (!$repliedMessage) {
            return response()->json([
                'message' => 'The replied-to message does not belong to this chat.',
            ], 422);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | CHAT ENCRYPTION KEY
    |--------------------------------------------------------------------------
    */

    if (
        !$chat->chat_key_user1 ||
        !$chat->chat_key_user2
    ) {
        $chatKey = base64_encode(
            random_bytes(32)
        );

        $chat->chat_key_user1 = encrypt($chatKey);
        $chat->chat_key_user2 = encrypt($chatKey);

        $chat->save();
    }

    try {
        $chatKey = decrypt(
            $chat->chat_key_user1
        );
    } catch (\Throwable $e) {
        \Log::error('Voice chat key decryption failed', [
            'chat_id' => $chat->id,
            'error' => $e->getMessage(),
        ]);

        return response()->json([
            'message' => 'Chat encryption corrupted. Please reinitialize.',
        ], 422);
    }

    /*
    |--------------------------------------------------------------------------
    | ENCRYPTION GUARD
    |--------------------------------------------------------------------------
    */

    if (empty($chatKey)) {
        return response()->json([
            'message' => 'Chat encryption key missing.',
        ], 422);
    }

    /*
    |--------------------------------------------------------------------------
    | BLOCK CHECK
    |--------------------------------------------------------------------------
    */

    if ($chat->isBlockedFor($user->id)) {
        return response()->json([
            'message' => 'You are blocked in this chat',
        ], 403);
    }

    /*
    |--------------------------------------------------------------------------
    | DETERMINE RECEIVER
    |--------------------------------------------------------------------------
    */

    $receiverId = null;

    if (
        $chat->teacher_id &&
        $chat->student_id
    ) {
        $receiverId = $chat->teacher_id == $user->id
            ? $chat->student_id
            : $chat->teacher_id;
    }

    if (
        $chat->user_one_id &&
        $chat->user_two_id
    ) {
        $receiverId = $chat->user_one_id == $user->id
            ? $chat->user_two_id
            : $chat->user_one_id;
    }

    if (!$receiverId && $chat->type !== 'group') {
        $receiverId = $userIds->first(
            fn ($id) => $id !== (int) $user->id
        );
    }

    if (!$receiverId && $chat->type !== 'group') {
        return response()->json([
            'message' => 'Unable to determine the recipient for this chat.',
        ], 422);
    }

    $messageText = $request->message;
    $iv = $request->iv;

    /*
    |--------------------------------------------------------------------------
    | DISAPPEARING MESSAGES
    |--------------------------------------------------------------------------
    */

    $mode = $chat->disappearing_mode;

    $expiresAt = match ($mode) {
        '24h' => now()->addHours(24),
        '7d' => now()->addDays(7),
        '90d' => now()->addDays(90),
        default => null,
    };

    /*
    |--------------------------------------------------------------------------
    | UPLOAD VOICE FILE TO R2
    |--------------------------------------------------------------------------
    */

    $path = null;

    try {
        $path = $request->file('voice')->store(
            'voices',
            'r2'
        );

        if (!$path) {
            throw new \RuntimeException(
                'Unable to upload voice message to R2.'
            );
        }

        /*
        |--------------------------------------------------------------------------
        | SAVE MESSAGE AND REGISTER PARTICIPANTS
        |--------------------------------------------------------------------------
        */

        $message = DB::transaction(function () use (
            $chat,
            $user,
            $receiverId,
            $path,
            $request,
            $messageText,
            $iv,
            $expiresAt,
            $userIds
        ) {

            $message = Message::create([
                'chat_id' => $chat->id,

                'sender_id' => $user->id,

                'type' => 'voice',

                'receiver_id' => $receiverId,

                'file' => $path,

                'replied_to' => $request->replied_to,

                'expires_at' => $expiresAt,

                'is_read' => false,

                'message' => $messageText,

                'iv' => $iv,
            ]);

            $message->load([
                'sender',
                'receiver',
            ]);

            /*
            |--------------------------------------------------------------------------
            | REGISTER MESSAGE FOR ALL CHAT PARTICIPANTS
            |--------------------------------------------------------------------------
            */

            foreach ($userIds as $userId) {
                $message->users()->syncWithoutDetaching([
                    $userId => [
                        'deleted' => false,
                    ],
                ]);
            }

            /*
            |--------------------------------------------------------------------------
            | RESTORE CHAT FOR OTHER USERS
            |--------------------------------------------------------------------------
            */

            DB::table('chat_user')
                ->where('chat_id', $chat->id)
                ->where('user_id', '!=', $user->id)
                ->update([
                    'hidden_at' => null,
                ]);

            /*
            |--------------------------------------------------------------------------
            | UPDATE CHAT ACTIVITY
            |--------------------------------------------------------------------------
            */

            Chat::where('id', $chat->id)->update([
                'last_activity_at' => now(),
            ]);

            return $message;
        });

    } catch (\Throwable $e) {

        /*
        |--------------------------------------------------------------------------
        | DELETE R2 FILE IF MESSAGE SAVING FAILS
        |--------------------------------------------------------------------------
        */

        if ($path) {
            try {
                Storage::disk('r2')->delete($path);
            } catch (\Throwable $deleteError) {
                \Log::error('Voice R2 cleanup failed', [
                    'path' => $path,
                    'error' => $deleteError->getMessage(),
                ]);
            }
        }

        \Log::error('Voice message sending failed', [
            'chat_id' => $chat->id,
            'sender_id' => $user->id,
            'error' => $e->getMessage(),
        ]);

        return response()->json([
            'message' => 'Unable to send voice message. Please try again.',
        ], 500);
    }

    /*
    |--------------------------------------------------------------------------
    | REFRESH MESSAGE RELATIONSHIPS
    |--------------------------------------------------------------------------
    */

    $message->load([
        'sender',
        'receiver',
    ]);

    /*
    |--------------------------------------------------------------------------
    | ATTACH R2 FILE URL
    |--------------------------------------------------------------------------
    */

    $message->file_url = $this->chatFileUrl(
        $message->file
    );

    /*
    |--------------------------------------------------------------------------
    | OTHER CHAT PARTICIPANTS
    |--------------------------------------------------------------------------
    */

    $recipientIds = $userIds->reject(
        fn ($id) => $id === (int) $user->id
    );

    /*
    |--------------------------------------------------------------------------
    | BROADCAST THE ACTUAL VOICE MESSAGE
    |--------------------------------------------------------------------------
    */

    broadcast(new NewMessage($message))->toOthers();

    /*
    |--------------------------------------------------------------------------
    | CHAT LIST + USER ACTIVITY BROADCASTS
    |--------------------------------------------------------------------------
    */

    foreach ($recipientIds as $recipientId) {

        broadcast(new ChatListUpdated(
            (int) $recipientId,
            (int) $chat->id
        ));

        broadcast(new UserActivityUpdated(
            recipientId: (int) $recipientId,
            type: 'new_message',
            entityId: (int) $message->id,
            data: [
                'chat_id' => (int) $chat->id,

                'message_id' => (int) $message->id,

                'sender_id' => (int) $user->id,

                'sender_name' => trim(
                    $user->first_name . ' ' . $user->last_name
                ),

                'message_type' => 'voice',
            ]
        ));
    }

    /*
    |--------------------------------------------------------------------------
    | EMAIL NOTIFICATION
    |--------------------------------------------------------------------------
    */

    if (
        $message->receiver &&
        $message->receiver->email
    ) {
        Mail::to($message->receiver->email)
            ->send(
                new NewMessageNotification($message)
            );
    }

    /*
    |--------------------------------------------------------------------------
    | RESPONSE
    |--------------------------------------------------------------------------
    */

    return response()->json([
        'message' => $message,
    ]);
}


public function setDisappearing(Request $request, $chatId)
{
    $chat = Chat::findOrFail($chatId);

    $chat->disappearing_enabled = $request->enabled;
    $chat->disappearing_seconds = $request->time;

    $chat->save();

    return response()->json([
        'success' => true,
        'message' => 'Disappearing settings updated'
    ]);
    
}


// markSeen function


public function markSeen($chatId)
{
    Message::where('chat_id', $chatId)
        ->where('receiver_id', auth()->id())
        ->whereNull('seen_at')
        ->update([
            'seen_at' => now(),
            'is_read' => true
        ]);

    return response()->noContent();
}



// Typing Function

public function typing(Request $request)
{
    broadcast(new TypingEvent(
        $request->chat_id,
        auth()->id()
    ))->toOthers();

    return response()->noContent();
}




// delete function

public function destroy(Message $message)
{
    $userId = auth()->id();

    if (!$userId) {
        return response()->json([
            'message' => 'Unauthenticated.',
        ], 401);
    }

    /*
    |--------------------------------------------------------------------------
    | VERIFY CHAT MEMBERSHIP
    |--------------------------------------------------------------------------
    */

    $isMember = DB::table('chat_user')
        ->where('chat_id', $message->chat_id)
        ->where('user_id', $userId)
        ->exists();

    $isSender = (int) $message->sender_id === (int) $userId;

    if (!$isMember && !$isSender) {
        return response()->json([
            'message' => 'You are not a participant in this chat.',
        ], 403);
    }

    /*
    |--------------------------------------------------------------------------
    | SENDER → DELETE FOR EVERYONE
    |--------------------------------------------------------------------------
    */

    if ($isSender) {

        // Preserve the original file path before clearing the database field.
        $filePath = $message->file;

        $message->update([
            'deleted' => true,
            'message' => null,
            'file' => null,
        ]);

        /*
        |--------------------------------------------------------------------------
        | DELETE PHYSICAL FILE IF NO OTHER MESSAGE USES IT
        |--------------------------------------------------------------------------
        |
        | A forwarded message may reference the same file.
        | Do not delete an object still referenced by another message.
        |
        */

        if ($filePath) {

            $fileStillUsed = Message::where('file', $filePath)
                ->where('id', '!=', $message->id)
                ->exists();

            if (!$fileStillUsed) {

                try {

                    // Delete from R2 first.
                    if (Storage::disk('r2')->exists($filePath)) {
                        Storage::disk('r2')->delete($filePath);
                    }

                    // Support older files stored locally.
                    if (Storage::disk('public')->exists($filePath)) {
                        Storage::disk('public')->delete($filePath);
                    }

                } catch (\Throwable $e) {

                    \Log::error('Chat attachment deletion failed', [
                        'message_id' => $message->id,
                        'file' => $filePath,
                        'error' => $e->getMessage(),
                    ]);
                }
            }
        }

        return response()->json([
            'message' => 'Message deleted for everyone',
            'deleted_for_everyone' => true,
            'message_id' => $message->id,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | OTHER USER → DELETE ONLY FOR ME
    |--------------------------------------------------------------------------
    */

    $hasMessageAccess = $message->users()
        ->where('users.id', $userId)
        ->exists();

    if (!$hasMessageAccess) {
        return response()->json([
            'message' => 'You do not have access to this message.',
        ], 403);
    }

    $message->users()
        ->updateExistingPivot($userId, [
            'deleted' => true,
        ]);

    return response()->json([
        'message' => 'Message deleted for you',
        'deleted_for_everyone' => false,
        'message_id' => $message->id,
    ]);
}

// Clear all message function


public function clearChat(Chat $chat)
{
    $userId = auth()->id();

    if (!$userId) {
        return response()->json([
            'message' => 'Unauthenticated.',
        ], 401);
    }

    // Verify that the user belongs to this chat.
    $isMember = DB::table('chat_user')
        ->where('chat_id', $chat->id)
        ->where('user_id', $userId)
        ->exists();

    // Also allow direct participants in older private chats.
    if (!$isMember) {
        $isDirectParticipant = (
            (int) $chat->user_one_id === (int) $userId ||
            (int) $chat->user_two_id === (int) $userId ||
            (int) $chat->teacher_id === (int) $userId ||
            (int) $chat->student_id === (int) $userId
        );

        if (!$isDirectParticipant) {
            return response()->json([
                'message' => 'You are not a participant in this chat.',
            ], 403);
        }
    }

    // Get all messages in this chat.
    $messages = Message::where('chat_id', $chat->id)
        ->get(['id', 'file']);

    $messageIds = $messages->pluck('id');

    // Collect unique attachment paths before updating anything.
    $filePaths = $messages
        ->pluck('file')
        ->filter()
        ->unique()
        ->values();

    // Mark messages as deleted for this user only.
    DB::table('message_user')
        ->whereIn('message_id', $messageIds)
        ->where('user_id', $userId)
        ->update([
            'deleted' => true,
            'updated_at' => now(),
        ]);

    $deletedFiles = 0;

    /*
    |--------------------------------------------------------------------------
    | DELETE FILES FROM R2 WHEN NO PARTICIPANT CAN ACCESS THEM
    |--------------------------------------------------------------------------
    */

    foreach ($filePaths as $filePath) {

        // Check whether any message using this file is still
        // visible to at least one participant.
        $fileStillAccessible = DB::table('messages')
            ->join(
                'message_user',
                'messages.id',
                '=',
                'message_user.message_id'
            )
            ->where('messages.file', $filePath)
            ->where(function ($query) {
                $query->where('message_user.deleted', false)
                    ->orWhereNull('message_user.deleted');
            })
            ->exists();

        // Keep the file if another participant can still access it.
        if ($fileStillAccessible) {
            continue;
        }

        try {

            // Delete from Cloudflare R2.
            if (Storage::disk('r2')->exists($filePath)) {
                Storage::disk('r2')->delete($filePath);
                $deletedFiles++;
            }

            // Support older files stored on the public disk.
            if (Storage::disk('public')->exists($filePath)) {
                Storage::disk('public')->delete($filePath);
                $deletedFiles++;
            }

            // No participant can access this file anymore.
            // Clear its path from all messages referencing it.
            Message::where('file', $filePath)
                ->update([
                    'file' => null,
                ]);

        } catch (\Throwable $e) {

            \Log::error('Clear chat attachment deletion failed', [
                'chat_id' => $chat->id,
                'user_id' => $userId,
                'file' => $filePath,
                'error' => $e->getMessage(),
            ]);
        }
    }

    return response()->json([
        'message' => 'Chat cleared successfully.',
        'deleted_for_everyone' => false,
        'deleted_files' => $deletedFiles,
    ]);
}


// Edit function
public function edit(Request $request, Message $message)
{
    abort_if($message->sender_id !== auth()->id(), 403);

    abort_if(
        !in_array($message->type, [
            'text',
            'image',
            'video'
        ]),
        403
    );

    abort_if($message->seen_at, 403);

    $request->validate([
        'message' => 'required|string',
        'iv' => 'required|string',
    ]);

    $message->update([
        'message' => $request->message,
        'iv' => $request->iv,
        'edited' => true,
    ]);

    return response()->json([
        'message' => $message->fresh()
    ]);
}


// asset

public function forwardMultiple(Request $request)
{
    $request->validate([
        'message_ids' => 'required|array|min:1',
        'message_ids.*' => 'required|integer|distinct|exists:messages,id',

        'targets' => 'required|array|min:1',
        'targets.*.id' => 'required|integer',
        'targets.*.type' => 'required|in:user,group',
    ]);

    $authId = auth()->id();

    if (!$authId) {
        return response()->json([
            'message' => 'Unauthenticated.',
        ], 401);
    }

    /*
    |--------------------------------------------------------------------------
    | GET SELECTED MESSAGES
    |--------------------------------------------------------------------------
    */

    $selectedMessages = Message::with('files')
        ->whereIn('id', $request->message_ids)
        ->orderBy('id')
        ->get();

    if ($selectedMessages->isEmpty()) {
        return response()->json([
            'message' => 'No messages found.',
        ], 404);
    }

    /*
    |--------------------------------------------------------------------------
    | VERIFY SOURCE MESSAGE ACCESS
    |--------------------------------------------------------------------------
    */

    foreach ($selectedMessages as $msg) {

        if ($msg->deleted) {
            return response()->json([
                'message' => 'One or more selected messages have been deleted.',
                'message_id' => $msg->id,
            ], 403);
        }

        $sourceChat = Chat::find($msg->chat_id);

        if (!$sourceChat) {
            return response()->json([
                'message' => 'A source chat could not be found.',
            ], 404);
        }

        $isSourceMember = DB::table('chat_user')
            ->where('chat_id', $sourceChat->id)
            ->where('user_id', $authId)
            ->exists();

        // Support older private chats without chat_user records.
        if (!$isSourceMember) {
            $isSourceMember = (
                (int) $sourceChat->user_one_id === (int) $authId ||
                (int) $sourceChat->user_two_id === (int) $authId ||
                (int) $sourceChat->teacher_id === (int) $authId ||
                (int) $sourceChat->student_id === (int) $authId
            );
        }

        if (!$isSourceMember) {
            return response()->json([
                'message' => 'You cannot forward messages from a chat you do not belong to.',
                'message_id' => $msg->id,
            ], 403);
        }

        // Check whether this message was deleted for this user.
        $userMessage = DB::table('message_user')
            ->where('message_id', $msg->id)
            ->where('user_id', $authId)
            ->first();

        if ($userMessage && $userMessage->deleted) {
            return response()->json([
                'message' => 'You cannot forward a message deleted for you.',
                'message_id' => $msg->id,
            ], 403);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | EXPAND SELECTED GROUPED MESSAGES
    |--------------------------------------------------------------------------
    */

    $groupedMessages = collect();

    foreach ($selectedMessages as $msg) {

        if (!$msg->group_id) {
            continue;
        }

        $siblings = Message::with('files')
            ->where('chat_id', $msg->chat_id)
            ->where('group_id', $msg->group_id)
            ->orderBy('id')
            ->get();

        foreach ($siblings as $sibling) {

            if ($sibling->deleted) {
                continue;
            }

            // Do not include an attachment individually deleted for this user.
            $pivot = DB::table('message_user')
                ->where('message_id', $sibling->id)
                ->where('user_id', $authId)
                ->first();

            if ($pivot && $pivot->deleted) {
                continue;
            }

            $groupedMessages->push($sibling);
        }
    }

    $messages = $selectedMessages
        ->concat($groupedMessages)
        ->unique('id')
        ->sortBy('id')
        ->values();

    logger('FORWARD MESSAGES', [
        'requested_ids' => $request->message_ids,
        'message_ids_to_forward' => $messages->pluck('id')->toArray(),
    ]);

    /*
    |--------------------------------------------------------------------------
    | FORWARDING RESULTS
    |--------------------------------------------------------------------------
    */

    $lastChat = null;
    $createdMessages = [];

    /*
    |--------------------------------------------------------------------------
    | PROCESS EACH DESTINATION
    |--------------------------------------------------------------------------
    */

    foreach ($request->targets as $target) {

        /*
        |--------------------------------------------------------------------------
        | PRIVATE USER DESTINATION
        |--------------------------------------------------------------------------
        */

        if ($target['type'] === 'user') {

            $otherUserId = (int) $target['id'];

            if ($otherUserId === (int) $authId) {
                continue;
            }

            // Verify destination user exists.
            $otherUser = \App\Models\User::find($otherUserId);

            if (!$otherUser) {
                logger('FORWARD USER NOT FOUND', [
                    'user_id' => $otherUserId,
                ]);

                continue;
            }

            $pair = $this->getChatPair(
                $authId,
                $otherUserId
            );

            $chat = Chat::where(
                'user_one_id',
                $pair['user_one_id']
            )
                ->where(
                    'user_two_id',
                    $pair['user_two_id']
                )
                ->first();

            if (!$chat) {

                $chat = Chat::create([
                    'user_one_id' => $pair['user_one_id'],
                    'user_two_id' => $pair['user_two_id'],
                    'type' => 'private',
                ]);
            }

            /*
            |--------------------------------------------------------------------------
            | CREATE NEW GROUP IDS FOR THIS DESTINATION
            |--------------------------------------------------------------------------
            */

            $newGroupIds = [];

            foreach ($messages as $msg) {

                if (
                    $msg->group_id &&
                    !isset($newGroupIds[$msg->group_id])
                ) {
                    $newGroupIds[$msg->group_id] =
                        'grp_' . \Illuminate\Support\Str::uuid()->toString();
                }
            }

            /*
            |--------------------------------------------------------------------------
            | CREATE FORWARDED MESSAGES
            |--------------------------------------------------------------------------
            */

            foreach ($messages as $msg) {

                $newGroupId = null;

                if ($msg->group_id) {
                    $newGroupId =
                        $newGroupIds[$msg->group_id] ?? null;
                }

                $newMessage = $chat->messages()->create([

                    'sender_id' => $authId,

                    'receiver_id' => $otherUserId,

                    'type' => $msg->type,

                    'message' => $msg->message,

                    'iv' => $msg->iv,

                    'file' => $msg->file,

                    'file_name' => $msg->file_name,

                    'group_id' => $newGroupId,

                    'description' => $msg->description,

                    'is_forwarded' => true,

                    'forwarded_from' => $msg->sender_id,

                    'forward_source_message_id' => $msg->id,
                ]);

                /*
                |--------------------------------------------------------------------------
                | CREATE FILE RELATION USING R2 URL
                |--------------------------------------------------------------------------
                */

                if ($msg->file) {

                    $newMessage->files()->create([

                        'file_url' =>
                            $this->chatFileUrl($msg->file),

                        'file_name' =>
                            $msg->file_name,

                        'type' =>
                            $msg->type,
                    ]);
                }

                /*
                |--------------------------------------------------------------------------
                | SYNC MESSAGE USERS
                |--------------------------------------------------------------------------
                */

                foreach ([$authId, $otherUserId] as $recipientId) {

                    DB::table('message_user')->updateOrInsert(
                        [
                            'message_id' => $newMessage->id,
                            'user_id' => $recipientId,
                        ],
                        [
                            'deleted' => false,
                            'updated_at' => now(),
                            'created_at' => now(),
                        ]
                    );
                }

                $createdMessages[] =
                    $newMessage->fresh('files');
            }

            $lastChat = $chat;
        }

        /*
        |--------------------------------------------------------------------------
        | GROUP DESTINATION
        |--------------------------------------------------------------------------
        */

        if ($target['type'] === 'group') {

            $chat = Chat::where('id', $target['id'])
                ->where('type', 'group')
                ->first();

            if (!$chat) {

                logger('GROUP CHAT NOT FOUND', [
                    'id' => $target['id'],
                ]);

                continue;
            }

            // Verify authenticated user belongs to this group.
            $isGroupMember = DB::table('chat_user')
                ->where('chat_id', $chat->id)
                ->where('user_id', $authId)
                ->exists();

            if (!$isGroupMember) {

                logger('FORWARD GROUP ACCESS DENIED', [
                    'chat_id' => $chat->id,
                    'user_id' => $authId,
                ]);

                continue;
            }

            /*
            |--------------------------------------------------------------------------
            | CREATE NEW GROUP IDS FOR THIS DESTINATION
            |--------------------------------------------------------------------------
            */

            $newGroupIds = [];

            foreach ($messages as $msg) {

                if (
                    $msg->group_id &&
                    !isset($newGroupIds[$msg->group_id])
                ) {
                    $newGroupIds[$msg->group_id] =
                        'grp_' . \Illuminate\Support\Str::uuid()->toString();
                }
            }

            /*
            |--------------------------------------------------------------------------
            | GET ACTIVE GROUP MEMBERS
            |--------------------------------------------------------------------------
            */

            $groupUserIds = DB::table('chat_user')
                ->where('chat_id', $chat->id)
                ->pluck('user_id')
                ->unique()
                ->values()
                ->toArray();

            /*
            |--------------------------------------------------------------------------
            | CREATE FORWARDED MESSAGES
            |--------------------------------------------------------------------------
            */

            foreach ($messages as $msg) {

                $newGroupId = null;

                if ($msg->group_id) {
                    $newGroupId =
                        $newGroupIds[$msg->group_id] ?? null;
                }

                $newMessage = $chat->messages()->create([

                    'sender_id' => $authId,

                    'receiver_id' => $authId,

                    'type' => $msg->type,

                    'message' => $msg->message,

                    'iv' => $msg->iv,

                    'file' => $msg->file,

                    'file_name' => $msg->file_name,

                    'group_id' => $newGroupId,

                    'description' => $msg->description,

                    'is_forwarded' => true,

                    'forwarded_from' => $msg->sender_id,

                    'forward_source_message_id' => $msg->id,
                ]);

                /*
                |--------------------------------------------------------------------------
                | CREATE FILE RELATION USING R2 URL
                |--------------------------------------------------------------------------
                */

                if ($msg->file) {

                    $newMessage->files()->create([

                        'file_url' =>
                            $this->chatFileUrl($msg->file),

                        'file_name' =>
                            $msg->file_name,

                        'type' =>
                            $msg->type,
                    ]);
                }

                /*
                |--------------------------------------------------------------------------
                | SYNC MESSAGE USERS
                |--------------------------------------------------------------------------
                */

                foreach ($groupUserIds as $recipientId) {

                    DB::table('message_user')->updateOrInsert(
                        [
                            'message_id' => $newMessage->id,
                            'user_id' => $recipientId,
                        ],
                        [
                            'deleted' => false,
                            'updated_at' => now(),
                            'created_at' => now(),
                        ]
                    );
                }

                $createdMessages[] =
                    $newMessage->fresh('files');
            }

            $lastChat = $chat;
        }
    }

    /*
    |--------------------------------------------------------------------------
    | RESPONSE
    |--------------------------------------------------------------------------
    */

    return response()->json([
        'message' => 'Messages forwarded successfully',

        'chat_id' => $lastChat?->id,

        'chat_type' => $lastChat?->type,

        'messages' => $createdMessages,
    ]);
}



private function getChatPair($userA, $userB)
{
    return [
        'user_one_id' => min($userA, $userB),
        'user_two_id' => max($userA, $userB),
    ];
}


public function toggle(Request $request)
{
    $request->validate([
        'message_id' => 'required|exists:messages,id',
        'emoji' => 'required|string',
    ]);

    $reaction = MessageReaction::where([
        'message_id' => $request->message_id,
        'user_id' => auth()->id(),
        'emoji' => $request->emoji,
    ])->first();

    if ($reaction) {
        $reaction->delete(); // remove reaction
    } else {
        MessageReaction::create([
            'message_id' => $request->message_id,
            'user_id' => auth()->id(),
            'emoji' => $request->emoji,
        ]);
    }

    return Message::with(['reactions.user'])->find($request->message_id);
}

// react

public function markAsReadMessage(Request $request)
{
    Message::where('receiver_id', auth()->id())
        ->where('is_read', false)
        ->update([
            'is_read' => true
        ]);

    return response()->json([
        'status' => true
    ]);
}



public function download(Request $request, $type, $messageId)
{
    $user = $request->user();

    // Require authentication.
    if (!$user) {
        return response()->json([
            'error' => 'Unauthenticated',
        ], 401);
    }

    $allowed = ['video', 'image', 'audio', 'document'];

    if (!in_array($type, $allowed)) {
        return response()->json([
            'error' => 'Invalid type',
        ], 400);
    }

    // Get message.
    $message = Message::findOrFail($messageId);

    // Ensure message contains media of the requested type.
    if ($message->type !== $type) {
        return response()->json([
            'error' => 'Type mismatch',
        ], 400);
    }

    // Do not download globally deleted messages.
    if ($message->deleted || !$message->file) {
        return response()->json([
            'error' => 'File not found',
        ], 404);
    }

    /*
    |--------------------------------------------------------------------------
    | VERIFY CHAT MEMBERSHIP
    |--------------------------------------------------------------------------
    */

    $chat = Chat::find($message->chat_id);

    if (!$chat) {
        return response()->json([
            'error' => 'Chat not found',
        ], 404);
    }

    $userId = $user->id;

    $isMember = DB::table('chat_user')
        ->where('chat_id', $chat->id)
        ->where('user_id', $userId)
        ->exists();

    // Support older private chats that use direct participant columns.
    if (!$isMember) {
        $isMember = (
            (int) $chat->user_one_id === (int) $userId ||
            (int) $chat->user_two_id === (int) $userId ||
            (int) $chat->teacher_id === (int) $userId ||
            (int) $chat->student_id === (int) $userId
        );
    }

    if (!$isMember) {
        return response()->json([
            'error' => 'You are not a participant in this chat',
        ], 403);
    }

    /*
    |--------------------------------------------------------------------------
    | VERIFY MESSAGE VISIBILITY FOR THIS USER
    |--------------------------------------------------------------------------
    */

    $messageUser = DB::table('message_user')
        ->where('message_id', $message->id)
        ->where('user_id', $userId)
        ->first();

    // If a pivot record exists, respect its deleted status.
    if ($messageUser && $messageUser->deleted) {
        return response()->json([
            'error' => 'You no longer have access to this message',
        ], 403);
    }

    /*
    |--------------------------------------------------------------------------
    | FIND FILE ON R2 OR LOCAL STORAGE
    |--------------------------------------------------------------------------
    */

    $filePath = $message->file;
    $disk = null;

    try {

        // Check Cloudflare R2 first.
        if (Storage::disk('r2')->exists($filePath)) {

            $disk = 'r2';

        }
        // Support files uploaded before R2 migration.
        elseif (Storage::disk('public')->exists($filePath)) {

            $disk = 'public';

        }

    } catch (\Throwable $e) {

        \Log::error('Chat download storage check failed', [
            'message_id' => $message->id,
            'file' => $filePath,
            'error' => $e->getMessage(),
        ]);

        return response()->json([
            'error' => 'Unable to access file storage',
        ], 500);
    }

    if (!$disk) {
        return response()->json([
            'error' => 'File not found',
        ], 404);
    }

    /*
    |--------------------------------------------------------------------------
    | TRACK DOWNLOAD
    |--------------------------------------------------------------------------
    */

    MessageDownload::updateOrCreate(
        [
            'user_id' => $user->id,
            'message_id' => $message->id,
        ],
        [
            'downloaded_at' => now(),
        ]
    );

    /*
    |--------------------------------------------------------------------------
    | FILE NAME
    |--------------------------------------------------------------------------
    */

    $fileName = match ($type) {
        'video' => 'IPK-video.mp4',
        'image' => 'IPK-image.jpg',
        'audio' => 'IPK-audio.mp3',
        'document' => 'IPK-document.pdf',
        default => 'download',
    };

    /*
    |--------------------------------------------------------------------------
    | MIME TYPE
    |--------------------------------------------------------------------------
    */

    $mime = match ($type) {
        'video' => 'video/mp4',
        'image' => 'image/jpeg',
        'audio' => 'audio/mpeg',
        'document' => 'application/pdf',
        default => 'application/octet-stream',
    };

    /*
    |--------------------------------------------------------------------------
    | DOWNLOAD FROM R2 OR PUBLIC STORAGE
    |--------------------------------------------------------------------------
    */

    try {

        return Storage::disk($disk)->download(
            $filePath,
            $fileName,
            [
                'Content-Type' => $mime,
                'X-Content-Type-Options' => 'nosniff',
            ]
        );

    } catch (\Throwable $e) {

        \Log::error('Chat file download failed', [
            'message_id' => $message->id,
            'user_id' => $user->id,
            'disk' => $disk,
            'file' => $filePath,
            'error' => $e->getMessage(),
        ]);

        return response()->json([
            'error' => 'Unable to download file',
        ], 500);
    }
}


public function markAsRead($id)
{
    $userId = auth()->id();

    $message = Message::where('id', $id)
        ->where('sender_id', '!=', $userId)
        ->firstOrFail();

    if (!$message->read_at) {
        $message->update([
            'read_at' => now()
        ]);
    }

    return response()->json(['success' => true]);
}



public function pin(Request $request)
{
    $request->validate([
        'message_id' => 'required|exists:messages,id',
        'days' => 'required|integer|in:7,14,30',
    ]);

    $message = Message::findOrFail($request->message_id);

    $message->is_pinned = true;
    $message->pin_expires_at = now()->addDays((int) $request->days);
    $message->save();

    return response()->json([
        'message' => "Message pinned for {$request->days} days",
        'data' => $message,
    ]);
}


public function unpin(Request $request)
{
    $message = Message::findOrFail($request->message_id);

    $message->is_pinned = false;
    $message->pin_expires_at = null;
    $message->save();

    return response()->json([
        'message' => 'Message unpinned successfully',
        'data' => $message,
    ]);
}


public function markAsReadChat($chatId)
{
    $userId = auth()->id();

    // ✅ get last message in chat
    $lastMessage = Message::where('chat_id', $chatId)
        ->latest('id')
        ->first();

    if (!$lastMessage) {
        return response()->json(['success' => true]);
    }

    // ✅ update pivot table
    DB::table('chat_user')->updateOrInsert(
        [
            'chat_id' => $chatId,
            'user_id' => $userId,
        ],
        [
            'last_read_message_id' => $lastMessage->id,
            'updated_at' => now(),
        ]
    );

    Message::where('chat_id', $chatId)
        ->whereNull('read_at')
        ->where('sender_id', '!=', $userId)
        ->update([
            'read_at' => now()
        ]);

    return response()->json([
        'success' => true,
        'last_read_message_id' => $lastMessage->id
    ]);
}


public function updateDisappearing(
    Request $request,
    Chat $chat
) {

    $request->validate([
        'mode' => 'required|in:24h,7d,90d,off',
    ]);

    $chat->update([
        'disappearing_mode' => $request->mode,
    ]);

    // optional system message
    $chat->messages()->create([
        'sender_id' => auth()->id(),
        'type' => 'system',
        'message' => auth()->user()->first_name .
            ' changed disappearing messages to ' .
            $request->mode,
    ]);

    return response()->json([
        'success' => true,
        'mode' => $chat->disappearing_mode,
    ]);
}




public function twoStepStatus()
{
    $user = auth()->user();

    return response()->json([
        'enabled' => $user->two_step_enabled,
    ]);
}

public function setupTwoStep(Request $request)
{
    $request->validate([
        'pin' => 'required|digits:6',
    ]);

    $user = auth()->user();

    $user->update([
        'two_step_pin' => Hash::make($request->pin),
        'two_step_enabled' => true,
    ]);

    return response()->json([
        'message' => 'Two-step verification enabled',
    ]);
}

public function changeTwoStep(Request $request)
{
    $request->validate([
        'pin' => 'required|digits:6',
    ]);

    $user = auth()->user();

    $user->update([
        'two_step_pin' => Hash::make($request->pin),
    ]);

    return response()->json([
        'message' => 'PIN updated successfully',
    ]);
}

public function removeTwoStep()
{
    $user = auth()->user();

    $user->update([
        'two_step_pin' => null,
        'two_step_enabled' => false,
    ]);

    return response()->json([
        'message' => 'Two-step verification disabled',
    ]);
}


    public function verifyEncryption(Chat $chat)
        {
            $chat->update([
                'is_verified' => true
            ]);

            return response()->json([
                'message' => 'Encryption verified'
            ]);
        }


    public function getEncryption(Chat $chat)
    {
        return response()->json([
            'security_code' => Str::random(60),
            'chat_id' => $chat->id
        ]);
    }

    public function autoVerify(Chat $chat)
    {
        return response()->json([
            'verified' => true,
            'chat_id' => $chat->id
        ]);
    }

    public function getPrivateChat(User $user)
{
    $authId = auth()->id();

    $chat = Chat::with([
        'teacher',
        'student',
        'userOne',
        'userTwo',
        'messages.sender',
    ])
    ->where(function ($query) use ($authId, $user) {

        // Normal private chat
        $query->where(function ($q) use ($authId, $user) {
            $q->where('type', 'private')
              ->where('user_one_id', $authId)
              ->where('user_two_id', $user->id);
        })
        ->orWhere(function ($q) use ($authId, $user) {
            $q->where('type', 'private')
              ->where('user_one_id', $user->id)
              ->where('user_two_id', $authId);
        })

        // Teacher -> Student chat
        ->orWhere(function ($q) use ($authId, $user) {
            $q->where('teacher_id', $authId)
              ->where('student_id', $user->id);
        })
        ->orWhere(function ($q) use ($authId, $user) {
            $q->where('teacher_id', $user->id)
              ->where('student_id', $authId);
        });

    })
    ->first();

    if (!$chat) {
        return response()->json([
            'message' => 'Chat not found'
        ], 404);
    }

    // Determine the other participant
    if ($chat->teacher_id || $chat->student_id) {
        $chat->other = $chat->teacher_id == $authId
            ? $chat->student
            : $chat->teacher;
    } else {
        $chat->other = $chat->user_one_id == $authId
            ? $chat->userTwo
            : $chat->userOne;
    }

    return response()->json([
        'chat' => $chat,
        'messages' => $chat->messages,
    ]);
}


public function getOrCreateChat(Request $request, User $user)
{
    $authUser = $request->user();

    if (!$authUser) {
        return response()->json([
            'message' => 'Unauthenticated.',
        ], 401);
    }

    if ((int) $authUser->id === (int) $user->id) {
        return response()->json([
            'message' => 'You cannot chat with yourself.',
        ], 422);
    }

    try {
        $chat = DB::transaction(function () use ($authUser, $user) {

            // Find either an existing normal private chat
            // or an existing teacher-student chat.
            $chat = Chat::where(function ($query) use ($authUser, $user) {

                // Normal private chat: user_one and user_two
                $query->where(function ($q) use ($authUser, $user) {
                    $q->where('type', 'private')
                        ->where('user_one_id', $authUser->id)
                        ->where('user_two_id', $user->id);
                })

                ->orWhere(function ($q) use ($authUser, $user) {
                    $q->where('type', 'private')
                        ->where('user_one_id', $user->id)
                        ->where('user_two_id', $authUser->id);
                })

                // Teacher -> Student
                ->orWhere(function ($q) use ($authUser, $user) {
                    $q->where('teacher_id', $authUser->id)
                        ->where('student_id', $user->id);
                })

                // Student -> Teacher
                ->orWhere(function ($q) use ($authUser, $user) {
                    $q->where('teacher_id', $user->id)
                        ->where('student_id', $authUser->id);
                });

            })
            ->lockForUpdate()
            ->first();

            // Create a new private chat only if none exists.
            if (!$chat) {
                $chat = Chat::create([
                    'type' => 'private',
                    'user_one_id' => $authUser->id,
                    'user_two_id' => $user->id,
                    'created_by' => $authUser->id,
                ]);
            }

            // Ensure both users are associated with the chat.
            DB::table('chat_user')->insertOrIgnore([
                [
                    'chat_id' => $chat->id,
                    'user_id' => $authUser->id,
                ],
                [
                    'chat_id' => $chat->id,
                    'user_id' => $user->id,
                ],
            ]);

            return $chat;
        });

        // Load the same relationships as getPrivateChat().
        $chat->load([
            'teacher',
            'student',
            'userOne',
            'userTwo',
            'messages.sender',
        ]);

        // Determine the other participant.
        if ($chat->teacher_id || $chat->student_id) {
            $chat->other = (int) $chat->teacher_id === (int) $authUser->id
                ? $chat->student
                : $chat->teacher;
        } else {
            $chat->other = (int) $chat->user_one_id === (int) $authUser->id
                ? $chat->userTwo
                : $chat->userOne;
        }

        return response()->json([
            'message' => 'Chat opened successfully.',
            'chat' => $chat,
            'messages' => $chat->messages,
        ]);

    } catch (\Throwable $e) {

        \Log::error('Get or create private chat failed', [
            'auth_user_id' => $authUser->id,
            'target_user_id' => $user->id,
            'error' => $e->getMessage(),
        ]);

        return response()->json([
            'message' => 'Unable to open chat.',
        ], 500);
    }
}


}