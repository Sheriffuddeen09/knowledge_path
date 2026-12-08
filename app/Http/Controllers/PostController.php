<?php

namespace App\Http\Controllers;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;
use App\Models\Post;
use App\Models\Notification;
use App\Models\PostMedia;
use App\Models\PostDownload;
use App\Models\PostView;
use App\Models\PostReaction;
use App\Models\PostComment;
use Illuminate\Support\Str;
use App\Models\Message;
use App\Models\HiddenPost;
use App\Models\User;
use App\Models\PostSave;
use Carbon\Carbon;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\Process\Process;
use App\Models\Advertisement;
use App\Models\Product;
use Illuminate\Support\Facades\Mail;
use App\Models\ProductView;
use Illuminate\Support\Facades\Cache;
use App\Events\UserActivityUpdated;

// Storage
class PostController extends Controller
{
 public function store(Request $request)
{
    $request->validate([
        'content' => 'nullable|string',

        'visibility' => 'required|in:public,friends,private',

        'images' => 'nullable|array',
        'images.*' => 'image|mimes:jpg,jpeg,png,webp|max:5120',

        'video' => 'nullable|file|mimes:mp4,mov|max:51200',

        'trim_start' => 'nullable|numeric|min:0',
        'trim_end' => 'nullable|numeric|gt:trim_start',
    ]);

    /*
    |--------------------------------------------------------------------------
    | 1. Validate post content
    |--------------------------------------------------------------------------
    */

    if (
        !$request->content &&
        !$request->hasFile('images') &&
        !$request->hasFile('video')
    ) {
        return response()->json([
            'message' => 'Post is empty'
        ], 422);
    }

    if (
        $request->hasFile('images') &&
        $request->hasFile('video')
    ) {
        return response()->json([
            'message' => 'You can upload images OR a video, not both.'
        ], 422);
    }

    if (
        !$request->hasFile('video') &&
        (
            $request->filled('trim_start') ||
            $request->filled('trim_end')
        )
    ) {
        return response()->json([
            'message' => 'Trim values can only be used with a video.'
        ], 422);
    }

    if (
        $request->hasFile('video') &&
        (
            !$request->filled('trim_start') ||
            !$request->filled('trim_end')
        )
    ) {
        // No trimming requested: the original video will be uploaded.
    } elseif ($request->hasFile('video')) {

        $trimStart = (float) $request->trim_start;
        $trimEnd = (float) $request->trim_end;

        if ($trimEnd <= $trimStart) {
            return response()->json([
                'message' => 'Invalid video trim duration.'
            ], 422);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | 2. Create post
    |--------------------------------------------------------------------------
    */

    $post = Post::create([
        'user_id' => auth()->id(),
        'content' => $request->content,
        'visibility' => $request->visibility,

        'trim_start' => $request->trim_start,
        'trim_end' => $request->trim_end,

        'is_new_home' => 1,
        'is_new_video' => 0,
    ]);

    /*
    |--------------------------------------------------------------------------
    | 3. Upload images to Cloudflare R2
    |--------------------------------------------------------------------------
    */

    try {

        if ($request->hasFile('images')) {

            foreach ($request->file('images') as $index => $image) {

                $path = $image->store(
                    'posts/images',
                    'r2'
                );

                $post->media()->create([
                    'type' => 'image',
                    'path' => $path,
                    'order' => $index,
                ]);
            }
        }

        /*
        |--------------------------------------------------------------------------
        | 4. Upload video to Cloudflare R2
        |--------------------------------------------------------------------------
        */

        if ($request->hasFile('video')) {

            $video = $request->file('video');

            /*
            |--------------------------------------------------------------------------
            | A. Video without trimming
            |--------------------------------------------------------------------------
            */

            if (
                !$request->filled('trim_start') ||
                !$request->filled('trim_end')
            ) {

                $path = $video->store(
                    'posts/videos',
                    'r2'
                );

            }

            /*
            |--------------------------------------------------------------------------
            | B. Video with trimming
            |--------------------------------------------------------------------------
            */

            else {

                $trimStart = (float) $request->trim_start;
                $trimEnd = (float) $request->trim_end;

                $duration = $trimEnd - $trimStart;

                /*
                |--------------------------------------------------------------------------
                | Store original video temporarily on local storage
                |--------------------------------------------------------------------------
                */

                $originalPath = $video->store(
                    'posts/temp',
                    'public'
                );

                $inputPath = \Storage::disk('public')
                    ->path($originalPath);

                $outputDirectory = 'posts/videos';

                \Storage::disk('public')
                    ->makeDirectory($outputDirectory);

                $outputFilename =
                    'post_' .
                    uniqid() .
                    '_' .
                    time() .
                    '.mp4';

                $outputRelativePath =
                    $outputDirectory . '/' . $outputFilename;

                $outputPath = \Storage::disk('public')
                    ->path($outputRelativePath);

                /*
                |--------------------------------------------------------------------------
                | Run FFmpeg
                |--------------------------------------------------------------------------
                */

                $process = new \Symfony\Component\Process\Process([
                    'ffmpeg',

                    '-ss',
                    (string) $trimStart,

                    '-i',
                    $inputPath,

                    '-t',
                    (string) $duration,

                    '-c:v',
                    'libx264',

                    '-preset',
                    'fast',

                    '-crf',
                    '23',

                    '-c:a',
                    'aac',

                    '-movflags',
                    '+faststart',

                    '-y',

                    $outputPath,
                ]);

                $process->setTimeout(300);

                $process->mustRun();

                /*
                |--------------------------------------------------------------------------
                | Upload processed video to R2
                |--------------------------------------------------------------------------
                */

                $path = \Storage::disk('r2')->putFile(
                    'posts/videos',
                    new \Illuminate\Http\File($outputPath)
                );

                if (!$path) {
                    throw new \RuntimeException(
                        'Unable to upload processed video to R2.'
                    );
                }

                /*
                |--------------------------------------------------------------------------
                | Delete temporary local files
                |--------------------------------------------------------------------------
                */

                \Storage::disk('public')->delete([
                    $originalPath,
                    $outputRelativePath,
                ]);
            }

            /*
            |--------------------------------------------------------------------------
            | Save R2 object key in database
            |--------------------------------------------------------------------------
            */

            $post->media()->create([
                'type' => 'video',
                'path' => $path,
                'order' => 0,
            ]);
        }

    } catch (\Throwable $e) {

        /*
        |--------------------------------------------------------------------------
        | Clean up local temporary files if they exist
        |--------------------------------------------------------------------------
        */

        if (isset($originalPath)) {
            \Storage::disk('public')->delete($originalPath);
        }

        if (isset($outputRelativePath)) {
            \Storage::disk('public')->delete($outputRelativePath);
        }

        /*
        |--------------------------------------------------------------------------
        | Delete any R2 objects uploaded for this failed post
        |--------------------------------------------------------------------------
        */

        $post->load('media');

        foreach ($post->media as $media) {
            \Storage::disk('r2')->delete($media->path);
        }

        $post->media()->delete();
        $post->delete();

        return response()->json([
            'message' => 'Media upload or processing failed.',
            'error' => config('app.debug')
                ? $e->getMessage()
                : null,
        ], 500);
    }
    $hasVideo = $post
        ->media()
        ->where('type', 'video')
        ->exists();

    $hasImage = $post
        ->media()
        ->where('type', 'image')
        ->exists();

    $hasContent = !empty($request->content);

    $isVideoOnly =
        $hasVideo &&
        !$hasImage &&
        !$hasContent;

    $post->update([
        'is_new_home' => 1,
        'is_new_video' => $isVideoOnly ? 1 : 0,
    ]);

    if ($post->visibility === 'public') {

        $recipientIds = \DB::table('users')
            ->where('id', '!=', $post->user_id)
            ->pluck('id');

        foreach ($recipientIds as $recipientId) {

            broadcast(new UserActivityUpdated(
                recipientId: (int) $recipientId,
                type: 'new_post',
                entityId: (int) $post->id,
                data: [
                    'post_id' => (int) $post->id,
                    'post_type' => 'post',
                    'user_id' => (int) $post->user_id,
                    'visibility' => $post->visibility,
                ]
            ));
        }
    }

    $author = $request->user();

    $authorName = trim(
        $author->first_name . ' ' . $author->last_name
    );

    $postUrl = '/post/' . $post->id;

    $chatUserIds = collect();

    $upgrade = $author->upgrade;

    if (
        $upgrade &&
        $upgrade->status === 'approved' &&
        (bool) $upgrade->tag_enabled
    ) {

        $chatUserIds = \DB::table('chat_user as author_chat')
            ->join(
                'chats as c',
                'c.id',
                '=',
                'author_chat.chat_id'
            )
            ->join(
                'chat_user as recipient_chat',
                'recipient_chat.chat_id',
                '=',
                'c.id'
            )
            ->where('author_chat.user_id', $author->id)
            ->where('c.type', 'private')
            ->where('recipient_chat.user_id', '!=', $author->id)
            ->distinct()
            ->pluck('recipient_chat.user_id')
            ->map(fn ($id) => (int) $id)
            ->values();
    }

    foreach ($chatUserIds as $recipientId) {

        \App\Models\Notification::create([
            'user_id' => $recipientId,

            'type' => 'post_tagged',

            'data' => json_encode([
                'post_id' => $post->id,
                'user_id' => $author->id,
                'tagged_by' => $authorName,
                'name' => $authorName,
                'post_content' => $post->content,
            ]),

            'redirect_url' => $postUrl,

            'read' => false,
        ]);
    }

    $followerIds = \DB::table('user_followers')
        ->where('user_id', $author->id)
        ->pluck('follower_id')
        ->map(fn ($id) => (int) $id)
        ->unique()
        ->reject(fn ($id) => $id === (int) $author->id);

    $followersToNotify = $followerIds->diff($chatUserIds);

    foreach ($followersToNotify as $recipientId) {

        \App\Models\Notification::create([
            'user_id' => $recipientId,

            'type' => 'new_followed_post',

            'data' => json_encode([
                'post_id' => $post->id,
                'user_id' => $author->id,
                'name' => $authorName,
                'post_content' => $post->content,
            ]),

            'redirect_url' => $postUrl,

            'read' => false,
        ]);
    }

    $post->load([
        'media',
        'user',
    ]);

    $post->media->each(function ($media) {

        $media->setAttribute(
            'url',
            \Storage::disk('r2')->url($media->path)
        );

    });

    $post->user->setAttribute(
        'name',
        trim(
            ($post->user->first_name ?? '') . ' ' .
            ($post->user->last_name ?? '')
        )
    );

    return response()->json([
        'post' => array_merge(
            $post->toArray(),
            [
                'created_at' => $post->created_at
                    ? $post->created_at->diffForHumans()
                    : null,
            ]
        ),
    ], 201);
}

// $media
public function index(Request $request)
{
    $user = $request->user();

    if (!$user) {
        return response()->json([
            'status' => false,
            'message' => 'Unauthenticated.',
        ], 401);
    }

    $friendIds = $user->allFriendIds()->toArray();

    $isRefresh = $request->boolean('refresh');
    $perPage = 12;

    $cursor = $request->input('cursor', 0);

    if (
        !is_numeric($cursor) ||
        (int) $cursor < 0 ||
        (string) $cursor !== (string) (int) $cursor
    ) {
        return response()->json([
            'status' => false,
            'message' => 'Invalid feed cursor.',
        ], 422);
    }

    $cursor = (int) $cursor;

    $requestedSession = $request->input('feed_session');

    if (
        $requestedSession !== null &&
        (
            !is_string($requestedSession) ||
            !Str::isUuid($requestedSession)
        )
    ) {
        return response()->json([
            'status' => false,
            'message' => 'Invalid feed session.',
        ], 422);
    }

    $feedSession = $requestedSession;

    $feedCacheKey = $feedSession
        ? "post_feed:{$user->id}:{$feedSession}"
        : null;

    $feedIds = (!$isRefresh && $feedCacheKey)
        ? Cache::get($feedCacheKey)
        : null;

    $createNewSession = (
        $isRefresh ||
        !is_array($feedIds) ||
        !$feedSession
    );

     

    $basePostsQuery = Post::query()
        ->whereHas('user')
        ->where(function ($query) {
            $query->whereNull('post_type')
                ->orWhere('post_type', '!=', 'reel');
        })
        ->where(function ($query) use ($friendIds, $user) {
            $query->where('visibility', 'public')
                ->orWhere(function ($q) use ($user) {
                    $q->where('visibility', 'private')
                        ->where('user_id', $user->id);
                })
                ->orWhere(function ($q) use ($friendIds, $user) {
                    $q->where('visibility', 'friends')
                        ->where(function ($sub) use ($friendIds, $user) {
                            $sub->where('user_id', $user->id);

                            if (!empty($friendIds)) {
                                $sub->orWhereIn('user_id', $friendIds);
                            }
                        });
                });
        })
        ->with([
            'user:id,first_name,last_name,image,role',
            'user.upgrade',
            'user.approvedUpgradeQuestions',
            'media',
            'advertisement',
            'originalPost' => function ($query) {
                $query->withCount([
                    'reactions',
                    'comments',
                    'shares',
                    'reposts',
                ]);
            },
            'originalPost.user:id,first_name,last_name,image,role',
            'originalPost.user.upgrade',
            'originalPost.user.approvedUpgradeQuestions',
            'originalPost.media',
        ])
        ->withCount([
            'reactions',
            'comments',
            'shares',
            'reposts',
        ]);
 
    if ($createNewSession) {
        $feedSession = (string) Str::uuid();

        $feedCacheKey = "post_feed:{$user->id}:{$feedSession}";

        $eligiblePostsQuery = clone $basePostsQuery;

        if (!$isRefresh) {
            $viewedPostIds = PostView::where('user_id', $user->id)
                ->pluck('post_id')
                ->all();

            if (!empty($viewedPostIds)) {
                $eligiblePostsQuery->whereNotIn(
                    'id',
                    $viewedPostIds
                );
            }
        }

        $feedIds = $eligiblePostsQuery
            ->reorder()
            ->pluck('id')
            ->shuffle()
            ->values()
            ->all();

        Cache::put(
            $feedCacheKey,
            $feedIds,
            now()->addMinutes(30)
        );

        $cursor = 0;
    }
 

    $batchIds = array_slice(
        $feedIds,
        $cursor,
        $perPage
    );

    $nextOffset = $cursor + count($batchIds);

    $hasMorePosts = $nextOffset < count($feedIds);

    $nextCursor = $hasMorePosts
        ? $nextOffset
        : null;
 

    $batchPosts = empty($batchIds)
        ? collect()
        : (clone $basePostsQuery)
            ->whereIn('id', $batchIds)
            ->get()
            ->keyBy('id');

    $posts = collect($batchIds)
        ->map(function ($id) use ($batchPosts) {
            return $batchPosts->get($id);
        })
        ->filter()
        ->map(function ($post) {
            $isRepost = !is_null($post->original_post_id);

            $basePost = $isRepost
                ? $post->rootOriginal()
                : $post;

            if (
                !$basePost ||
                !$post->user ||
                !$basePost->user
            ) {
                return null;
            }

            $advertisement = $post->advertisement
                ? [
                    'id' => $post->advertisement->id,
                    'type' => $post->advertisement->type,
                ]
                : null;

            $repostedBy = $isRepost
            ? [
                'id' => $post->user->id,
                'name' => trim(
                    $post->user->first_name . ' ' .
                    $post->user->last_name
                ),
                'image' => $post->user->image,
                'role' => $post->user->role,

                'upgrade' => $post->user->upgrade &&
                    $post->user->upgrade->status === 'approved'
                        ? [
                            'profile_type' => $post->user->upgrade->profile_type,
                            'status' => $post->user->upgrade->status,
                        ]
                        : null,
            ]
            : null;

            $postUser = [
            'id' => $basePost->user->id,
            'first_name' => $basePost->user->first_name,
            'last_name' => $basePost->user->last_name,

            'name' => trim(
                ($basePost->user->first_name ?? '') . ' ' .
                ($basePost->user->last_name ?? '')
            ),

            'image' => $basePost->user->image,
            'role' => $basePost->user->role,

            'upgrade' => $basePost->user->upgrade &&
                $basePost->user->upgrade->status === 'approved'
                    ? [
                        'profile_type' => $basePost->user->upgrade->profile_type,
                        'status' => $basePost->user->upgrade->status,
                        'business_description' => $basePost->user->upgrade->business_description,
                    ]
                    : null,

            'approved_questions' => (
                $basePost->user->upgrade &&
                $basePost->user->upgrade->status === 'approved' &&
                $basePost->user->upgrade->profile_type === 'question_page'
            )
                ? $basePost->user->approvedUpgradeQuestions
                    ->where('post_id', $basePost->id)
                    ->map(fn ($question) => [
                        'id' => $question->id,
                        'post_id' => $question->post_id,
                        'category' => $question->category,
                        'question' => $question->question,
                        'answer' => $question->answer,
                        'approved_at' => $question->approved_at,
                    ])->values()
                : [],
        ];
 

            $media = $basePost->media
                ->map(function ($m) {
                    return [
                        'id' => $m->id,
                        'type' => $m->type,
                        'url' => \Storage::disk('r2')->url($m->path),
                    ];
                })
                ->values();
            return [
                'id' => $post->id,

                'feed_type' => 'post',
                'post_type' => $post->post_type,
                'is_reel' => false,

                'is_repost' => $isRepost,
                'original_post_id' => $post->original_post_id,

                'reel_type' => null,
                'is_new_video' => false,
                'reel_duration' => null,
                'trim_start' => null,
                'trim_end' => null,

                'is_advertisement' => !is_null(
                    $post->advertisement_id
                ),

                'advertisement' => $advertisement,
                'reposted_by' => $repostedBy,

                'content' => $basePost->content,
                'media' => $media,
                'user' => $postUser,

                'is_live' => (bool) $basePost->is_live,
                'live_status' => $basePost->live_status,
                'live_room_name' => $basePost->live_room_name,

                'live_started_at' => $basePost->live_started_at
                    ? $basePost->live_started_at->toISOString()
                    : null,

                'live_ended_at' => $basePost->live_ended_at
                    ? $basePost->live_ended_at->toISOString()
                    : null,

                'live_viewers_count' => (int) (
                    $basePost->live_viewers_count ?? 0
                ),

                'created_at' => $post->created_at
                    ? $post->created_at->diffForHumans()
                    : null,

                'original_created_at' => $basePost->created_at
                    ? $basePost->created_at->diffForHumans()
                    : null,
                'reactions_count' => $basePost->reactions_count ?? 0,
                'comments_count' => $basePost->comments_count ?? 0,
                'shares_count' => $basePost->shares_count ?? 0,
                'reposts_count' => $basePost->reposts_count ?? 0,
            ];
        })
        ->filter()
        ->values();

     
    $reelCacheKey = "post_feed_reels:{$user->id}:{$feedSession}";

    // Reels already marked as viewed by this user. $reelMedia
    $viewedReelIds = PostView::query()
        ->where('user_id', $user->id)
        ->whereIn(
            'post_id',
            Post::query()
                ->where('post_type', 'reel')
                ->select('id')
        )
        ->pluck('post_id')
        ->map(fn ($id) => (int) $id)
        ->all();

    // Avoid repeating reels already supplied in this feed session.
    $shownReelIds = $isRefresh
        ? []
        : (Cache::get($reelCacheKey, []) ?? []);

    if (!is_array($shownReelIds)) {
        $shownReelIds = [];
    }

    $shownReelIds = array_values(array_unique(
        array_map('intval', $shownReelIds)
    ));

    if ($isRefresh) {
        Cache::forget($reelCacheKey);
    }
 
    $reelQuery = Post::query()
        ->where('post_type', 'reel')
        ->whereHas('user')
        ->where(function ($query) use ($friendIds, $user) {
            $query->where('visibility', 'public')
                ->orWhere(function ($q) use ($user) {
                    $q->where('visibility', 'private')
                        ->where('user_id', $user->id);
                })
                ->orWhere(function ($q) use ($friendIds, $user) {
                    $q->where('visibility', 'friends')
                        ->where(function ($sub) use ($friendIds, $user) {
                            $sub->where('user_id', $user->id);

                            if (!empty($friendIds)) {
                                $sub->orWhereIn('user_id', $friendIds);
                            }
                        });
                });
        })
        ->when(
            !empty($viewedReelIds),
            fn ($query) => $query->whereNotIn(
                'id',
                $viewedReelIds
            )
        )
        ->when(
            !empty($shownReelIds),
            fn ($query) => $query->whereNotIn(
                'id',
                $shownReelIds
            )
        )
        ->with([
            'user:id,first_name,last_name,image,role',
            'media',
        ]);
 

    $randomReel = $reelQuery
        ->inRandomOrder()
        ->first();

    if ($randomReel) {
        $reelUser = $randomReel->user;

        $reelMedia = $randomReel->media
            ->map(function ($m) {
                return [
                    'id' => $m->id,
                    'type' => $m->type,
                    'url' => \Storage::disk('r2')->url(
                        ltrim($m->path, '/')
                    ),
                ];
            })
            ->values();

        $reelData = [
            'id' => $randomReel->id,

            'feed_type' => 'reel',
            'post_type' => 'reel',
            'is_reel' => true,

            'is_repost' => false,
            'original_post_id' => $randomReel->original_post_id,

            'reel_type' => $randomReel->reel_type,
            'is_new_video' => (bool) $randomReel->is_new_video,
            'reel_duration' => $randomReel->reel_duration,
            'trim_start' => $randomReel->trim_start,
            'trim_end' => $randomReel->trim_end,

            'is_advertisement' => false,
            'advertisement' => null,
            'reposted_by' => null,

            'content' => $randomReel->content,
            'media' => $reelMedia,

            'user' => [
                'id' => $reelUser->id,
                'name' => trim(
                    ($reelUser->first_name ?? '') . ' ' .
                    ($reelUser->last_name ?? '')
                ),
                'image' => $reelUser->image,
                'role' => $reelUser->role,
            ],

            'is_live' => (bool) $randomReel->is_live,
            'live_status' => $randomReel->live_status,
            'live_room_name' => $randomReel->live_room_name,

            'live_started_at' => $randomReel->live_started_at
                ? $randomReel->live_started_at->toISOString()
                : null,

            'live_ended_at' => $randomReel->live_ended_at
                ? $randomReel->live_ended_at->toISOString()
                : null,

            'live_viewers_count' => (int) (
                $randomReel->live_viewers_count ?? 0
            ),

            'created_at' => $randomReel->created_at
                ? $randomReel->created_at->diffForHumans()
                : null,

            'original_created_at' => $randomReel->created_at
                ? $randomReel->created_at->diffForHumans()
                : null,

            'reactions_count' => $randomReel->reactions_count ?? 0,
            'comments_count' => $randomReel->comments_count ?? 0,
            'shares_count' => $randomReel->shares_count ?? 0,
            'reposts_count' => $randomReel->reposts_count ?? 0,
        ];
 
        $insertAt = $posts->isEmpty()
            ? 0
            : random_int(0, $posts->count());

        $posts->splice($insertAt, 0, [$reelData]);

        $shownReelIds[] = (int) $randomReel->id;

        Cache::put(
            $reelCacheKey,
            array_values(array_unique($shownReelIds)),
            now()->addMinutes(30)
        );
    }
 

    $viewedProductIds = ProductView::where('user_id', $user->id)
        ->pluck('product_id')
        ->toArray();

    $products = Product::query()
        ->whereNotIn('id', $viewedProductIds)
        ->where('visibility_unlocked', true)
        ->whereNotNull('visibility')
        ->where(function ($query) {
            $query->whereNull('visibility_expires_at')
                ->orWhere('visibility_expires_at', '>', now());
        })
        ->with([
            'images',
            'user:id,first_name,last_name,image,role',
        ])
        ->withCount('reviews')
        ->orderByDesc('id')
        ->limit(10)
        ->get()
        ->map(function ($product) {
            $price = (float) $product->price;
            $discount = (float) $product->discount;
            $finalPrice = max(0, $price - $discount);

            return [
                'id' => $product->id,
                'feed_type' => 'product',

                'title' => $product->title,
                'description' => $product->description,

                'price' => $price,
                'discount' => $discount,
                'final_price' => $finalPrice,
                'currency' => $product->currency,

                'reviews_count' => $product->reviews_count ?? 0,

                'visibility' => $product->visibility,
                'visibility_unlocked' => (bool) $product->visibility_unlocked,
                'visibility_started_at' => $product->visibility_started_at,
                'visibility_expires_at' => $product->visibility_expires_at,

                'user' => $product->user
                    ? [
                        'id' => $product->user->id,
                        'name' => trim(
                            $product->user->first_name . ' ' .
                            $product->user->last_name
                        ),
                        'image' => $product->user->image,
                        'role' => $product->user->role,
                    ]
                    : null,

                'images' => $product->images
                    ->map(function ($image) {
                        return [
                            'id' => $image->id,
                            'url' => \Storage::disk('r2')->url(
                                $image->image_path
                            ),
                        ];
                    })
                    ->values(),
            ];
        })
        ->values();
 

    return response()->json([
        'status' => true,

        'posts' => $posts->values(),
        'products' => $products,

        'posts_count' => $posts->count(),
        'products_count' => $products->count(),

        'is_refresh' => $isRefresh,

        'per_page' => $perPage,
        'has_more' => $hasMorePosts,
        'next_cursor' => $nextCursor,
        'feed_session' => $feedSession,
    ]);
}



public function videoIndex(Request $request)
{
    $user = $request->user();

    if (!$user) {
        return response()->json([
            'status' => false,
            'message' => 'Unauthenticated.',
        ], 401);
    }

    $isRefresh = $request->boolean('refresh');
    $perPage = 12;

    $cursor = $request->input('cursor', 0);

    if (
        !is_numeric($cursor) ||
        (int) $cursor < 0 ||
        (string) $cursor !== (string) (int) $cursor
    ) {
        return response()->json([
            'status' => false,
            'message' => 'Invalid feed cursor.',
        ], 422);
    }

    $cursor = (int) $cursor;

    $requestedSession = $request->input('feed_session');

    if (
        $requestedSession !== null &&
        (
            !is_string($requestedSession) ||
            !Str::isUuid($requestedSession)
        )
    ) {
        return response()->json([
            'status' => false,
            'message' => 'Invalid feed session.',
        ], 422);
    }

    $feedSession = $requestedSession;

    $feedCacheKey = $feedSession
        ? "public_video_feed:{$user->id}:{$feedSession}"
        : null;

    $feedIds = (!$isRefresh && $feedCacheKey)
        ? Cache::get($feedCacheKey)
        : null;

    $createNewSession = (
        $isRefresh ||
        !is_array($feedIds) ||
        !$feedSession
    );

    // Only public posts containing video media.
    $baseVideosQuery = Post::query()
        ->whereHas('user')
        ->where('visibility', 'public')
        ->where(function ($query) {
            $query->whereNull('post_type')
                ->orWhere('post_type', '!=', 'reel');
        })
        ->whereHas('media', function ($query) {
            $query->where('type', 'video');
        })
        ->with([
            'user:id,first_name,last_name,image,role',
            'user.upgrade',
            'user.approvedUpgradeQuestions',
            'media',
            'advertisement',
            'originalPost' => function ($query) {
                $query->withCount([
                    'reactions',
                    'comments',
                    'shares',
                    'reposts',
                ]);
            },
            'originalPost.user:id,first_name,last_name,image,role',
            'originalPost.user.upgrade',
            'originalPost.user.approvedUpgradeQuestions',
            'originalPost.media',
        ])
        ->withCount([
            'reactions',
            'comments',
            'shares',
            'reposts',
        ]);

    if ($createNewSession) {

        $feedSession = (string) Str::uuid();

        $feedCacheKey =
            "public_video_feed:{$user->id}:{$feedSession}";

        $eligibleVideosQuery = clone $baseVideosQuery;

        $viewedVideoIds = PostView::where('user_id', $user->id)
            ->pluck('post_id')
            ->all();

        if (!empty($viewedVideoIds)) {
            $eligibleVideosQuery->whereNotIn(
                'id',
                $viewedVideoIds
            );
        }

        $feedIds = $eligibleVideosQuery
            ->reorder()
            ->pluck('id')
            ->shuffle()
            ->values()
            ->all();

        Cache::put(
            $feedCacheKey,
            $feedIds,
            now()->addMinutes(30)
        );

        $cursor = 0;
    }

    $batchIds = array_slice(
        $feedIds,
        $cursor,
        $perPage
    );

    $nextOffset = $cursor + count($batchIds);

    $hasMorePosts = $nextOffset < count($feedIds);

    $nextCursor = $hasMorePosts
        ? $nextOffset
        : null;

    $batchVideos = empty($batchIds)
        ? collect()
        : (clone $baseVideosQuery)
            ->whereIn('id', $batchIds)
            ->get()
            ->keyBy('id');

    $videos = collect($batchIds)
        ->map(fn ($id) => $batchVideos->get($id))
        ->filter()
        ->map(function ($post) {

            $isRepost = !is_null($post->original_post_id);

            $basePost = $isRepost
                ? $post->rootOriginal()
                : $post;

            if (
                !$basePost ||
                !$post->user ||
                !$basePost->user
            ) {
                return null;
            }

            // Keep only videos from the original post.
            $media = $basePost->media
                ->where('type', 'video')
                ->map(function ($m) {
                    return [
                        'id' => $m->id,
                        'type' => $m->type,
                        'url' => asset(
                            'storage/' . ltrim($m->path, '/')
                        ),
                    ];
                })
                ->values();

            if ($media->isEmpty()) {
                return null;
            }

            $advertisement = $post->advertisement
                ? [
                    'id' => $post->advertisement->id,
                    'type' => $post->advertisement->type,
                ]
                : null;

            $repostedBy = $isRepost
                ? [
                    'id' => $post->user->id,
                    'name' => trim(
                        $post->user->first_name . ' ' .
                        $post->user->last_name
                    ),
                    'image' => $post->user->image,
                    'role' => $post->user->role,
                    'upgrade' => $post->user->upgrade &&
                        $post->user->upgrade->status === 'approved'
                            ? [
                                'profile_type' => $post->user->upgrade->profile_type,
                                'status' => $post->user->upgrade->status,
                            ]
                            : null,
                ]
                : null;

            $postUser = [
                'id' => $basePost->user->id,
                'name' => trim(
                    $basePost->user->first_name . ' ' .
                    $basePost->user->last_name
                ),
                'image' => $basePost->user->image,
                'role' => $basePost->user->role,

                'upgrade' => $basePost->user->upgrade &&
                    $basePost->user->upgrade->status === 'approved'
                        ? [
                            'profile_type' => $basePost->user->upgrade->profile_type,
                            'status' => $basePost->user->upgrade->status,
                            'business_description' => $basePost->user->upgrade->business_description,
                        ]
                        : null,

                'approved_questions' => (
                    $basePost->user->upgrade &&
                    $basePost->user->upgrade->status === 'approved' &&
                    $basePost->user->upgrade->profile_type === 'question_page'
                )
                    ? $basePost->user->approvedUpgradeQuestions
                        ->where('post_id', $basePost->id)
                        ->map(fn ($question) => [
                            'id' => $question->id,
                            'post_id' => $question->post_id,
                            'category' => $question->category,
                            'question' => $question->question,
                            'answer' => $question->answer,
                            'approved_at' => $question->approved_at,
                        ])->values()
                    : [],
            ];

            return [
                'id' => $post->id,

                'feed_type' => 'video',
                'post_type' => $post->post_type,
                'is_reel' => false,

                'is_repost' => $isRepost,
                'original_post_id' => $post->original_post_id,

                'reel_type' => null,
                'is_new_video' => false,
                'reel_duration' => null,
                'trim_start' => $basePost->trim_start,
                'trim_end' => $basePost->trim_end,

                'is_advertisement' => !is_null(
                    $post->advertisement_id
                ),

                'advertisement' => $advertisement,
                'reposted_by' => $repostedBy,

                'content' => $basePost->content,
                'media' => $media,
                'user' => $postUser,

                'is_live' => (bool) $basePost->is_live,
                'live_status' => $basePost->live_status,
                'live_room_name' => $basePost->live_room_name,

                'live_started_at' => $basePost->live_started_at
                    ? $basePost->live_started_at->toISOString()
                    : null,

                'live_ended_at' => $basePost->live_ended_at
                    ? $basePost->live_ended_at->toISOString()
                    : null,

                'live_viewers_count' => (int) (
                    $basePost->live_viewers_count ?? 0
                ),

                'created_at' => $post->created_at
                    ? $post->created_at->diffForHumans()
                    : null,

                'original_created_at' => $basePost->created_at
                    ? $basePost->created_at->diffForHumans()
                    : null,

                'reactions_count' => $post->reactions_count ?? 0,
                'comments_count' => $post->comments_count ?? 0,
                'shares_count' => $post->shares_count ?? 0,
                'reposts_count' => $post->reposts_count ?? 0,
            ];
        })
        ->filter()
        ->values();

    return response()->json([
        'status' => true,

        'posts' => $videos,
        'products' => [],

        'posts_count' => $videos->count(),
        'products_count' => 0,

        'is_refresh' => $isRefresh,

        'per_page' => $perPage,
        'has_more' => $hasMorePosts,
        'next_cursor' => $nextCursor,
        'feed_session' => $feedSession,
    ]);
}


    public function markFeedReel(Request $request, $postId)
    {
        $user = $request->user();

        if (!$user) {
            return response()->json([
                'status' => false,
                'message' => 'Unauthenticated.',
            ], 401);
        }

        // Only actual reels can be marked as reel views.
        $reel = Post::query()
            ->where('id', $postId)
            ->where('post_type', 'reel')
            ->first();

        if (!$reel) {
            return response()->json([
                'status' => false,
                'message' => 'Reel not found.',
            ], 404);
        }

        // Respect the reel's visibility.
        $canView = $reel->visibility === 'public'
            || (
                $reel->visibility === 'private'
                && (int) $reel->user_id === (int) $user->id
            );

        if (
            $reel->visibility === 'friends'
            && (
                (int) $reel->user_id === (int) $user->id
                || in_array(
                    (int) $reel->user_id,
                    array_map(
                        'intval',
                        $user->allFriendIds()->toArray()
                    ),
                    true
                )
            )
        ) {
            $canView = true;
        }

        if (!$canView) {
            return response()->json([
                'status' => false,
                'message' => 'You are not allowed to view this reel.',
            ], 403);
        }

        // Create one view record per user and reel.
        $view = PostView::query()
            ->firstOrCreate([
                'user_id' => $user->id,
                'post_id' => $reel->id,
            ]);

        return response()->json([
            'status' => true,
            'message' => 'Reel marked as viewed.',
            'reel_id' => $reel->id,
            'viewed' => true,
            'already_viewed' => !$view->wasRecentlyCreated,
        ]);
    }



public function markProductViewed(Request $request, $productId)
{
    $user = $request->user();

    $product = Product::findOrFail($productId);

    ProductView::firstOrCreate([
        'user_id' => $user->id,
        'product_id' => $product->id,
    ]);

    return response()->json([
        'status' => true,
        'product_id' => $product->id,
    ]);
}



public function show($id)
{
    $post = Post::with([
        'user:id,first_name,last_name,image,role',
        'user.upgrade',
        'media',
        'reactions',
        'comments.user',
        'comments.replies.user',
        'originalPost.user',
        'originalPost.media',
    ])
    ->withCount([
        'reactions',
        'comments',
        'shares',
        'reposts',
    ])
    ->where('post_type', '!=', 'reel')
    ->findOrFail($id);

    // Format media URLs
    $post->media->transform(function ($media) {
        $media->url = $media->url
            ?? ($media->path
                ? asset('storage/' . $media->path)
                : null);

        return $media;
    });

    // Return approved questions belonging to this post
    $approvedQuestions = collect();

    if (
        $post->user &&
        $post->user->upgrade &&
        $post->user->upgrade->status === 'approved' &&
        $post->user->upgrade->profile_type === 'question_page'
    ) {
        $approvedQuestions = $post->user
            ->approvedUpgradeQuestions()
            ->where('post_id', $post->id)
            ->get([
                'id',
                'post_id',
                'category',
                'question',
                'answer',
                'approved_at',
            ]);
    }

    // Add questions inside the user object
    if ($post->user) {
        $post->user->setAttribute(
            'approved_questions',
            $approvedQuestions
        );
    }

    return response()->json([
        'post' => $post,
    ]);
}



 

public function hide(Request $request, Post $post)
{
    $request->validate([
        'reason' => [
            'required',
            'string',
            'max:255',
            'in:Seen this before,This is fake or misleading,This content is inappropriate,I think this is fraud or a scam,This content is copyrighted or copied,Why was this content/ad approved?',
        ],
    ]);

    $user = auth()->user();

    $hiddenUntil = Carbon::now()->addDays(7);

    HiddenPost::updateOrCreate(
        [
            'user_id' => $user->id,
            'post_id' => $post->id,
        ],
        [
            'reason' => $request->reason,
            'hidden_until' => $hiddenUntil,
        ]
    );
 

    $contentType = $post->is_advertisement === true
        ? 'Advertisement'
        : 'Post';

   Mail::raw(
    "A user has hidden a {$contentType} and provided a reason.\n\n" .
    "User:\n" .
    "Name: " . ($user->name ?? 'Unknown') . "\n" .
    "Email: " . ($user->email ?? 'Unknown') . "\n" .
    "User ID: " . $user->id . "\n\n" .

    "{$contentType}:\n" .
    "Post ID: " . $post->id . "\n" .
    "Post Owner: " . ($post->user?->name ?? 'Unknown') . "\n" .
    "Post Owner ID: " . ($post->user_id ?? 'Unknown') . "\n\n" .

    "Reason:\n" .
    $request->reason . "\n\n" .

    "Content:\n" .
    ($post->content ?? 'No content') . "\n\n" .

    "Hidden Until:\n" .
    $hiddenUntil->format('Y-m-d H:i:s'),

    function ($message) use ($contentType, $post) {
        $message
            ->to(config('mail.admin_report_email'))
            ->subject(
                "{$contentType} Hidden by User - Post #{$post->id}"
            );
    }
);

    return response()->json([
        'success' => true,
        'message' => "{$contentType} hidden for you",
    ]);
}




public function downloadVideo(Request $request, $postId)
{
    $user = $request->user();

    $post = Post::with('media')->findOrFail($postId);
    $media = $post->media->firstWhere('type', 'video');

    if (!$media) {
        return response()->json(['error' => 'No video found'], 404);
    }

    if ($user) {
        PostDownload::updateOrCreate([
            'user_id' => $user->id,
            'post_id' => $post->id,
        ]);
    }

    $path = storage_path('app/public/' . $media->path);

    if (!file_exists($path)) {
        return response()->json(['error' => 'File not found'], 404);
    }

    return response()->download($path, 'IPK-video.mp4', [
        'Content-Type' => 'video/mp4'
    ]);
}


public function downloadReel(Request $request, $mediaId)
{
    $user = $request->user();

    // Get the EXACT media item selected by the user
    $media = PostMedia::findOrFail($mediaId);

    // Make sure this media is actually a video
    if ($media->type !== 'video') {
        return response()->json([
            'error' => 'This media is not a video.'
        ], 404);
    }

    // Get the parent post
    $post = Post::findOrFail($media->post_id);

    // Optional: record show
    if ($user) {
        PostDownload::updateOrCreate(
            [
                'user_id' => $user->id,
                'post_id' => $post->id,
            ],
            [
                'updated_at' => now(),
            ]
        );
    }

    // Physical file location
    $path = storage_path(
        'app/public/' . $media->path
    );

    if (!file_exists($path)) {
        return response()->json([
            'error' => 'Video file not found.',
            'path' => $media->path,
        ], 404);
    }

    return response()->download(
        $path,
        'IPK-video-' . $media->id . '.mp4',
        [
            'Content-Type' => 'video/mp4',
        ]
    );
}

public function downloadImage(Request $request, $mediaId)
{
    $user = $request->user();

    $media = PostMedia::where('type', 'image')->findOrFail($mediaId);

    $path = storage_path('app/public/' . $media->path);

    if (!file_exists($path)) {
        return response()->json(['error' => 'File not found'], 404);
    }

    if ($user) {
        PostDownload::updateOrCreate([
            'user_id' => $user->id,
            'post_id' => $media->post_id,
        ]);
    }

    return response()->download($path, 'IPK-image.jpg', [
        'Content-Type' => 'image/jpeg'
    ]);
}


public function save(Post $post)
{
    PostSave::firstOrCreate([
        'user_id' => auth()->id(),
        'post_id' => $post->id,
    ]);

    return response()->json(['status' => true, 'message' => 'Saved']);
}

public function library()
{
    $posts = Post::whereHas('saves', function ($q) {
        $q->where('user_id', auth()->id());
    })
    ->with(['media', 'user:id,first_name,last_name,role']) // 👈 load user
    ->latest()
    ->get();

    return response()->json(['status' => true, 'posts' => $posts]);
}


   public function removeFromLibrary(Post $post)
{
    auth()->user()->library()->detach($post->id);
    return response()->json(['status' => true]);
}


public function share(Post $post)
{
    $userId = auth()->id();

    // Check if already shared
    $alreadyShared = $post->shares()
        ->where('user_id', $userId)
        ->exists();

    if (!$alreadyShared) {
        $post->shares()->create([
            'user_id' => $userId,
        ]);

        // increment counter
        $post->increment('shares_count');
    }

    return response()->json([
        'status' => true,
        'already_shared' => $alreadyShared,
    ]);
}


public function sharePost(Request $request, $chatId)
{
    try {
        $request->validate([
            'type' => 'required|string',
            'message' => 'required|string',
            'post_id' => 'required|exists:posts,id',
        ]);

        if (!auth()->check()) {
            return response()->json(['error' => 'Unauthenticated'], 401);
        }

        $message = Message::create([
            'chat_id' => $chatId,
            'user_id' => auth()->id(),
            'sender_id' => auth()->id(),
            'type' => $request->type,
            'message' => $request->message,
        ]);

        // ✅ increment post share count
        $post = Post::find($request->post_id);
        $post->increment('shares_count');

        return response()->json([
            'status' => true,
            'message' => $message,
            'shares_count' => $post->fresh()->shares_count
        ]);
    } catch (\Throwable $e) {

    return response()->json([
            'status' => false,
            'error' => $e->getMessage(),
        ], 500);
    }
}




public function addView($id)
{
    $post = Post::findOrFail($id);

    $alreadyViewed = PostView::where('post_id', $post->id)
        ->where('user_id', auth()->id())
        ->exists();

    if (!$alreadyViewed) {
        PostView::create([
            'post_id' => $post->id,
            'user_id' => auth()->id(),
        ]);

        $post->increment('views');
    }

    return response()->json(['status' => true]);
}

public function myPosts()
{
    $userId = auth()->id();

    $posts = Post::where('user_id', $userId)
        ->with([
            'user:id,first_name,last_name,role,image',
            'media'
        ])
        ->withCount([
                'reactions',
                'comments',
                'shares',
                'reposts',
                'views',
            ])
        ->latest()
        ->get()

       
        ->filter(function ($post) {

            if ($post->post_type === 'reel') {
                return $post->reel_type === 'video';
            }

            return true;
        })

        ->filter(function ($post) {

            if (
                $post->post_type === 'reel' &&
                $post->reel_type === 'video'
            ) {
                return $post->media
                    ->where('type', 'video')
                    ->isNotEmpty();
            }

            return true;
        })

        ->map(function ($post) {

            $media = $post->post_type === 'reel'
                ? $post->media
                    ->where('type', 'video')
                    ->values()
                : $post->media->values();

            return [
                'id' => $post->id,

                'post_type' => $post->post_type,

                'reel_type' => $post->reel_type,

                'content' => $post->content,

                'media' => $media
                    ->map(function ($m) {
                        return [
                            'id' => $m->id,
                            'type' => $m->type,
                            'url' => asset('storage/' . $m->path),
                        ];
                    })
                    ->values(),

                'created_at' => $post->created_at->diffForHumans(),

                'user' => [
                    'id' => $post->user->id,
                    'name' => $post->user->first_name . ' ' . $post->user->last_name,
                    'role' => $post->user->role,
                ],

                'reactions_count' => $post->reactions_count,
                'comments_count'  => $post->comments_count,
                'shares_count'    => $post->shares_count,
                'reposts_count'   => $post->reposts_count ?? 0,
                'views'           => $post->views_count,
            ];
        })
        ->values();

    return response()->json([
        'status' => true,
        'posts' => $posts
    ]);
}


public function userPosts($id)
{
    $posts = Post::where('user_id', $id)
        ->with([
            'user:id,first_name,last_name,role,image',
            'media'
        ])
        ->withCount([
                'reactions',
                'comments',
                'shares',
                'reposts',
                'views',
            ])
        ->latest()
        ->get()

       
        ->filter(function ($post) {

            if ($post->post_type === 'reel') {
                return $post->reel_type === 'video';
            }

            return true;
        })

        ->filter(function ($post) {

            if (
                $post->post_type === 'reel' &&
                $post->reel_type === 'video'
            ) {
                return $post->media
                    ->where('type', 'video')
                    ->isNotEmpty();
            }

            return true;
        })

        ->map(function ($post) {

          
            $media = $post->post_type === 'reel'
                ? $post->media
                    ->where('type', 'video')
                    ->values()
                : $post->media->values();

            return [
                'id' => $post->id,

                'post_type' => $post->post_type,

                'reel_type' => $post->reel_type,

                'content' => $post->content,

                'media' => $media
                    ->map(function ($m) {
                        return [
                            'id' => $m->id,
                            'type' => $m->type,
                            'url' => asset('storage/' . $m->path),
                        ];
                    })
                    ->values(),

                'created_at' => $post->created_at->diffForHumans(),

                'user' => [
                    'id' => $post->user->id,
                    'name' => $post->user->first_name . ' ' . $post->user->last_name,
                    'role' => $post->user->role,
                ],

                'reactions_count' => $post->reactions_count,
                'comments_count'  => $post->comments_count,
                'shares_count'    => $post->shares_count,
                'reposts_count'   => $post->reposts_count ?? 0,
                'views'           => $post->views_count,
            ];
        })
        ->values();

    return response()->json([
        'status' => true,
        'posts' => $posts
    ]);
}



public function destroy(Post $post)
{
    if ($post->user_id !== auth()->id()) {
        return response()->json(['message' => 'Unauthorized'], 403);
    }

    // Optionally delete media files here

    $post->delete();

    return response()->json([
        'status' => true,
        'message' => 'Post deleted'
    ]);
}

public function update(Request $request, Post $post)
{
    if ($post->user_id !== auth()->id()) {
        return response()->json(['message' => 'Unauthorized'], 403);
    }

    $request->validate([
        'content' => 'required|string'
    ]);

    $post->update([
        'content' => $request->content
    ]);

    return response()->json([
        'status' => true,
        'post' => $post
    ]);
}

public function destroyImage($id)
{
    $media = PostMedia::findOrFail($id);

    if ($media->post->user_id !== auth()->id()) {
        return response()->json(['message' => 'Unauthorized'], 403);
    }

    $post = $media->post;

    // Delete file
    \Storage::disk('r2')->delete($media->path);

    // Delete media record
    $media->delete();

    // 🔥 Reload media relationship
    $post->load('media');

    // 🔥 If no media AND no content → delete post
    if ($post->media->count() === 0 && empty($post->content)) {
        $post->delete();

        return response()->json([
            'status' => true,
            'media_id' => $id,
            'post_deleted' => true,
            'post_id' => $post->id
        ]);
    }

    return response()->json([
        'status' => true,
        'media_id' => $id,
        'post_deleted' => false,
        'post_id' => $post->id
    ]);
}
 


public function repost(Request $request, $postId)
{
    $user = $request->user();

    $post = Post::findOrFail($postId);
 
    if ((int) $post->user_id === (int) $user->id) {
        return response()->json([
            'message' => 'You cannot repost your own post',
        ], 422);
    }
 
    $validated = $request->validate([
        'visibility' => [
            'required',
            'in:public,friends',
        ],
    ]);

    $existingRepost = Post::where('user_id', $user->id)
        ->where('original_post_id', $post->id)
        ->first();

    if ($existingRepost) {
        return response()->json([
            'message' => 'You have already reposted this post.',
            'repost' => $existingRepost,
        ], 422);
    }

    $repost = Post::create([
        'user_id' => $user->id,

        'original_post_id' => $post->id,

        'content' => null,

        'visibility' => $validated['visibility'],

        'post_type' => 'repost',
    ]);
 
    $reposterName = trim(
        $user->first_name . ' ' . $user->last_name
    );

    $notification = Notification::where('user_id', $post->user_id)
        ->where('type', 'post_repost')
        ->whereJsonContains('data->post_id', $post->id)
        ->first();

    if ($notification) {

        $data = json_decode(
            $notification->data,
            true
        );

        $reposters = collect(
            $data['reposters'] ?? []
        );

        if (!$reposters->contains($reposterName)) {
            $reposters->push($reposterName);
        }

        $notification->update([
            'data' => json_encode([
                'post_id' => $post->id,
                'reposters' => $reposters
                    ->values()
                    ->toArray(),
            ]),
            'read' => false,
        ]);

    } else {

        Notification::create([
            'user_id' => $post->user_id,
            'type' => 'post_repost',

            'data' => json_encode([
                'post_id' => $post->id,
                'reposters' => [
                    $reposterName,
                ],
            ]),

            'redirect_url' => "/repost/{$post->id}",

            'read' => false,
        ]);
    }
 
    $repost->load([
        'user:id,first_name,last_name,image',
        'originalPost.user:id,first_name,last_name,image',
        'originalPost.media',
    ]);
 
    return response()->json([
        'message' => 'Post reposted successfully',

        'repost' => [
            'id' => $repost->id,

            'feed_type' => 'post',

            'is_repost' => true,

            'original_post_id' =>
                $repost->original_post_id,

            'reposted_by' => [
                'id' => $repost->user->id,

                'name' =>
                    $repost->user->first_name .
                    ' ' .
                    $repost->user->last_name,
            ],

            'content' =>
                $repost->originalPost->content,

            'media' =>
                $repost->originalPost->media
                    ->map(function ($media) {
                        return [
                            'id' => $media->id,

                            'type' => $media->type,

                            'url' => asset(
                                'storage/' .
                                $media->path
                            ),
                        ];
                    })
                    ->values(),

            'user' => [
                'id' =>
                    $repost->originalPost->user->id,

                'name' =>
                    $repost->originalPost->user->first_name .
                    ' ' .
                    $repost->originalPost->user->last_name,
            ],

            'created_at' =>
                $repost->created_at->diffForHumans(),

            'reactions_count' => 0,

            'comments_count' => 0,

            'shares_count' => 0,

            'reposts_count' => 0,
        ],
    ]);
}


public function Search(Request $request)
{
    $users = User::where('first_name', 'like', "%{$request->q}%")
        ->orWhere('last_name', 'like', "%{$request->q}%")
        ->limit(20)
        ->get(['id', 'first_name', 'last_name', 'role', 'image']);

    return response()->json([
        'users' => $users->map(fn($u) => [
            'id' => $u->id,
            'name' => $u->first_name . ' ' . $u->last_name,
            'role' => $u->role ?? 'user',
            'image' => $u->image 
                ? asset('storage/' . $u->image)
                : null
        ])
    ]);
}


    public function view(Request $request, Post $post)
    {
    try {

        $userId = auth()->id();

        // Prevent counting the same user's view repeatedly
        $alreadyViewed = $post->views()
            ->where('user_id', $userId)
            ->exists();

        if (!$alreadyViewed) {

            $post->views()->create([
                'user_id' => $userId,
            ]);

            $post->increment('views');
        }

        return response()->json([
            'status' => true,
            'viewed' => true,
            'views_count' => $post->fresh()->views,
        ]);

    } catch (\Throwable $e) {

        return response()->json([
            'status' => false,
            'message' => 'Unable to record view.',
        ], 500);
    }
}


// created_at
public function indexVideo()
{
    $userId = auth()->id();

    $friendIds = auth()->user()
        ->allFriendIds()
        ->toArray();

    $viewedPostIds = PostView::where('user_id', $userId)
        ->pluck('post_id')
        ->toArray();

    $posts = Post::where('post_type', 'post')
        ->whereNull('advertisement_id')

        ->where(function ($query) use ($friendIds, $userId) {

            // PUBLIC
            $query->where('visibility', 'public')

                // PRIVATE - owner only
                ->orWhere(function ($q) use ($userId) {
                    $q->where('visibility', 'private')
                        ->where('user_id', $userId);
                })

                // FRIENDS
                ->orWhere(function ($q) use ($friendIds, $userId) {
                    $q->where('visibility', 'friends')
                        ->where(function ($sub) use ($friendIds, $userId) {
                            $sub->where('user_id', $userId)
                                ->orWhereIn('user_id', $friendIds);
                        });
                });
        })

        ->whereHas('media', function ($q) {
            $q->where('type', 'video');
        })

        ->with([
            'user:id,first_name,last_name,image,role',
            'media',
            'originalPost.user',
            'originalPost.media',
        ])

        ->withCount([
            'reactions',
            'comments',
            'shares',
            'reposts',
        ])

        ->latest()
        ->get()

        ->map(function ($post) use ($viewedPostIds) {

            $isRepost = !is_null($post->original_post_id);

            $basePost = $post->original_post_id
                ? $post->rootOriginal()
                : $post;

            $viewed = false;

            if (
                $basePost->post_type === 'post' &&
                is_null($basePost->advertisement_id) &&
                $basePost->media->contains('type', 'video')
            ) {
                $viewed = in_array(
                    $basePost->id,
                    $viewedPostIds
                );
            }

            return [
                'id' => $post->id,

                'post_type' => $post->post_type,

                'is_advertisement' => false,

                'advertisement_id' => null,

                'viewed' => $viewed,

                'is_repost' => $isRepost,

                'original_post_id' =>
                    $post->original_post_id,

                'reposted_by' => $isRepost
                    ? [
                        'id' => $post->user->id,

                        'name' =>
                            trim(
                                $post->user->first_name .
                                ' ' .
                                $post->user->last_name
                            ),
                    ]
                    : null,

                'content' => $basePost->content,

                'media' => $basePost->media
                    ->map(function ($m) {
                        return [
                            'id' => $m->id,
                            'type' => $m->type,
                            'url' => \Storage::disk('r2')->url($m->path),
                        ];
                    })
                    ->values(),

                'user' => $basePost->user
                    ? [
                        'id' => $basePost->user->id,

                        'name' =>
                            trim(
                                $basePost->user->first_name .
                                ' ' .
                                $basePost->user->last_name
                            ),

                        'role' =>
                            $basePost->user->role ?? null,

                        'image' =>
                            $basePost->user->image ?? null,
                    ]
                    : null,

                'created_at' => $post->created_at?->toISOString(),
                
                'reactions_count' =>
                    $basePost->reactions_count ?? 0,

                'comments_count' =>
                    $basePost->comments_count ?? 0,

                'shares_count' =>
                    $basePost->shares_count ?? 0,

                'reposts_count' =>
                    $basePost->reposts_count ?? 0,
            ];
        })
        ->values();

    return response()->json([
        'status' => true,
        'posts' => $posts,
    ]);
}
 

public function nextVideo(Request $request, Post $post)
{
    $userId = auth()->id();

    $showAdvertisement = $request->boolean(
        'show_advertisement',
        false
    );
 
    if ($showAdvertisement) {

        $advertisement = $this->getRandomAdvertisement($userId);

        if ($advertisement) {

            $formattedAdvertisement =
                $this->formatAdvertisementPost($advertisement);

            if ($formattedAdvertisement) {

                return response()->json([
                    'status' => true,
                    'type' => 'advertisement',
                    'video' => $formattedAdvertisement,
                    'all_viewed' => false,
                ]);
            }
        }
    }

    
    $nextPost = Post::where('post_type', 'post')
        ->whereNull('advertisement_id')
        ->whereHas('media', function ($q) {
            $q->where('type', 'video');
        })
        ->where('id', '>', $post->id)
        ->whereDoesntHave('views', function ($q) use ($userId) {
            $q->where('user_id', $userId);
        })
        ->orderBy('id', 'asc')
        ->with([
            'user:id,first_name,last_name,role,image',
            'media',
        ])
        ->first();
 
    if (!$nextPost) {

        return response()->json([
            'status' => true,
            'type' => 'video',
            'video' => null,
            'all_viewed' => true,
        ]);
    }

     
    return response()->json([
        'status' => true,
        'type' => 'video',
        'video' => $this->formatVideoPost(
            $nextPost,
            $userId
        ),
        'all_viewed' => false,
    ]);
}


private function formatVideoPost(
    Post $post,
    $userId = null
) {
    $video = $post->media
        ->where('type', 'video')
        ->first();

    $viewed = false;

    if (
        $userId &&
        $post->post_type === 'post' &&
        is_null($post->advertisement_id)
    ) {
        $viewed = $post->views()
            ->where('user_id', $userId)
            ->exists();
    }

    return [
        'id' => $post->id,

        'post_type' => $post->post_type,

        'is_advertisement' => false,

        'advertisement_id' => null,

        'viewed' => $viewed,

        'content' => $post->content,

        'created_at' =>
            $post->created_at?->diffForHumans(),

        'video' => $video
            ? [
                'id' => $video->id,

                'type' => 'video',

                'url' => \Storage::disk('r2')->url(
                    $video->path
                ),
            ]
            : null,

        'media' => $video
            ? [
                [
                    'id' => $video->id,

                    'type' => 'video',

                    'url' => \Storage::disk('r2')->url(
                        $video->path
                    ),
                ],
            ]
            : [],

        'user' => $post->user
            ? [
                'id' => $post->user->id,

                'name' => trim(
                    $post->user->first_name .
                    ' ' .
                    $post->user->last_name
                ),

                'role' => $post->user->role,

                'image' => $post->user->image,
            ]
            : null,
    ];
}


public function previousVideo(Post $post)
{
    $userId = auth()->id();

    $baseQuery = Post::where('post_type', 'post')

        // Exclude advertisements
        ->whereNull('advertisement_id')

        ->whereHas('media', function ($q) {
            $q->where('type', 'video');
        });

    $previousPost = (clone $baseQuery)

        ->where('id', '<', $post->id)

        ->orderBy('id', 'desc')

        ->with([
            'user:id,first_name,last_name,role,image',
            'media',
        ])

        ->first();

    if (!$previousPost) {

        $previousPost = (clone $baseQuery)

            ->where('id', '>', $post->id)

            ->orderBy('id', 'desc')

            ->with([
                'user:id,first_name,last_name,role,image',
                'media',
            ])

            ->first();
    }

    if (!$previousPost) {

        return response()->json([
            'status' => false,
            'video' => null,
        ], 404);
    }

    return response()->json([
        'status' => true,

        'video' => $this->formatVideoPost(
            $previousPost,
            $userId
        ),
    ]);
}



public function resetVideoViews()
{
    $userId = auth()->id();

    PostView::where('user_id', $userId)
        ->whereHas('post', function ($q) {

            $q->where('post_type', 'post')
                ->whereNull('advertisement_id')
                ->whereHas('media', function ($media) {
                    $media->where('type', 'video');
                });

        })
        ->delete();

    return response()->json([
        'status' => true,
        'message' => 'Video views reset successfully.',
    ]);
}

public function viewid(Request $request, Post $post)
{
    if ($post->post_type !== 'post') {
        return response()->json([
            'message' => 'Only normal posts can be viewed as videos.'
        ], 422);
    }

    $user = $request->user();

    $view = PostView::firstOrCreate([
        'post_id' => $post->id,
        'user_id' => $user->id,
    ]);

    return response()->json([
        'message' => 'Video view recorded.',
        'viewed' => true,
        'post_id' => $post->id,
    ]);
}

private function userCanSeeAdvertisement(
    Advertisement $advertisement,
    int $userId
): bool {
    return true;
}

private function getRandomAdvertisement($userId)
{
    $advertisements = Advertisement::query()
        ->where('status', 'approved')
        ->where('visibility_unlocked', true)
        ->whereNotNull('visibility_expires_at')
        ->where(
            'visibility_expires_at',
            '>',
            now()
        )
        ->with([
            'post.user:id,first_name,last_name,image,role',
            'post.media',
        ])
        ->get();

     
    $advertisements = $advertisements->filter(
        function ($advertisement) use ($userId) {

            if (!$advertisement->post) {
                return false;
            }

            return $this->userCanSeeAdvertisement(
                $advertisement,
                $userId
            );
        }
    );

   
    if ($advertisements->isEmpty()) {
        return null;
    }

    return $advertisements->random();
}

private function formatAdvertisementPost(
    Advertisement $advertisement
) {
    $post = $advertisement->post;

    if (!$post) {
        return null;
    }

    $media = $post->media->map(function ($m) {
        return [
            'id' => $m->id,
            'type' => $m->type,

            // Fetch media from Cloudflare R2
            'url' => \Storage::disk('r2')->url($m->path),
        ];
    })->values();

    return [
        'id' => $post->id,

        'post_type' => 'post',

        'is_advertisement' => true,

        'advertisement_id' =>
            $advertisement->id,

        'advertisement_type' =>
            $advertisement->type,

        'title' =>
            $advertisement->title,

        'description' =>
            $advertisement->description,

        'link' =>
            $advertisement->link,

        'media' =>
            $media,

        'video' =>
            $media->firstWhere('type', 'video'),

        'user' => $post->user
            ? [
                'id' => $post->user->id,

                'name' => trim(
                    $post->user->first_name .
                    ' ' .
                    $post->user->last_name
                ),

                'role' =>
                    $post->user->role,

                'image' =>
                    $post->user->image,
            ]
            : null,

        'created_at' =>
            $post->created_at?->diffForHumans(),

        'reactions_count' =>
            $post->reactions()->count(),

        'comments_count' =>
            $post->comments()->count(),

        'shares_count' =>
            $post->shares()->count(),

        'reposts_count' =>
            $post->reposts()->count(),

        'viewed' => false,

        'expires_at' =>
            $advertisement
                ->visibility_expires_at
                ?->toISOString(),
    ];
}

}

