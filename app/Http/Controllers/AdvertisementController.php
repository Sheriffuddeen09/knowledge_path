<?php
namespace App\Http\Controllers;
use App\Mail\AdvertisementApprovedMail;
use App\Mail\AdvertisementDeclinedMail;
use App\Mail\AdvertisementPendingMail;
use App\Models\Advertisement;
use App\Models\User;
use App\Models\Post;
use App\Models\UserBadge;
use App\Models\Notification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB; 
use App\Events\UserActivityUpdated;
class AdvertisementController extends Controller
{

// decline
private function totalBadges()
{
return UserBadge::where(
"user_id", auth()->id()
)->sum("badges");
}


private function visibilityOption($audience)
{
    return match ($audience) {

        '25' => [
            'badges' => 50,
            'months' => 1,
            'label' => '1/4 of users',
        ],

        '50' => [
            'badges' => 100,
            'months' => 2,
            'label' => '1/2 of users',
        ],

        '75' => [
            'badges' => 200,
            'months' => 3,
            'label' => '3/4 of users',
        ],

        '100' => [
            'badges' => 300,
            'months' => 4,
            'label' => 'All users',
        ],

        default => null,
    };
}


public function store(Request $request)
{
    $request->validate([
        'title' => 'required|string|max:255',

        'description' => 'required|string',

        'link' => 'nullable|url',

        'type' => 'required|in:advertisement,sponsorship',

        'media' => 'required|file|mimes:jpg,jpeg,png,mp4,mov,avi|max:51200',
    ]);

    $media = null;
    $mediaType = null;

    /*
    |--------------------------------------------------------------------------
    | Upload advertisement media to Cloudflare R2
    |--------------------------------------------------------------------------
    */

    if ($request->hasFile('media')) {

        $file = $request->file('media');

        $media = $file->store(
            'advertisements',
            'r2'
        );

        $extension = strtolower(
            $file->getClientOriginalExtension()
        );

        if (
            in_array(
                $extension,
                ['jpg', 'jpeg', 'png'],
                true
            )
        ) {
            $mediaType = 'image';
        } else {
            $mediaType = 'video';
        }
    }

    try {

        /*
        |--------------------------------------------------------------------------
        | Create advertisement
        |--------------------------------------------------------------------------
        */

        $advertisement = Advertisement::create([
            'user_id' => auth()->id(),

            'title' => $request->title,

            'description' => $request->description,

            'link' => $request->link,

            'media' => $media,

            'media_type' => $mediaType,

            'type' => $request->type,

            'status' => 'pending',
        ]);

        /*
        |--------------------------------------------------------------------------
        | Send pending notification email
        |--------------------------------------------------------------------------
        */

        Mail::to('odukoyasheriff@gmail.com')->send(
            new AdvertisementPendingMail($advertisement)
        );

        $advertisement->setAttribute(
            'media_url',
            $this->getAdvertisementMediaUrl($advertisement->media)
        );

        return response()->json([
            'message' => 'Advertisement successfully submitted.',

            'advertisement' => $advertisement,

        ], 200);

    } catch (\Throwable $e) {

        /*
        |--------------------------------------------------------------------------
        | Delete uploaded R2 file if creation fails
        |--------------------------------------------------------------------------
        */

        if ($media) {
            try {
                \Storage::disk('r2')->delete($media);
            } catch (\Throwable $deleteError) {
                report($deleteError);
            }
        }

        report($e);

        return response()->json([
            'message' => 'Unable to submit advertisement.',

            'error' => config('app.debug')
                ? $e->getMessage()
                : null,

        ], 500);
    }
}

 
private function getAdvertisementMediaUrl($path)
{
    if (!$path) {
        return null;
    }

    // Check Cloudflare R2 first
    if (Storage::disk('r2')->exists($path)) {
        return Storage::disk('r2')->url($path);
    }

    // Fallback for older public-disk files
    if (Storage::disk('public')->exists($path)) {
        return Storage::disk('public')->url($path);
    }

    return null;
}



public function pending()
{
    $advertisements = Advertisement::with('user')
        ->where('status', 'pending')
        ->latest()
        ->get();

    $advertisements->each(function ($advertisement) {

        $advertisement->setAttribute(
            'media_url',
            $this->getAdvertisementMediaUrl(
                $advertisement->media
            )
        );
    });

    return response()->json([
        'advertisements' => $advertisements,
    ], 200);
}


/*
|--------------------------------------------------------------------------
| Show advertisement
|--------------------------------------------------------------------------
*/

public function show($id)
{
    $advertisement = Advertisement::with('user')
        ->where('id', $id)
        ->first();

    if ($advertisement) {

        $advertisement->setAttribute(
            'media_url',
            $this->getAdvertisementMediaUrl(
                $advertisement->media
            )
        );
    }

    return response()->json([
        'advertisement' => $advertisement,
    ], 200);
}


/*
|--------------------------------------------------------------------------
| Approve advertisement
|--------------------------------------------------------------------------
*/

public function approve($id)
{
    $advertisement = DB::transaction(function () use ($id) {

        $advertisement = Advertisement::with('user')
            ->lockForUpdate()
            ->findOrFail($id);

        if ($advertisement->status === 'approved') {
            abort(422, 'This advertisement has already been approved.');
        }

        $advertisement->update([
            'status' => 'approved',

            'approved_at' => now(),
        ]);

        return $advertisement->fresh(['user']);
    });

    /*
    |--------------------------------------------------------------------------
    | Broadcast Reverb after database transaction commits
    |--------------------------------------------------------------------------
    */

    broadcast(new UserActivityUpdated(
        recipientId: (int) $advertisement->user_id,

        type: 'advertisement_approved',

        entityId: (int) $advertisement->id,

        data: [
            'advertisement_id' => $advertisement->id,

            'status' => 'approved',
        ]
    ));

    /*
    |--------------------------------------------------------------------------
    | Send approval email
    |--------------------------------------------------------------------------
    */

    if ($advertisement->user?->email) {

        Mail::to($advertisement->user->email)
            ->send(
                new AdvertisementApprovedMail($advertisement)
            );
    }

    $advertisement->setAttribute(
        'media_url',
        $this->getAdvertisementMediaUrl(
            $advertisement->media
        )
    );

    return response()->json([
        'success' => true,

        'message' => 'Advertisement approved successfully.',

        'advertisement' => $advertisement,
    ]);
}


/*
|--------------------------------------------------------------------------
| Decline advertisement
|--------------------------------------------------------------------------
*/

public function decline(Request $request, $id)
{
    $request->validate([
        'decline_reason' => 'required|string|max:2000',
    ], [
        'decline_reason.required' =>
            'Please provide a reason for declining this advertisement.',
    ]);

    $advertisement = Advertisement::with('user')
        ->findOrFail($id);

    $advertisement->update([
        'status' => 'declined',

        'decline_reason' => $request->decline_reason,
    ]);

    Mail::to($advertisement->user->email)->send(
        new AdvertisementDeclinedMail(
            $advertisement->fresh()
        )
    );

    return response()->json([
        'success' => true,

        'message' => 'Advertisement declined.',
    ]);
}


public function unlockVisibility(Request $request, $id)
{
    $request->validate([
        'audience' => 'required|in:25,50,75,100',
    ]);

    $advertisement = Advertisement::where('id', $id)
        ->where('user_id', auth()->id())
        ->firstOrFail();

    if ($advertisement->status !== 'approved') {
        return response()->json([
            'message' => 'Advertisement has not been approved.',
        ], 403);
    }

    if ($advertisement->visibility_unlocked) {
        return response()->json([
            'message' => 'Advertisement visibility has already been unlocked.',
        ], 403);
    }

    $option = $this->visibilityOption($request->audience);

    $requiredBadges = $option['badges'];
    $months = $option['months'];

    $totalBadges = $this->totalBadges();

    if ($totalBadges < $requiredBadges) {
        return response()->json([
            'message' => "You need {$requiredBadges} badges to unlock this visibility.",
        ], 403);
    }

    try {

        $result = DB::transaction(function () use (
            $advertisement,
            $request,
            $requiredBadges,
            $months
        ) {

            $author = $advertisement->user;

            /*
            |--------------------------------------------------------------------------
            | 1. Deduct badges
            |--------------------------------------------------------------------------
            */

            UserBadge::create([
                'user_id' => $author->id,
                'badges' => -$requiredBadges,
                'source' => 'registration',
            ]);

            /*
            |--------------------------------------------------------------------------
            | 2. Unlock advertisement visibility
            |--------------------------------------------------------------------------
            */

            $startedAt = now();
            $expiresAt = now()->addMonths($months);

            $advertisement->update([
                'audience' => $request->audience,
                'required_badges' => $requiredBadges,
                'visibility_unlocked' => true,
                'visibility_started_at' => $startedAt,
                'visibility_expires_at' => $expiresAt,
            ]);

            /*
            |--------------------------------------------------------------------------
            | 3. Create advertisement post
            |--------------------------------------------------------------------------
            */

            $post = Post::create([
                'user_id' => $author->id,
                'content' => $advertisement->description,
                'post_type' => 'post',
                'advertisement_id' => $advertisement->id,
            ]);

            /*
            |--------------------------------------------------------------------------
            | 4. Attach existing R2 media
            |--------------------------------------------------------------------------
            |
            | Advertisement and PostMedia reference the same R2 object.
            | Do not upload or copy the file again.
            |
            */

            if ($advertisement->media) {
                $post->media()->create([
                    'type' => $advertisement->media_type,
                    'path' => $advertisement->media,
                ]);
            }

            /*
            |--------------------------------------------------------------------------
            | 5. Prepare notification recipients
            |--------------------------------------------------------------------------
            */

            $recipientIds = collect();

            $authorName = trim(
                ($author->first_name ?? '') . ' ' .
                ($author->last_name ?? '')
            );

            if (!$authorName) {
                $authorName = 'A user';
            }

            /*
            |--------------------------------------------------------------------------
            | 6. Get private chat-list users
            |--------------------------------------------------------------------------
            */

            $upgrade = $author->upgrade;

            if (
                $upgrade &&
                $upgrade->status === 'approved' &&
                $upgrade->tag_enabled
            ) {

                $chatUserIds = DB::table('chat_user as my_chat')
                    ->join(
                        'chat_user as other_chat',
                        'my_chat.chat_id',
                        '=',
                        'other_chat.chat_id'
                    )
                    ->join(
                        'chats',
                        'chats.id',
                        '=',
                        'my_chat.chat_id'
                    )
                    ->where('my_chat.user_id', $author->id)
                    ->where('chats.type', 'private')
                    ->where('other_chat.user_id', '!=', $author->id)
                    ->pluck('other_chat.user_id');

                $recipientIds = $recipientIds->merge($chatUserIds);
            }

            /*
            |--------------------------------------------------------------------------
            | 7. Get followers
            |--------------------------------------------------------------------------
            */

            $followerIds = DB::table('user_followers')
                ->where('user_id', $author->id)
                ->pluck('follower_id');

            $recipientIds = $recipientIds->merge($followerIds);

            /*
            |--------------------------------------------------------------------------
            | 8. Remove duplicates and exclude author
            |--------------------------------------------------------------------------
            */

            $recipientIds = $recipientIds
                ->map(fn ($userId) => (int) $userId)
                ->unique()
                ->reject(fn ($userId) =>
                    $userId === (int) $author->id
                )
                ->values();

            /*
            |--------------------------------------------------------------------------
            | 9. Create notifications
            |--------------------------------------------------------------------------
            */

            foreach ($recipientIds as $recipientId) {

                Notification::create([
                    'user_id' => $recipientId,
                    'type' => 'new_advertisement_post',

                    'data' => json_encode([
                        'post_id' => $post->id,
                        'advertisement_id' => $advertisement->id,
                        'user_id' => $author->id,
                        'name' => $authorName,
                        'title' => $advertisement->title ?? 'Advertisement',
                    ]),

                    'redirect_url' => '/post/' . $post->id,
                    'read' => false,
                ]);
            }

            /*
            |--------------------------------------------------------------------------
            | 10. Broadcast to other users after commit
            |--------------------------------------------------------------------------
            */

            $broadcastRecipientIds = User::query()
                ->where('id', '!=', $author->id)
                ->pluck('id');

            foreach ($broadcastRecipientIds as $recipientId) {

                DB::afterCommit(function () use (
                    $recipientId,
                    $post,
                    $advertisement,
                    $author,
                    $authorName
                ) {

                    broadcast(new UserActivityUpdated(
                        recipientId: (int) $recipientId,

                        type: 'new_post',

                        entityId: (int) $post->id,

                        data: [
                            'post_id' => (int) $post->id,
                            'post_type' => 'post',
                            'advertisement_id' => (int) $advertisement->id,
                            'user_id' => (int) $author->id,
                            'user_name' => $authorName,
                            'title' => $advertisement->title ?? 'Advertisement',
                            'visibility' => 'public',
                            'audience' => $advertisement->audience,
                        ]
                    ));

                });
            }

            return [
                'advertisement' => $advertisement,
                'post' => $post,
                'notifications_sent' => $recipientIds->count(),
            ];
        });

        return response()->json([
            'message' => 'Advertisement visibility unlocked successfully.',

            'advertisement' => $result['advertisement']->fresh([
                'post',
                'user',
            ]),

            'post' => $result['post']->load([
                'user',
                'media',
            ]),

            'notifications_sent' => $result['notifications_sent'],
        ], 200);

    } catch (\Throwable $e) {

        report($e);

        return response()->json([
            'message' => 'Failed to unlock advertisement visibility. Please try again.',
            'error' => config('app.debug')
                ? $e->getMessage()
                : null,
        ], 500);
    }
}

public function renewVisibility(Request $request, $id)
{
    $request->validate([
        'audience' => 'required|in:25,50,75,100',
    ]);

    try {

        $advertisement = DB::transaction(function () use (
            $request,
            $id
        ) {

            $advertisement = Advertisement::where('id', $id)
                ->where('user_id', auth()->id())
                ->lockForUpdate()
                ->firstOrFail();

            if (!$advertisement->visibility_unlocked) {
                abort(422, 'This advertisement does not have an active visibility plan.');
            }

            if (
                $advertisement->visibility_expires_at &&
                now()->lt($advertisement->visibility_expires_at)
            ) {
                abort(422, 'This advertisement visibility has not expired yet.');
            }

            $option = $this->visibilityOption(
                $request->audience
            );

            $requiredBadges = $option['badges'];
            $months = $option['months'];

            $totalBadges = $this->totalBadges();

            if ($totalBadges < $requiredBadges) {
                abort(
                    403,
                    "You need {$requiredBadges} badges to renew this visibility."
                );
            }

            /*
            |--------------------------------------------------------------------------
            | Deduct badges
            |--------------------------------------------------------------------------
            */

            UserBadge::create([
                'user_id' => auth()->id(),
                'badges' => -$requiredBadges,
                'source' => 'registration',
            ]);

            /*
            |--------------------------------------------------------------------------
            | Renew visibility
            |--------------------------------------------------------------------------
            */

            $startedAt = now();

            $expiresAt = now()->addMonths($months);

            $advertisement->update([
                'audience' => $request->audience,
                'required_badges' => $requiredBadges,
                'visibility_unlocked' => true,
                'visibility_started_at' => $startedAt,
                'visibility_expires_at' => $expiresAt,
            ]);

            return $advertisement->fresh();
        });

        return response()->json([
            'message' =>
                'Advertisement visibility renewed successfully.',

            'advertisement' =>
                $advertisement,

        ]);

    } catch (\Throwable $e) {

        if ($e instanceof \Symfony\Component\HttpKernel\Exception\HttpException) {
            return response()->json([
                'message' => $e->getMessage(),
            ], $e->getStatusCode());
        }

        report($e);

        return response()->json([
            'message' =>
                'Unable to renew advertisement visibility.',

            'error' => config('app.debug')
                ? $e->getMessage()
                : null,

        ], 500);
    }
}

public function deleteVisibility($id)
{
    $advertisement = Advertisement::where('id', $id)
        ->where('user_id', auth()->id())
        ->firstOrFail();

    $mediaPath = $advertisement->media;

    // Permanently delete advertisement
    $advertisement->delete();

    /*
    |--------------------------------------------------------------------------
    | Delete media only if no other post uses it
    |--------------------------------------------------------------------------
    */

    if ($mediaPath) {

        $mediaIsUsed = PostMedia::where('path', $mediaPath)
            ->exists();

        if (!$mediaIsUsed) {

            if (Storage::disk('r2')->exists($mediaPath)) {

                Storage::disk('r2')->delete($mediaPath);

            } elseif (Storage::disk('public')->exists($mediaPath)) {

                Storage::disk('public')->delete($mediaPath);
            }
        }
    }

    return response()->json([
        'message' => 'Advertisement deleted successfully.',
    ], 200);
}

}