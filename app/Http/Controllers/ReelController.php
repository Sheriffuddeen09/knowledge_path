<?php

namespace App\Http\Controllers;

use App\Models\Post;
use App\Models\PostMedia;
use App\Models\Message;
use App\Models\ReelView;
use App\Models\Advertisement;
use App\Models\PostView;
use App\Models\Chat;
use App\Models\ReelReaction;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\Process\Process;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\DB;
use App\Mail\ReelMessageMail;
use App\Mail\ReelReactionMail;
use Illuminate\Support\Facades\Mail;
use Throwable;
use Illuminate\Support\Str;
use App\Mail\NewMessageNotification;
use App\Models\CommunityMessage;
use App\Events\UserActivityUpdated;


class ReelController extends Controller
{
   
// friends

public function store(Request $request)
{
    /*
    |--------------------------------------------------------------------------
    | 1. Validate request
    |--------------------------------------------------------------------------
    */

    $request->validate([
        'reel_type' => [
            'required',
            Rule::in([
                'video',
                'image',
                'text',
                'mixed',
            ]),
        ],

        'content' => [
            'nullable',
            'string',
            'max:5000',
        ],

        'visibility' => [
            'nullable',
            Rule::in([
                'public',
                'friends',
                'private',
            ]),
        ],

        'background_color' => [
            'nullable',
            'string',
            'max:50',
        ],

        'font' => [
            'nullable',
            'string',
            'max:100',
        ],

        'media' => [
            'required_unless:reel_type,text',
            'array',
            'min:1',
        ],

        'media.*.file' => [
            'required',
            'file',
            'max:102400',
        ],

        'media.*.description' => [
            'nullable',
            'string',
            'max:700',
        ],

        'media.*.type' => [
            'required',
            Rule::in([
                'image',
                'video',
            ]),
        ],

        'media.*.duration' => [
            'nullable',
            'numeric',
            'min:0',
        ],

        'media.*.trim_start' => [
            'nullable',
            'numeric',
            'min:0',
        ],

        'media.*.trim_end' => [
            'nullable',
            'numeric',
            'min:0',
        ],
    ]);

    $type = $request->reel_type;

    /*
    |--------------------------------------------------------------------------
    | 2. Validate text reels
    |--------------------------------------------------------------------------
    */

    if ($type === 'text') {

        if (!$request->filled('content')) {

            return response()->json([
                'message' => 'Text is required for a text reel.'
            ], 422);
        }

        if ($request->hasFile('media')) {

            return response()->json([
                'message' => 'Text reels cannot contain media.'
            ], 422);
        }
    }

    $uploadedMedia = $request->file('media', []);

    if (
        $type !== 'text' &&
        empty($uploadedMedia)
    ) {

        return response()->json([
            'message' => 'At least one image or video is required.'
        ], 422);
    }

    /*
    |--------------------------------------------------------------------------
    | 3. Determine media types
    |--------------------------------------------------------------------------
    */

    $hasImages = false;
    $hasVideos = false;

    foreach ($uploadedMedia as $index => $media) {

        $mediaType = $request->input(
            "media.$index.type"
        );

        if ($mediaType === 'image') {
            $hasImages = true;
        }

        if ($mediaType === 'video') {
            $hasVideos = true;
        }
    }

    if ($type === 'image' && $hasVideos) {

        return response()->json([
            'message' => 'An image reel cannot contain videos.'
        ], 422);
    }

    if ($type === 'video' && $hasImages) {

        return response()->json([
            'message' => 'A video reel cannot contain images.'
        ], 422);
    }

    if ($type === 'image' && !$hasImages) {

        return response()->json([
            'message' => 'An image reel requires at least one image.'
        ], 422);
    }

    if ($type === 'video' && !$hasVideos) {

        return response()->json([
            'message' => 'A video reel requires at least one video.'
        ], 422);
    }

    if (
        $type === 'mixed' &&
        (!$hasImages || !$hasVideos)
    ) {

        return response()->json([
            'message' => 'A mixed reel must contain both images and videos.'
        ], 422);
    }

    /*
    |--------------------------------------------------------------------------
    | 4. Calculate reel duration
    |--------------------------------------------------------------------------
    */

    $totalReelDuration = 0;

    foreach ($uploadedMedia as $index => $media) {

        $mediaType = $request->input(
            "media.$index.type"
        );

        $file = $media['file'] ?? null;

        if (!$file) {
            return response()->json([
                'message' => "Media file {$index} is missing."
            ], 422);
        }

        if ($mediaType === 'image') {

            if (
                !str_starts_with(
                    $file->getMimeType(),
                    'image/'
                )
            ) {

                return response()->json([
                    'message' => "Media item {$index} is not a valid image."
                ], 422);
            }

            $totalReelDuration += 30;

            continue;
        }

        if ($mediaType === 'video') {

            if (
                !str_starts_with(
                    $file->getMimeType(),
                    'video/'
                )
            ) {

                return response()->json([
                    'message' => "Media item {$index} is not a valid video."
                ], 422);
            }

            $trimStart = (float) $request->input(
                "media.$index.trim_start",
                0
            );

            $trimEndValue = $request->input(
                "media.$index.trim_end"
            );

            if (
                $trimEndValue === null ||
                $trimEndValue === ''
            ) {

                return response()->json([
                    'message' => "Video {$index} requires a trim end value."
                ], 422);
            }

            $trimEnd = (float) $trimEndValue;

            $videoDuration = $trimEnd - $trimStart;

            if ($videoDuration <= 0) {

                return response()->json([
                    'message' => "Invalid video duration for media item {$index}."
                ], 422);
            }

            if ($videoDuration > 90) {

                return response()->json([
                    'message' => 'Every video must be trimmed to 1 minute 30 seconds or less.'
                ], 422);
            }

            $totalReelDuration += $videoDuration;
        }
    }

    /*
    |--------------------------------------------------------------------------
    | 5. Create reel
    |--------------------------------------------------------------------------
    */

    $visibility = $request->input('visibility') ?: 'public';

    $post = Post::create([
        'user_id' => auth()->id(),

        'post_type' => 'reel',

        'reel_type' => $type,

        'content' => $request->content,

        'visibility' => $visibility,

        'background_color' => $request->background_color,

        'font' => $request->font,

        'reel_duration' => (int) ceil(
            $totalReelDuration
        ),

        'is_new_home' => 0,

        'is_new_video' => 1,
    ]);

    /*
    |--------------------------------------------------------------------------
    | 6. Track uploaded and temporary files
    |--------------------------------------------------------------------------
    */

    $uploadedR2Paths = [];

    $temporaryLocalPaths = [];

    try {

        /*
        |--------------------------------------------------------------------------
        | 7. Upload reel media
        |--------------------------------------------------------------------------
        */

        foreach ($uploadedMedia as $index => $media) {

            $file = $media['file'] ?? null;

            if (!$file) {
                continue;
            }

            $mediaType = $request->input(
                "media.$index.type"
            );

            /*
            |--------------------------------------------------------------------------
            | A. Reel images -> R2
            |--------------------------------------------------------------------------
            */

            if ($mediaType === 'image') {

                $path = $file->store(
                    'posts/reels/images',
                    'r2'
                );

                if (!$path) {
                    throw new \RuntimeException(
                        "Image upload failed for media item {$index}."
                    );
                }

                $uploadedR2Paths[] = $path;

                $postMedia = $post->media()->create([
                    'type' => 'image',
                    'path' => $path,
                    'order' => $index,
                ]);

                $description = $request->input(
                    "media.$index.description"
                );

                if (
                    $description &&
                    trim($description) !== ''
                ) {

                    $postMedia->description()->create([
                        'type' => 'image',
                        'content' => trim($description),
                    ]);
                }

                continue;
            }

            /*
            |--------------------------------------------------------------------------
            | B. Reel videos -> Local FFmpeg -> R2
            |--------------------------------------------------------------------------
            */

            if ($mediaType === 'video') {

                $trimStart = (float) $request->input(
                    "media.$index.trim_start",
                    0
                );

                $trimEnd = (float) $request->input(
                    "media.$index.trim_end"
                );

                $duration = $trimEnd - $trimStart;

                if (
                    $duration <= 0 ||
                    $duration > 90
                ) {

                    throw new \RuntimeException(
                        "Invalid trim range for video {$index}."
                    );
                }

                /*
                |--------------------------------------------------------------------------
                | Store original video locally
                |--------------------------------------------------------------------------
                */

                $originalPath = $file->store(
                    'posts/reels/temp',
                    'public'
                );

                if (!$originalPath) {
                    throw new \RuntimeException(
                        "Unable to store original video {$index}."
                    );
                }

                $temporaryLocalPaths[] = $originalPath;

                $inputPath = \Storage::disk('public')
                    ->path($originalPath);

                /*
                |--------------------------------------------------------------------------
                | Prepare FFmpeg output directory
                |--------------------------------------------------------------------------
                */

                $outputDirectory = 'posts/reels/videos';

                \Storage::disk('public')
                    ->makeDirectory($outputDirectory);

                $outputFilename =
                    'reel_' .
                    uniqid() .
                    '_' .
                    time() .
                    '_' .
                    $index .
                    '.mp4';

                $outputRelativePath =
                    $outputDirectory . '/' . $outputFilename;

                $outputPath = \Storage::disk('public')
                    ->path($outputRelativePath);

                $temporaryLocalPaths[] = $outputRelativePath;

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
                | Upload processed MP4 to R2
                |--------------------------------------------------------------------------
                */

                if (!\Storage::disk('public')->exists($outputRelativePath)) {
                    throw new \RuntimeException(
                        "Processed video {$index} was not created."
                    );
                }

                $path = \Storage::disk('r2')->putFile(
                    'posts/reels/videos',
                    new \Illuminate\Http\File($outputPath)
                );

                if (!$path) {
                    throw new \RuntimeException(
                        "Unable to upload processed video {$index} to R2."
                    );
                }

                $uploadedR2Paths[] = $path;

                /*
                |--------------------------------------------------------------------------
                | Delete temporary local video files
                |--------------------------------------------------------------------------
                */

                \Storage::disk('public')->delete([
                    $originalPath,
                    $outputRelativePath,
                ]);

                /*
                |--------------------------------------------------------------------------
                | Save R2 object key in database
                |--------------------------------------------------------------------------
                */

                $postMedia = $post->media()->create([
                    'type' => 'video',
                    'path' => $path,
                    'order' => $index,
                ]);

                $description = $request->input(
                    "media.$index.description"
                );

                if (
                    $description &&
                    trim($description) !== ''
                ) {

                    $postMedia->description()->create([
                        'type' => 'video',
                        'content' => trim($description),
                    ]);
                }
            }
        }

    } catch (\Throwable $e) {

        /*
        |--------------------------------------------------------------------------
        | 8. Clean up temporary local files
        |--------------------------------------------------------------------------
        */

        if (!empty($temporaryLocalPaths)) {

            \Storage::disk('public')->delete(
                $temporaryLocalPaths
            );
        }

        /*
        |--------------------------------------------------------------------------
        | 9. Delete uploaded R2 objects
        |--------------------------------------------------------------------------
        */

        if (!empty($uploadedR2Paths)) {

            \Storage::disk('r2')->delete(
                $uploadedR2Paths
            );
        }

        /*
        |--------------------------------------------------------------------------
        | 10. Delete incomplete reel
        |--------------------------------------------------------------------------
        */

        $post->delete();

        return response()->json([
            'message' => 'Reel media processing or upload failed.',

            'error' => config('app.debug')
                ? $e->getMessage()
                : null,

        ], 500);
    }

    /*
    |--------------------------------------------------------------------------
    | 11. Load reel relationships
    |--------------------------------------------------------------------------
    */

    $post->load([
        'user',
        'media',
    ]);

    /*
    |--------------------------------------------------------------------------
    | 12. Generate R2 media URLs
    |--------------------------------------------------------------------------
    */

    $post->media->each(function ($media) {

        $media->setAttribute(
            'url',
            \Storage::disk('r2')->url($media->path)
        );

    });

    /*
    |--------------------------------------------------------------------------
    | 13. Broadcast new reel to followers
    |--------------------------------------------------------------------------
    */

    $followerIds = \DB::table('user_followers')
        ->where('followed_id', $post->user_id)
        ->pluck('follower_id');

    foreach ($followerIds as $followerId) {

        broadcast(new UserActivityUpdated(
            recipientId: (int) $followerId,

            type: 'new_reel',

            entityId: (int) $post->id,

            data: [
                'reel_id' => $post->id,
                'post_type' => 'reel',
                'user_id' => $post->user_id,
                'visibility' => $post->visibility,
            ]
        ));
    }

    /*
    |--------------------------------------------------------------------------
    | 14. Return response
    |--------------------------------------------------------------------------
    */

    return response()->json([
        'success' => true,

        'message' => 'Reel created successfully.',

        'post' => $post,

    ], 201);
}




public function index(Request $request)
{
    $user = $request->user();

    /*
    |--------------------------------------------------------------------------
    | 1. Get users in the logged-in user's private chat list
    |--------------------------------------------------------------------------
    */

    $chatUserIds = Chat::query()
        ->where('type', 'private')
        ->where(function ($query) use ($user) {
            $query->where('user_one_id', $user->id)
                ->orWhere('user_two_id', $user->id);
        })
        ->get(['user_one_id', 'user_two_id'])
        ->map(function ($chat) use ($user) {
            return (int) (
                (int) $chat->user_one_id === (int) $user->id
                    ? $chat->user_two_id
                    : $chat->user_one_id
            );
        })
        ->filter()
        ->unique()
        ->values()
        ->all();

    /*
    |--------------------------------------------------------------------------
    | 2. Include the logged-in user
    |--------------------------------------------------------------------------
    */

    $visibleUserIds = array_unique([
        (int) $user->id,
        ...$chatUserIds,
    ]);

    /*
    |--------------------------------------------------------------------------
    | 3. Retrieve eligible reels
    |--------------------------------------------------------------------------
    */

    $reels = Post::query()
        ->where('post_type', 'reel')
        ->where('created_at', '>=', now()->subHours(24))
        ->whereIn('user_id', $visibleUserIds)
        ->whereIn('visibility', ['public', 'friends', 'private'])

        ->with([
            'user:id,first_name,last_name',

            'media' => function ($query) {
                $query->orderBy('order', 'asc');
            },
        ])

        ->withCount([
            'reelViews',
            'reelReactions',
        ])

        ->withExists([
            'reelViews as has_viewed' => function ($query) use ($user) {
                $query->where('user_id', $user->id);
            },
        ])

        ->with([
            'reelReactions' => function ($query) use ($user) {
                $query->where('user_id', $user->id);
            },
        ])

        ->latest()
        ->get();

    /*
    |--------------------------------------------------------------------------
    | 4. Format reel data
    |--------------------------------------------------------------------------
    */

    $formattedReels = $reels->map(function ($reel) {

        $reelUser = $reel->user;

        return [
            'id' => $reel->id,

            'reel_type' => $reel->reel_type,

            'content' => $reel->content,

            'visibility' => $reel->visibility,

            'duration' => $reel->reel_duration,

            'created_at' => $reel->created_at,

            'expires_at' => $reel->created_at->copy()->addHours(24),

            'has_viewed' => (bool) $reel->has_viewed,

            'views_count' => (int) $reel->reel_views_count,

            'reactions_count' => (int) $reel->reel_reactions_count,

            'user_reaction' => $reel->reelReactions->first()?->reaction,

            'user' => [
                'id' => $reelUser?->id,

                'first_name' => $reelUser?->first_name,

                'last_name' => $reelUser?->last_name,

                'initial' => strtoupper(
                    substr($reelUser?->first_name ?? '', 0, 1)
                ),
            ],

            /*
            |--------------------------------------------------------------------------
            | R2 media URLs
            |--------------------------------------------------------------------------
            */

            'media' => $reel->media->map(function ($media) {

                return [
                    'id' => $media->id,

                    'type' => $media->type,

                    'url' => \Storage::disk('r2')->url(
                        $media->path
                    ),

                    'order' => $media->order,

                    'description' => $media->description,
                ];

            })->values(),
        ];
    });

    /*
    |--------------------------------------------------------------------------
    | 5. Separate own reels from other users' reels
    |--------------------------------------------------------------------------
    */

    $myReels = $formattedReels
        ->filter(function ($reel) use ($user) {
            return (int) $reel['user']['id'] === (int) $user->id;
        })
        ->values();

    $otherReels = $formattedReels
        ->filter(function ($reel) use ($user) {
            return (int) $reel['user']['id'] !== (int) $user->id;
        })
        ->groupBy('user.id')
        ->map(function ($userReels) {
            return [
                'user' => $userReels->first()['user'],

                'reels' => $userReels->values(),
            ];
        })
        ->values();

    /*
    |--------------------------------------------------------------------------
    | 6. Return response
    |--------------------------------------------------------------------------
    */

    return response()->json([
        'success' => true,

        'my_reels' => $myReels,

        'reels' => $otherReels,

        'total' => $formattedReels->count(),
    ]);
}




public function myReels(Request $request)
{
    $user = $request->user();

    $myReels = Post::query()
        ->where('post_type', 'reel')
        ->where('user_id', $user->id)

        // Keep the 24-hour reel expiry.
        ->where('created_at', '>=', now()->subHours(24))

        ->with([
            'user:id,first_name,last_name',

            'media' => function ($query) {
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
                    ])
                    ->orderBy('order');
            },
        ])

        ->withCount([
            'reelViews',
            'reelReactions',
        ])

        ->withExists([
            'reelViews as has_viewed' => function ($query) use ($user) {
                $query->where('user_id', $user->id);
            },
        ])

        ->addSelect([
            'user_reaction' => ReelReaction::query()
                ->select('reel_reactions.reaction')
                ->whereColumn(
                    'reel_reactions.post_id',
                    'posts.id'
                )
                ->where('reel_reactions.user_id', $user->id)
                ->limit(1),
        ])

        ->latest()
        ->get()

        ->map(function ($reel) {

            return [
                'id' => $reel->id,

                'reel_type' => $reel->reel_type,

                'content' => $reel->content,

                'visibility' => $reel->visibility,

                'duration' => $reel->reel_duration,

                'created_at' => $reel->created_at,

                'expires_at' => $reel->created_at
                    ->copy()
                    ->addHours(24),

                'has_viewed' => (bool) $reel->has_viewed,

                'views_count' => (int) $reel->reel_views_count,

                'reactions_count' => (int) $reel->reel_reactions_count,

                'user_reaction' => $reel->user_reaction,

                'user' => [
                    'id' => $reel->user->id,

                    'first_name' => $reel->user->first_name,

                    'last_name' => $reel->user->last_name,

                    'initial' => strtoupper(
                        mb_substr(
                            $reel->user->first_name ?: 'U',
                            0,
                            1
                        )
                    ),
                ],

                'media' => $reel->media
                    ->sortBy('order')
                    ->values()
                    ->map(function ($media) {

                        return [
                            'id' => $media->id,

                            'type' => $media->type,

                            // Cloudflare R2 URL
                            'url' => \Storage::disk('r2')->url(
                                $media->path
                            ),

                            'order' => $media->order,

                            'description' => $media->description
                                ? [
                                    'id' => $media->description->id,

                                    'type' => $media->description->type,

                                    'content' => $media->description->content,
                                ]
                                : null,
                        ];
                    })
                    ->values(),
            ];
        })
        ->values();

    return response()->json([
        'success' => true,
        'my_reels' => $myReels,
        'total' => $myReels->count(),
    ]);
}


   
public function reel()
{
    $user = auth()->user();

    $friendIds = $user
        ->allFriendIds()
        ->toArray();

    $viewedReelIds = PostView::where(
        'user_id',
        $user->id
    )
        ->pluck('post_id')
        ->toArray();

    $posts = Post::query()

        ->where(
            'post_type',
            'reel'
        )

        ->whereHas('media', function ($query) {

            $query->where(
                'type',
                'video'
            );

        })

        ->where(function ($query) use (
            $friendIds,
            $user
        ) {

            $query->where(
                'visibility',
                'public'
            )

            ->orWhere(function ($q) use ($user) {

                $q->where(
                    'visibility',
                    'private'
                )
                    ->where(
                        'user_id',
                        $user->id
                    );

            })

            ->orWhere(function ($q) use (
                $friendIds,
                $user
            ) {

                $q->where(
                    'visibility',
                    'friends'
                )
                    ->where(function ($sub) use (
                        $friendIds,
                        $user
                    ) {

                        $sub->where(
                            'user_id',
                            $user->id
                        )
                            ->orWhereIn(
                                'user_id',
                                $friendIds
                            );

                    });

            });

        })

        ->with([

            'user:id,first_name,last_name,image',

            'media' => function ($query) {

                $query
                    ->where(
                        'type',
                        'video'
                    )
                    ->orderBy('order');

            },

        ])

        ->withCount([
            'reactions',
            'comments',
            'shares',
            'reposts',
        ])

        ->latest()

        ->get()

        ->map(function ($post) use (
            $viewedReelIds
        ) {

            $hasViewed = in_array(
                $post->id,
                $viewedReelIds
            );

            return [

                'id' =>
                    $post->id,

                'post_type' =>
                    $post->post_type,

                'reel_type' =>
                    $post->reel_type,

                'content' =>
                    $post->content,

                'visibility' =>
                    $post->visibility,

                'duration' =>
                    $post->reel_duration,

                'has_viewed' =>
                    $hasViewed,

                'viewed' =>
                    $hasViewed,

                'created_at' =>
                    $post->created_at?->toISOString(),

                'expires_at' =>
                    $post->created_at
                        ?->copy()
                        ->addHours(24)
                        ?->toISOString(),

                'user' => $post->user
                    ? [

                        'id' =>
                            $post->user->id,

                        'name' =>
                            trim(
                                $post->user->first_name .
                                ' ' .
                                $post->user->last_name
                            ),

                        // Profile image remains on public storage.
                        'image' =>
                            $post->user->image
                                ? asset(
                                    'storage/' .
                                    $post->user->image
                                )
                                : null,

                    ]
                    : null,

                'media' =>
                    $post->media
                        ->map(function ($media) {

                            return [

                                'id' =>
                                    $media->id,

                                'type' =>
                                    $media->type,

                                // Cloudflare R2 video URL.
                                'url' =>
                                    \Storage::disk('r2')->url(
                                        $media->path
                                    ),

                                'order' =>
                                    $media->order,

                            ];

                        })
                        ->values(),

                'reactions_count' =>
                    $post->reactions_count,

                'comments_count' =>
                    $post->comments_count,

                'shares_count' =>
                    $post->shares_count,

                'reposts_count' =>
                    $post->reposts_count,

            ];
        })

        ->sortBy(function ($post) {

            return $post['has_viewed']
                ? 1
                : 0;

        })

        ->values();

    $hasUnviewedReels = $posts->contains(function ($post) {

        return $post['has_viewed'] === false;

    });

    return response()->json([

        'status' =>
            true,

        'posts' =>
            $posts,

        'reels_count' =>
            $posts->count(),

        'has_unviewed_reels' =>
            $hasUnviewedReels,

    ]);
}


    public function view(
        Request $request,
        Post $reel
    ) {
        abort_unless(
            $reel->post_type === 'reel',
            404
        );

        abort_unless(
            $reel->created_at
                ->gte(now()->subHours(24)),
            404
        );

        abort_unless(
            $this->canSeeReel(
                $request->user()->id,
                $reel->user_id
            ),
            403
        );

        ReelView::firstOrCreate([
            'post_id' => $reel->id,
            'user_id' => $request->user()->id,
        ]);

        return response()->json([
            'success' => true,
        ]);
    }


        
    public function reaction(
    Request $request,
    Post $reel
) {
    $validated = $request->validate([
        'reaction' => [
            'required',
            'string',
            'max:50',
        ],
    ]);

    abort_unless(
        $this->canSeeReel(
            $request->user()->id,
            $reel->user_id
        ),
        403
    );

    $reaction = ReelReaction::updateOrCreate(
        [
            'post_id' =>
                $reel->id,

            'user_id' =>
                $request->user()->id,
        ],
        [
            'reaction' =>
                $validated['reaction'],
        ]
    );

    $reel->load('user');

   
    if (
        $reel->user &&
        $reel->user->id !== $request->user()->id &&
        !empty($reel->user->email)
    ) {

        Mail::to(
            $reel->user->email
        )->send(
            new ReelReactionMail(
                $reel,
                $request->user(),
                $validated['reaction']
            )
        );
    }

    return response()->json([
        'success' => true,
        'reaction' => $reaction,
    ]);
}


    public function message(
    Request $request,
    Post $reel
) {
    $validated = $request->validate([
        'message' => [
            'required',
            'string',
            'max:5000',
        ],

        'post_media_id' => [
            'nullable',
            'integer',
        ],
    ]);

    $user = $request->user();

    abort_unless(
        $this->canSeeReel(
            $user->id,
            $reel->user_id
        ),
        403
    );

    /*
    |--------------------------------------------------------------------------
    | Make sure the media belongs to this reel
    |--------------------------------------------------------------------------
    */

    $postMedia = null;

    if (!empty($validated['post_media_id'])) {

        $postMedia = PostMedia::where(
            'id',
            $validated['post_media_id']
        )
        ->where(
            'post_id',
            $reel->id
        )
        ->first();

        abort_unless(
            $postMedia,
            422
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Find or create chat
    |--------------------------------------------------------------------------
    */

    $userOne = min(
        $user->id,
        $reel->user_id
    );

    $userTwo = max(
        $user->id,
        $reel->user_id
    );

    $chat = Chat::firstOrCreate([
        'user_one_id' => $userOne,
        'user_two_id' => $userTwo,
    ]);

    /*
    |--------------------------------------------------------------------------
    | Create message
    |--------------------------------------------------------------------------
    */

    $messageId = DB::table('messages')->insertGetId([

        'chat_id' =>
            $chat->id,

        'sender_id' =>
            $user->id,

        'receiver_id' =>
            $reel->user_id,

        'message' =>
            $validated['message'],

        /*
        |--------------------------------------------------------------------------
        | Parent reel
        |--------------------------------------------------------------------------
        */

        'post_id' =>
            $reel->id,

        'post_media_id' =>
        $validated['post_media_id'] ?? null,

        'type' =>
            'reel',

        'created_at' =>
            now(),

        'updated_at' =>
            now(),
    ]);

    $reel->load('user');

    /*
    |--------------------------------------------------------------------------
    | Don't send an email when messaging own reel
    |--------------------------------------------------------------------------
    */

    if (
        $reel->user &&
        $reel->user->id !== $user->id &&
        !empty($reel->user->email)
    ) {
        Mail::to(
            $reel->user->email
        )->send(
            new ReelMessageMail(
                $reel,
                $user,
                $validated['message']
            )
        );
    }

    return response()->json([
        'success' => true,

        'message_id' =>
            $messageId,

        'chat_id' =>
            $chat->id,

        'post_id' =>
            $reel->id,

        'post_media_id' =>
            $postMedia?->id,
    ]);
}


    
private function formatReel(
    Post $reel,
    $viewer
) {
    return [
        'id' =>
            $reel->id,

        'reel_type' =>
            $reel->reel_type,

        'content' =>
            $reel->content,

        'visibility' =>
            $reel->visibility,

        'duration' =>
            $reel->reel_duration,

        'created_at' =>
            $reel->created_at,

        'expires_at' =>
            $reel->created_at
                ->copy()
                ->addHours(24),

        'media' =>
            $reel->media
                ->sortBy('order')
                ->values()
                ->map(function ($media) {

                    return [
                        'id' =>
                            $media->id,

                        'type' =>
                            $media->type,

                        // Cloudflare R2 media URL
                        'url' =>
                            \Storage::disk('r2')->url(
                                $media->path
                            ),

                        'order' =>
                            $media->order,
                    ];
                }),

        'views_count' =>
            $reel->reel_views_count ?? 0,

        'user_reaction' =>
            $reel->reelReactions()
                ->where(
                    'user_id',
                    $viewer->id
                )
                ->value('reaction'),
    ];
}


/*
|--------------------------------------------------------------------------
| CAN USER SEE REEL?
|--------------------------------------------------------------------------
*/

private function canSeeReel(
    int $viewerId,
    int $ownerId
): bool {

    if ($viewerId === $ownerId) {
        return true;
    }

    /*
    |--------------------------------------------------------------------------
    | CHECK PRIVATE CHAT RELATIONSHIP
    |--------------------------------------------------------------------------
    */

    return DB::table('chats')
        ->where(function ($query) use (
            $viewerId,
            $ownerId
        ) {
            $query
                ->where('user_one_id', $viewerId)
                ->where('user_two_id', $ownerId);
        })
        ->orWhere(function ($query) use (
            $viewerId,
            $ownerId
        ) {
            $query
                ->where('user_one_id', $ownerId)
                ->where('user_two_id', $viewerId);
        })
        ->exists();
}



    public function markViewed(Post $reel)
    {
        ReelView::firstOrCreate([
            'post_id' => $reel->id,
            'user_id' => auth()->id(),
        ]);

        return response()->json([
            'success' => true,
        ]);
    }

public function reactionUsers(
    Request $request,
    Post $reel
) {
    $users = $reel->reelReactions()
        ->with([
            'user:id,first_name,last_name'
        ])
        ->latest()
        ->get()
        ->filter(function ($reaction) {
            return $reaction->user !== null;
        })
        ->map(function ($reaction) {

            return [
                'id' =>
                    $reaction->user->id,

                'first_name' =>
                    $reaction->user->first_name,

                'last_name' =>
                    $reaction->user->last_name,

                'initial' =>
                    strtoupper(
                        substr(
                            $reaction->user->first_name ?? '',
                            0,
                            1
                        )
                    ),

                'reaction' =>
                    $reaction->reaction,

                'created_at' =>
                    $reaction->created_at,
            ];
        })
        ->values();

    return response()->json([
        'success' => true,
        'count' => $users->count(),
        'users' => $users,
    ]);
}

public function viewUsers(
    Request $request,
    Post $reel
) {
    $users = $reel->reelViews()
        ->with([
            'user:id,first_name,last_name'
        ])
        ->latest()
        ->get()
        ->filter(function ($view) {
            return $view->user !== null;
        })
        ->map(function ($view) {

            return [
                'id' =>
                    $view->user->id,

                'first_name' =>
                    $view->user->first_name,

                'last_name' =>
                    $view->user->last_name,

                'initial' =>
                    strtoupper(
                        substr(
                            $view->user->first_name ?? '',
                            0,
                            1
                        )
                    ),

                'viewed_at' =>
                    $view->created_at,
            ];
        })
        ->values();

    return response()->json([
        'success' => true,
        'count' => $users->count(),
        'users' => $users,
    ]);
}


public function deleteReel(Request $request, Post $reel)
{
    $user = $request->user();

    // Only the owner can delete the reel
    if ((int) $reel->user_id !== (int) $user->id) {
        return response()->json([
            'success' => false,
            'message' => 'You are not allowed to delete this reel.',
        ], 403);
    }

    // Make sure this is actually a reel
    if ($reel->post_type !== 'reel') {
        return response()->json([
            'success' => false,
            'message' => 'This post is not a reel.',
        ], 422);
    }

    try {

        /*
        |--------------------------------------------------------------------------
        | 1. Load reel media
        |--------------------------------------------------------------------------
        */

        $reel->load('media');

        /*
        |--------------------------------------------------------------------------
        | 2. Delete physical media files from Cloudflare R2
        |--------------------------------------------------------------------------
        */

        foreach ($reel->media as $media) {

            if ($media->path) {

                \Storage::disk('r2')->delete(
                    $media->path
                );
            }
        }

        /*
        |--------------------------------------------------------------------------
        | 3. Delete related records
        |--------------------------------------------------------------------------
        */

        $reel->reelViews()->delete();

        $reel->reelReactions()->delete();

        $reel->messages()->update([
            'post_id' => null,
            'post_media_id' => null,
        ]);

        $reel->media()->delete();

        /*
        |--------------------------------------------------------------------------
        | 4. Delete the reel itself
        |--------------------------------------------------------------------------
        */

        $reelId = $reel->id;

        $reel->delete();

        /*
        |--------------------------------------------------------------------------
        | 5. Return success
        |--------------------------------------------------------------------------
        */

        return response()->json([
            'success' => true,
            'message' => 'Reel deleted successfully.',
            'post_id' => $reelId,
        ]);

    } catch (\Throwable $e) {

        \Log::error(
            'REEL DELETE ERROR',
            [
                'post_id' => $reel->id,
                'user_id' => $user->id,
                'error' => $e->getMessage(),
            ]
        );

        return response()->json([
            'success' => false,
            'message' => 'Unable to delete reel.',
        ], 500);
    }
}



public function shareReel(Request $request, $chatId)
{
    try {

        if (!auth()->check()) {
            return response()->json([
                'status' => false,
                'message' => 'Unauthenticated.'
            ], 401);
        }

        $request->validate([
            'type' => 'required|in:text,image,video',
            'message' => 'nullable|string',
            'post_id' => 'required|exists:posts,id',
            'post_media_id' => 'nullable|integer',
        ]);

        $userId = auth()->id();

        $chat = Chat::findOrFail($chatId);

        $receiverId = null;

        /*
        |--------------------------------------------------------------------------
        | 1. Identify chat receiver
        |--------------------------------------------------------------------------
        */

        if (
            $chat->teacher_id &&
            $chat->student_id
        ) {

            if ((int) $chat->teacher_id === (int) $userId) {

                $receiverId = $chat->student_id;

            } elseif ((int) $chat->student_id === (int) $userId) {

                $receiverId = $chat->teacher_id;

            }

        }

        elseif (
            $chat->user_one_id &&
            $chat->user_two_id
        ) {

            if ((int) $chat->user_one_id === (int) $userId) {

                $receiverId = $chat->user_two_id;

            } elseif ((int) $chat->user_two_id === (int) $userId) {

                $receiverId = $chat->user_one_id;

            }

        }

        if (!$receiverId) {

            return response()->json([
                'status' => false,
                'message' => 'You are not a member of this chat.'
            ], 403);
        }

        /*
        |--------------------------------------------------------------------------
        | 2. Retrieve reel
        |--------------------------------------------------------------------------
        */

        $post = Post::with('media')
            ->findOrFail($request->post_id);

        if ($post->post_type !== 'reel') {

            return response()->json([
                'status' => false,
                'message' => 'This post is not a reel.'
            ], 422);
        }

        /*
        |--------------------------------------------------------------------------
        | 3. Share text content
        |--------------------------------------------------------------------------
        */

        if ($request->type === 'text') {

            if (!$post->content) {

                return response()->json([
                    'status' => false,
                    'message' => 'This reel has no text content.'
                ], 422);
            }

            $message = Message::create([

                'chat_id' => $chat->id,

                'sender_id' => $userId,

                'receiver_id' => $receiverId,

                'type' => 'text',

                'message' => $post->content,

                'file' => null,

                'post_id' => $post->id,

            ]);
        }

        /*
        |--------------------------------------------------------------------------
        | 4. Share image or video from Cloudflare R2
        |--------------------------------------------------------------------------
        */

        else {

            if (!$request->post_media_id) {

                return response()->json([
                    'status' => false,
                    'message' => 'Media ID is required.'
                ], 422);
            }

            $media = $post->media()
                ->where('id', $request->post_media_id)
                ->first();

            if (!$media) {

                return response()->json([
                    'status' => false,
                    'message' => 'Selected reel media was not found.'
                ], 404);
            }

            $mediaType =
                $media->type ??
                $media->media_type;

            if ($mediaType !== $request->type) {

                return response()->json([
                    'status' => false,
                    'message' => 'Selected media type does not match.'
                ], 422);
            }

            /*
            |--------------------------------------------------------------------------
            | Get original R2 object key
            |--------------------------------------------------------------------------
            */

            $sourcePath =
                $media->path ??
                $media->file ??
                $media->media_url;

            if (!$sourcePath) {

                return response()->json([
                    'status' => false,
                    'message' => 'Media file not found.'
                ], 404);
            }

            /*
            |--------------------------------------------------------------------------
            | R2 disk
            |--------------------------------------------------------------------------
            */

            $r2 = Storage::disk('r2');

            if (!$r2->exists($sourcePath)) {

                return response()->json([
                    'status' => false,
                    'message' => 'Original reel media file does not exist.'
                ], 404);
            }

            /*
            |--------------------------------------------------------------------------
            | Generate chat file path
            |--------------------------------------------------------------------------
            */

            $extension = pathinfo(
                $sourcePath,
                PATHINFO_EXTENSION
            );

            $chatFileName =
                'shared_reel_' .
                $post->id .
                '_' .
                $media->id .
                '_' .
                Str::random(10) .
                ($extension ? '.' . $extension : '');

            $chatPath =
                'chat_files/' .
                $chatFileName;

            /*
            |--------------------------------------------------------------------------
            | Copy media from R2 to R2 chat folder
            |--------------------------------------------------------------------------
            */

            $copied = $r2->copy(
                $sourcePath,
                $chatPath
            );

            if (!$copied) {

                throw new \RuntimeException(
                    'Unable to copy reel media to chat storage.'
                );
            }

            /*
            |--------------------------------------------------------------------------
            | Create chat message
            |--------------------------------------------------------------------------
            */

            $message = Message::create([

                'chat_id' => $chat->id,

                'sender_id' => $userId,

                'receiver_id' => $receiverId,

                'type' => $request->type,

                'message' => null,

                'file' => $chatPath,

                'file_name' => basename($sourcePath),

                'post_id' => $post->id,

            ]);
        }

        /*
        |--------------------------------------------------------------------------
        | 5. Increment reel share count
        |--------------------------------------------------------------------------
        */

        $post->increment('shares_count');

        /*
        |--------------------------------------------------------------------------
        | 6. Load message relationships
        |--------------------------------------------------------------------------
        */

        $message->load([
            'sender',
            'receiver'
        ]);

        /*
        |--------------------------------------------------------------------------
        | 7. Send email notification
        |--------------------------------------------------------------------------
        */

        if (
            $message->receiver &&
            $message->receiver->email
        ) {

            Mail::to(
                $message->receiver->email
            )->send(
                new NewMessageNotification(
                    $message
                )
            );
        }

        /*
        |--------------------------------------------------------------------------
        | 8. Return response
        |--------------------------------------------------------------------------
        */

        return response()->json([

            'status' => true,

            'message' => $message,

            'shares_count' =>
                $post->fresh()->shares_count,

        ], 201);

    } catch (\Throwable $e) {

        \Log::error('shareReel error', [

            'error' =>
                $e->getMessage(),

            'chat_id' =>
                $chatId,

            'user_id' =>
                auth()->id(),

        ]);

        return response()->json([

            'status' => false,

            'message' =>
                'Unable to share reel.',

            'error' =>
                $e->getMessage(),

        ], 500);
    }
}



public function destroyMedia(Post $reel, PostMedia $media)
{
    try {

        $user = auth()->user();

        /*
        |--------------------------------------------------------------------------
        | 1. Verify reel ownership
        |--------------------------------------------------------------------------
        */

        if ((int) $reel->user_id !== (int) $user->id) {
            return response()->json([
                'status' => false,
                'message' => 'You can only delete your own reel.'
            ], 403);
        }

        /*
        |--------------------------------------------------------------------------
        | 2. Verify media belongs to reel
        |--------------------------------------------------------------------------
        */

        if ((int) $media->post_id !== (int) $reel->id) {
            return response()->json([
                'status' => false,
                'message' => 'This media does not belong to this reel.'
            ], 404);
        }

        /*
        |--------------------------------------------------------------------------
        | 3. Delete media from Cloudflare R2
        |--------------------------------------------------------------------------
        */

        if ($media->path) {

            Storage::disk('r2')->delete(
                $media->path
            );
        }

        /*
        |--------------------------------------------------------------------------
        | 4. Delete media database record
        |--------------------------------------------------------------------------
        */

        $mediaId = $media->id;
        $reelId = $reel->id;

        $media->delete();

        /*
        |--------------------------------------------------------------------------
        | 5. Check remaining media
        |--------------------------------------------------------------------------
        */

        $remainingMedia = $reel->media()->exists();

        $hasContent =
            is_string($reel->content) &&
            trim($reel->content) !== '';

        /*
        |--------------------------------------------------------------------------
        | 6. Delete reel if empty
        |--------------------------------------------------------------------------
        */

        if (!$remainingMedia && !$hasContent) {

            $reel->delete();

            return response()->json([
                'status' => true,
                'message' => 'Media deleted and reel removed.',
                'reel_deleted' => true,
                'reel_id' => $reelId,
                'media_id' => $mediaId,
            ]);
        }

        /*
        |--------------------------------------------------------------------------
        | 7. Return success
        |--------------------------------------------------------------------------
        */

        return response()->json([
            'status' => true,
            'message' => 'Media deleted successfully.',
            'reel_deleted' => false,
            'reel_id' => $reelId,
            'media_id' => $mediaId,
        ]);

    } catch (\Throwable $e) {

        \Log::error('DELETE REEL MEDIA ERROR', [
            'reel_id' => $reel->id ?? null,
            'media_id' => $media->id ?? null,
            'error' => $e->getMessage(),
        ]);

        return response()->json([
            'status' => false,
            'message' => 'Failed to delete media.',
            'error' => $e->getMessage(),
        ], 500);
    }
}


public function indexReel()
{
    $userId = auth()->id();

    $viewedReelIds = PostView::where('user_id', $userId)
        ->pluck('post_id')
        ->toArray();

    $reels = Post::query()
        ->where('post_type', 'reel')
        ->whereNull('advertisement_id')

        ->with([
            'user:id,first_name,last_name,image,role',
            'media',
            'originalPost.user:id,first_name,last_name,image,role',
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

        ->map(function ($reel) use ($viewedReelIds) {

            $isRepost = !is_null($reel->original_post_id);

            $baseReel = $isRepost
                ? $reel->rootOriginal()
                : $reel;

            if (!$baseReel) {
                return null;
            }

            /*
             * Get only video media from the actual/base reel.
             */
            $videoMedia = $baseReel->media
                ->where('type', 'video')
                ->values();

            /*
             * Skip this record if the base reel has no video.
             */
            if ($videoMedia->isEmpty()) {
                return null;
            }

            $viewed = in_array(
                $baseReel->id,
                $viewedReelIds
            );

            return [
                'id' => $reel->id,

                'post_type' => 'reel',

                'reel_type' => $baseReel->reel_type,

                'is_advertisement' => false,

                'advertisement_id' => null,

                'viewed' => $viewed,

                'is_repost' => $isRepost,

                'original_post_id' => $reel->original_post_id,

                'reposted_by' => $isRepost
                    ? [
                        'id' => $reel->user?->id,

                        'name' => trim(
                            ($reel->user?->first_name ?? '') .
                            ' ' .
                            ($reel->user?->last_name ?? '')
                        ),
                    ]
                    : null,

                'content' => $baseReel->content,

                'duration' => $baseReel->reel_duration,

                /*
                |--------------------------------------------------------------------------
                | R2 video media
                |--------------------------------------------------------------------------
                */

                'media' => $videoMedia
                    ->map(function ($m) {
                        return [
                            'id' => $m->id,

                            'type' => $m->type,

                            'url' => \Storage::disk('r2')->url(
                                $m->path
                            ),

                            'order' => $m->order,
                        ];
                    })
                    ->values(),

                'user' => $baseReel->user
                    ? [
                        'id' => $baseReel->user->id,

                        'name' => trim(
                            $baseReel->user->first_name .
                            ' ' .
                            $baseReel->user->last_name
                        ),

                        'role' =>
                            $baseReel->user->role ?? null,

                        'image' =>
                            $baseReel->user->image ?? null,
                    ]
                    : null,

                /*
                 * Time the reel/repost was created.
                 */
                'created_at' =>
                    $reel->created_at?->toISOString(),

                /*
                 * Original reel creation time.
                 */
                'original_created_at' =>
                    $baseReel->created_at?->toISOString(),

                /*
                 * 24 hours from the reel creation.
                 */
                'expires_at' => $reel->created_at
                    ?->copy()
                    ->addHours(24)
                    ->toISOString(),

                'reactions_count' =>
                    $baseReel->reactions_count ?? 0,

                'comments_count' =>
                    $baseReel->comments_count ?? 0,

                'shares_count' =>
                    $baseReel->shares_count ?? 0,

                'reposts_count' =>
                    $baseReel->reposts_count ?? 0,
            ];
        })

        ->filter()
        ->values();

    return response()->json([
        'status' => true,
        'reels' => $reels,
        'reels_count' => $reels->count(),
    ]);
}

public function nextReel(Request $request, Post $reel)
{
    $userId = auth()->id();

    if ($reel->post_type !== 'reel') {
        return response()->json([
            'status' => false,
            'message' => 'The selected post is not a reel.',
        ], 404);
    }

    $showAdvertisement = $request->boolean(
        'show_advertisement',
        false
    );

    /*
    |--------------------------------------------------------------------------
    | Advertisement
    |--------------------------------------------------------------------------
    */

    if ($showAdvertisement) {

        $advertisement =
            $this->getRandomAdvertisement($userId);

        if ($advertisement) {

            $formattedAdvertisement =
                $this->formatAdvertisementPost(
                    $advertisement
                );

            if ($formattedAdvertisement) {

                return response()->json([
                    'status' => true,

                    'type' => 'advertisement',

                    'video' =>
                        $formattedAdvertisement,

                    'all_viewed' => false,
                ]);
            }
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Find next reel index
    |--------------------------------------------------------------------------
    */ 

    $nextReel = Post::where(
        'post_type',
        'reel'
    )

        ->whereNull('advertisement_id')

        ->whereHas('media', function ($q) {
            $q->where('type', 'video');
        })

        ->where(
            'id',
            '>',
            $reel->id
        )

        ->whereDoesntHave(
            'views',
            function ($q) use ($userId) {

                $q->where(
                    'user_id',
                    $userId
                );
            }
        )

        ->orderBy(
            'id',
            'asc'
        )

        ->with([
            'user:id,first_name,last_name,role,image',
            'media',
        ])

        ->withCount([
            'reactions',
            'comments',
            'shares',
            'reposts',
        ])

        ->first();

    /*
    |--------------------------------------------------------------------------
    | No more reels
    |--------------------------------------------------------------------------
    */

    if (!$nextReel) {

        return response()->json([
            'status' => true,

            'type' => 'reel',

            'video' => null,

            'all_viewed' => true,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Return next reel
    |--------------------------------------------------------------------------
    */

    return response()->json([
        'status' => true,

        'type' => 'reel',

        'video' =>
            $this->formatReelPost(
                $nextReel,
                $userId
            ),

        'all_viewed' => false,
    ]);
}

private function formatReelPost(
    Post $post,
    $userId = null
) {
    $video = $post->media
        ->where('type', 'video')
        ->first();

    $viewed = false;

    if (
        $userId &&
        $post->post_type === 'reel' &&
        is_null($post->advertisement_id)
    ) {
        $viewed = $post->views()
            ->where(
                'user_id',
                $userId
            )
            ->exists();
    }

    return [
        'id' => $post->id,

        'post_type' => 'reel',

        'reel_type' =>
            $post->reel_type,

        'is_advertisement' => false,

        'advertisement_id' => null,

        'viewed' => $viewed,

        'content' =>
            $post->content,

        'duration' =>
            $post->reel_duration,

        'created_at' =>
            $post->created_at?->diffForHumans(),

        'expires_at' =>
            $post->created_at
                ?->copy()
                ->addHours(24),

        'video' => $video
            ? [
                'id' => $video->id,

                'type' => 'video',

                'url' => \Storage::disk('r2')->url(
                    $video->path
                ),

                'order' =>
                    $video->order,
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

                    'order' =>
                        $video->order,
                ],
            ]
            : [],

        'user' => $post->user
            ? [
                'id' =>
                    $post->user->id,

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

        'reactions_count' =>
            $post->reactions()->count(),

        'comments_count' =>
            $post->comments()->count(),

        'shares_count' =>
            $post->shares()->count(),

        'reposts_count' =>
            $post->reposts()->count(),
    ];
}

public function previousReel(Post $reel)
{
    $userId = auth()->id();

    if ($reel->post_type !== 'reel') {
        return response()->json([
            'status' => false,
            'message' => 'The selected post is not a reel.',
        ], 404);
    }

    $baseQuery = Post::where(
        'post_type',
        'reel'
    )

        ->whereNull('advertisement_id')

        ->whereHas('media', function ($q) {
            $q->where('type', 'video');
        });

    /*
    |--------------------------------------------------------------------------
    | Previous reel
    |--------------------------------------------------------------------------
    */

    $previousReel = (clone $baseQuery)

        ->where(
            'id',
            '<',
            $reel->id
        )

        ->orderBy(
            'id',
            'desc'
        )

        ->with([
            'user:id,first_name,last_name,role,image',
            'media',
        ])

        ->withCount([
            'reactions',
            'comments',
            'shares',
            'reposts',
        ])

        ->first();

    /*
    |--------------------------------------------------------------------------
    | Loop to the last reel
    |--------------------------------------------------------------------------
    */

    if (!$previousReel) {

        $previousReel = (clone $baseQuery)

            ->where(
                'id',
                '>',
                $reel->id
            )

            ->orderBy(
                'id',
                'desc'
            )

            ->with([
                'user:id,first_name,last_name,role,image',
                'media',
            ])

            ->withCount([
                'reactions',
                'comments',
                'shares',
                'reposts',
            ])

            ->first();
    }

    if (!$previousReel) {

        return response()->json([
            'status' => false,

            'type' => 'reel',

            'video' => null,
        ], 404);
    }

    return response()->json([
        'status' => true,

        'type' => 'reel',

        'video' =>
            $this->formatReelPost(
                $previousReel,
                $userId
            ),
    ]);
}


public function resetReelViews()
{
    $userId = auth()->id();

    PostView::where(
        'user_id',
        $userId
    )

        ->whereHas('post', function ($q) {

            $q->where(
                'post_type',
                'reel'
            )

            ->whereNull(
                'advertisement_id'
            )

            ->whereHas(
                'media',
                function ($media) {

                    $media->where(
                        'type',
                        'video'
                    );
                }
            );
        })

        ->delete();

    return response()->json([
        'status' => true,

        'message' =>
            'Reel views reset successfully.',
    ]);
}

public function viewedid(
    Request $request,
    Post $reel
) {
    if ($reel->post_type !== 'reel') {

        return response()->json([
            'status' => false,

            'message' =>
                'Only reels can be viewed through this endpoint.',
        ], 422);
    }

    if ($reel->advertisement_id !== null) {

        return response()->json([
            'status' => false,

            'message' =>
                'Advertisements cannot be recorded as reels.',
        ], 422);
    }

    $user = $request->user();

    $view = PostView::firstOrCreate([
        'post_id' => $reel->id,

        'user_id' => $user->id,
    ]);

    return response()->json([
        'status' => true,

        'message' =>
            'Reel view recorded.',

        'viewed' => true,

        'post_id' =>
            $reel->id,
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

    $media = $post->media
        ->map(function ($m) {

            return [
                'id' => $m->id,

                'type' => $m->type,

                'url' => \Storage::disk('r2')->url(
                    $m->path
                ),
            ];
        })
        ->values();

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
            $media->firstWhere(
                'type',
                'video'
            ),

        'user' => $post->user
            ? [
                'id' =>
                    $post->user->id,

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
 public function fromCommunityMessages(Request $request)
{
    $request->validate([
        'message_ids' => [
            'required',
            'array',
            'min:1',
        ],

        'message_ids.*' => [
            'required',
            'integer',
            'exists:community_messages,id',
        ],

        'media_descriptions' => [
            'nullable',
            'array',
        ],

        'media_descriptions.*' => [
            'nullable',
            'string',
            'max:700',
        ],
    ]);

    $user = $request->user();

    $messages = CommunityMessage::with([
        'approvals',
        'community',
    ])
        ->whereIn('id', $request->message_ids)
        ->orderBy('id')
        ->get();

    if ($messages->isEmpty()) {
        return response()->json([
            'message' => 'No community message was found.',
        ], 422);
    }

    $mediaMessages = $messages->filter(function ($message) {
        return in_array(
            $message->type,
            ['image', 'video'],
            true
        );
    });

    $textMessages = $messages->filter(function ($message) {
        return $message->type === 'text';
    });

    if (
        $mediaMessages->isEmpty() &&
        $textMessages->isEmpty()
    ) {
        return response()->json([
            'message' => 'This message type cannot be added to a Reel.',
        ], 422);
    }

    /*
    |--------------------------------------------------------------------------
    | Prepare text content
    |--------------------------------------------------------------------------
    */

    $textParts = [];

    foreach ($textMessages as $message) {

        $text = $message->message;

        if (
            $message->approvals &&
            $message->approvals->count()
        ) {
            $latestApproval = $message->approvals->last();

            $text =
                $latestApproval->admin_response
                ?: $message->message;
        }

        if (
            $text &&
            trim($text) !== ''
        ) {
            $textParts[] = trim($text);
        }
    }

    $content = !empty($textParts)
        ? implode("\n\n", $textParts)
        : null;

    /*
    |--------------------------------------------------------------------------
    | Determine Reel type
    |--------------------------------------------------------------------------
    */

    $hasImages = $mediaMessages->contains(
        fn ($message) =>
            $message->type === 'image'
    );

    $hasVideos = $mediaMessages->contains(
        fn ($message) =>
            $message->type === 'video'
    );

    if ($hasImages && $hasVideos) {
        $reelType = 'mixed';
    } elseif ($hasVideos) {
        $reelType = 'video';
    } elseif ($hasImages) {
        $reelType = 'image';
    } else {
        $reelType = 'text';
    }

    /*
    |--------------------------------------------------------------------------
    | R2 and temporary file tracking
    |--------------------------------------------------------------------------
    */

    $r2 = \Storage::disk('r2');

    $uploadedPaths = [];

    $temporaryFiles = [];

    /*
    |--------------------------------------------------------------------------
    | Cleanup helper
    |--------------------------------------------------------------------------
    */

    $cleanup = function () use (
        &$uploadedPaths,
        &$temporaryFiles,
        $r2
    ) {

        foreach ($uploadedPaths as $path) {
            try {
                $r2->delete($path);
            } catch (\Throwable $e) {
                report($e);
            }
        }

        foreach ($temporaryFiles as $file) {
            if (
                is_string($file) &&
                file_exists($file)
            ) {
                @unlink($file);
            }
        }
    };

    DB::beginTransaction();

    try {

        /*
        |--------------------------------------------------------------------------
        | Create Reel post
        |--------------------------------------------------------------------------
        */

        $post = Post::create([
            'user_id' =>
                $user->id,

            'post_type' =>
                'reel',

            'reel_type' =>
                $reelType,

            'content' =>
                $content,

            'visibility' =>
                'friends',

            'is_new_home' =>
                0,

            'is_new_video' =>
                1,

            'reel_duration' =>
                0,
        ]);

        $totalDuration = 0;

        $order = 0;

        /*
        |--------------------------------------------------------------------------
        | Process community media
        |--------------------------------------------------------------------------
        */

        foreach ($mediaMessages as $message) {

            if (!$message->file) {
                continue;
            }

            $sourcePath = $message->file;

            /*
            |--------------------------------------------------------------------------
            | Find source disk
            |--------------------------------------------------------------------------
            |
            | Supports existing community files on public disk
            | and newer files stored in R2.
            |
            */

            if ($r2->exists($sourcePath)) {

                $sourceDisk = 'r2';

            } elseif (
                \Storage::disk('public')
                    ->exists($sourcePath)
            ) {

                $sourceDisk = 'public';

            } else {

                continue;
            }

            /*
            |--------------------------------------------------------------------------
            | IMAGE
            |--------------------------------------------------------------------------
            */

            if ($message->type === 'image') {

                $extension =
                    pathinfo(
                        $sourcePath,
                        PATHINFO_EXTENSION
                    ) ?: 'jpg';

                $newPath =
                    'posts/reels/images/' .
                    'forwarded_' .
                    Str::uuid() .
                    '.' .
                    $extension;

                /*
                |--------------------------------------------------------------------------
                | Copy image to R2
                |--------------------------------------------------------------------------
                */

                if ($sourceDisk === 'r2') {

                    $r2->copy(
                        $sourcePath,
                        $newPath
                    );

                } else {

                    $stream = \Storage::disk('public')
                        ->readStream($sourcePath);

                    if (!$stream) {
                        continue;
                    }

                    try {

                        $r2->writeStream(
                            $newPath,
                            $stream
                        );

                    } finally {

                        if (is_resource($stream)) {
                            fclose($stream);
                        }
                    }
                }

                $uploadedPaths[] = $newPath;

                /*
                |--------------------------------------------------------------------------
                | Save image media
                |--------------------------------------------------------------------------
                */

                $postMedia = $post->media()->create([
                    'type' =>
                        'image',

                    'path' =>
                        $newPath,

                    'order' =>
                        $order++,
                ]);

                /*
                |--------------------------------------------------------------------------
                | Image description
                |--------------------------------------------------------------------------
                */

                $description = $request->input(
                    "media_descriptions.{$message->id}"
                );

                if ($description === null) {
                    $description = $message->message;
                }

                if (
                    $description &&
                    trim($description) !== ''
                ) {
                    $postMedia
                        ->description()
                        ->create([
                            'type' =>
                                'image',

                            'content' =>
                                trim($description),
                        ]);
                }

                $totalDuration += 30;

                continue;
            }

            /*
            |--------------------------------------------------------------------------
            | VIDEO
            |--------------------------------------------------------------------------
            */

            if ($message->type === 'video') {

                /*
                |--------------------------------------------------------------------------
                | Download video temporarily for ffprobe
                |--------------------------------------------------------------------------
                |
                | FFprobe needs a local physical file.
                | R2 object keys cannot be passed directly to it.
                |
                */

                $temporaryVideo = tempnam(
                    sys_get_temp_dir(),
                    'community_reel_'
                );

                if (!$temporaryVideo) {
                    throw new \RuntimeException(
                        'Unable to create temporary video file.'
                    );
                }

                $temporaryFiles[] = $temporaryVideo;

                $videoStream = \Storage::disk($sourceDisk)
                    ->readStream($sourcePath);

                if (!$videoStream) {
                    continue;
                }

                $localFile = fopen(
                    $temporaryVideo,
                    'wb'
                );

                if (!$localFile) {

                    if (is_resource($videoStream)) {
                        fclose($videoStream);
                    }

                    throw new \RuntimeException(
                        'Unable to open temporary video file.'
                    );
                }

                try {

                    $copied = stream_copy_to_stream(
                        $videoStream,
                        $localFile
                    );

                    if ($copied === false) {
                        throw new \RuntimeException(
                            'Unable to download the forwarded video.'
                        );
                    }

                } finally {

                    if (is_resource($videoStream)) {
                        fclose($videoStream);
                    }

                    if (is_resource($localFile)) {
                        fclose($localFile);
                    }
                }

                /*
                |--------------------------------------------------------------------------
                | Determine video duration
                |--------------------------------------------------------------------------
                */

                $durationCommand =
                    new \Symfony\Component\Process\Process([
                        'ffprobe',
                        '-v',
                        'error',
                        '-show_entries',
                        'format=duration',
                        '-of',
                        'default=noprint_wrappers=1:nokey=1',
                        $temporaryVideo,
                    ]);

                $durationCommand->setTimeout(60);

                try {

                    $durationCommand->mustRun();

                    $videoDuration = (float) trim(
                        $durationCommand->getOutput()
                    );

                } catch (\Throwable $e) {

                    DB::rollBack();

                    $cleanup();

                    return response()->json([
                        'message' =>
                            'Unable to determine the forwarded video duration.',
                    ], 422);
                }

                if ($videoDuration <= 0) {

                    DB::rollBack();

                    $cleanup();

                    return response()->json([
                        'message' =>
                            'The forwarded video has an invalid duration.',
                    ], 422);
                }

                if ($videoDuration > 90) {

                    DB::rollBack();

                    $cleanup();

                    return response()->json([
                        'message' =>
                            'The forwarded video is longer than 90 seconds and cannot be added directly to a Reel.',
                    ], 422);
                }

                /*
                |--------------------------------------------------------------------------
                | Upload video to R2
                |--------------------------------------------------------------------------
                */

                $extension =
                    pathinfo(
                        $sourcePath,
                        PATHINFO_EXTENSION
                    ) ?: 'mp4';

                $newPath =
                    'posts/reels/videos/' .
                    'forwarded_' .
                    Str::uuid() .
                    '.' .
                    $extension;

                $uploadStream = fopen(
                    $temporaryVideo,
                    'rb'
                );

                if (!$uploadStream) {
                    throw new \RuntimeException(
                        'Unable to read temporary video file.'
                    );
                }

                try {

                    $r2->writeStream(
                        $newPath,
                        $uploadStream
                    );

                } finally {

                    if (is_resource($uploadStream)) {
                        fclose($uploadStream);
                    }
                }

                $uploadedPaths[] = $newPath;

                /*
                |--------------------------------------------------------------------------
                | Save video media
                |--------------------------------------------------------------------------
                */

                $postMedia = $post->media()->create([
                    'type' =>
                        'video',

                    'path' =>
                        $newPath,

                    'order' =>
                        $order++,
                ]);

                /*
                |--------------------------------------------------------------------------
                | Video description
                |--------------------------------------------------------------------------
                */

                $description = $request->input(
                    "media_descriptions.{$message->id}"
                );

                if ($description === null) {
                    $description = $message->message;
                }

                if (
                    $description &&
                    trim($description) !== ''
                ) {
                    $postMedia
                        ->description()
                        ->create([
                            'type' =>
                                'video',

                            'content' =>
                                trim($description),
                        ]);
                }

                $totalDuration += $videoDuration;
            }
        }

        /*
        |--------------------------------------------------------------------------
        | Validate text Reel
        |--------------------------------------------------------------------------
        */

        if (
            $reelType === 'text' &&
            !$content
        ) {

            DB::rollBack();

            $cleanup();

            return response()->json([
                'message' =>
                    'The selected message has no Reel content.',
            ], 422);
        }

        /*
        |--------------------------------------------------------------------------
        | Update Reel duration
        |--------------------------------------------------------------------------
        */

        $post->update([
            'reel_duration' =>
                (int) ceil($totalDuration),
        ]);

        /*
        |--------------------------------------------------------------------------
        | Load Reel relationships
        |--------------------------------------------------------------------------
        */

        $post->load([
            'user',
            'media',
        ]);

        DB::commit();

        /*
        |--------------------------------------------------------------------------
        | Remove temporary local files
        |--------------------------------------------------------------------------
        */

        foreach ($temporaryFiles as $file) {

            if (file_exists($file)) {
                @unlink($file);
            }
        }

        return response()->json([
            'success' =>
                true,

            'message' =>
                'Added to your Reel status.',

            'post' =>
                $post,

            'reel' =>
                $post,

        ], 201);

    } catch (\Throwable $e) {

        DB::rollBack();

        $cleanup();

        report($e);

        return response()->json([
            'message' =>
                'Unable to add this message to your Reel.',

            'error' =>
                config('app.debug')
                    ? $e->getMessage()
                    : null,

        ], 500);
    }
}
public function fromMessages(Request $request)
{
    $request->validate([
        'message_ids' => [
            'required',
            'array',
            'min:1',
        ],

        'message_ids.*' => [
            'required',
            'integer',
            'exists:messages,id',
        ],

        'media_descriptions' => [
            'nullable',
            'array',
        ],

        'media_descriptions.*' => [
            'nullable',
            'string',
            'max:700',
        ],
    ]);

    $user = $request->user();

    /*
    |--------------------------------------------------------------------------
    | Get normal chat messages
    |--------------------------------------------------------------------------
    */

    $messages = Message::whereIn(
        'id',
        $request->message_ids
    )
        ->orderBy('id')
        ->get();

    if ($messages->isEmpty()) {
        return response()->json([
            'message' => 'No message was found.',
        ], 422);
    }

    /*
    |--------------------------------------------------------------------------
    | Separate media and text messages
    |--------------------------------------------------------------------------
    */

    $mediaMessages = $messages->filter(function ($message) {
        return in_array(
            $message->type,
            ['image', 'video'],
            true
        );
    });

    $textMessages = $messages->filter(function ($message) {
        return $message->type === 'text';
    });

    if (
        $mediaMessages->isEmpty() &&
        $textMessages->isEmpty()
    ) {
        return response()->json([
            'message' =>
                'This message type cannot be added to a Reel.',
        ], 422);
    }

    /*
    |--------------------------------------------------------------------------
    | Build Reel text content
    |--------------------------------------------------------------------------
    */

    $textParts = [];

    foreach ($textMessages as $message) {

        $text = $message->message;

        if (
            $text &&
            trim($text) !== ''
        ) {
            $textParts[] = trim($text);
        }
    }

    $content = !empty($textParts)
        ? implode("\n\n", $textParts)
        : null;

    /*
    |--------------------------------------------------------------------------
    | Determine Reel type
    |--------------------------------------------------------------------------
    */

    $hasImages = $mediaMessages->contains(
        fn ($message) =>
            $message->type === 'image'
    );

    $hasVideos = $mediaMessages->contains(
        fn ($message) =>
            $message->type === 'video'
    );

    if ($hasImages && $hasVideos) {
        $reelType = 'mixed';
    } elseif ($hasVideos) {
        $reelType = 'video';
    } elseif ($hasImages) {
        $reelType = 'image';
    } else {
        $reelType = 'text';
    }

    /*
    |--------------------------------------------------------------------------
    | R2 and cleanup tracking
    |--------------------------------------------------------------------------
    */

    $r2 = \Storage::disk('r2');

    $uploadedPaths = [];

    $temporaryFiles = [];

    $cleanup = function () use (
        &$uploadedPaths,
        &$temporaryFiles,
        $r2
    ) {

        foreach ($uploadedPaths as $path) {
            try {
                $r2->delete($path);
            } catch (\Throwable $e) {
                report($e);
            }
        }

        foreach ($temporaryFiles as $file) {
            if (
                is_string($file) &&
                file_exists($file)
            ) {
                @unlink($file);
            }
        }
    };

    DB::beginTransaction();

    try {

        /*
        |--------------------------------------------------------------------------
        | Create Reel Post
        |--------------------------------------------------------------------------
        */

        $post = Post::create([
            'user_id' =>
                $user->id,

            'post_type' =>
                'reel',

            'reel_type' =>
                $reelType,

            'content' =>
                $content,

            'visibility' =>
                'friends',

            'is_new_home' =>
                0,

            'is_new_video' =>
                1,

            'reel_duration' =>
                0,
        ]);

        $totalDuration = 0;

        $order = 0;

        /*
        |--------------------------------------------------------------------------
        | Add media to Reel
        |--------------------------------------------------------------------------
        */

        foreach ($mediaMessages as $message) {

            if (!$message->file) {
                continue;
            }

            $sourcePath = $message->file;

            /*
            |--------------------------------------------------------------------------
            | Detect source storage disk
            |--------------------------------------------------------------------------
            |
            | New files may be in R2.
            | Older files may still be in public storage.
            |
            */

            if ($r2->exists($sourcePath)) {

                $sourceDisk = 'r2';

            } elseif (
                \Storage::disk('public')
                    ->exists($sourcePath)
            ) {

                $sourceDisk = 'public';

            } else {

                continue;
            }

            /*
            |--------------------------------------------------------------------------
            | IMAGE
            |--------------------------------------------------------------------------
            */

            if ($message->type === 'image') {

                $extension =
                    pathinfo(
                        $sourcePath,
                        PATHINFO_EXTENSION
                    ) ?: 'jpg';

                $newPath =
                    'posts/reels/images/' .
                    'forwarded_' .
                    Str::uuid() .
                    '.' .
                    $extension;

                /*
                |--------------------------------------------------------------------------
                | Copy image to R2
                |--------------------------------------------------------------------------
                */

                if ($sourceDisk === 'r2') {

                    $r2->copy(
                        $sourcePath,
                        $newPath
                    );

                } else {

                    $stream = \Storage::disk('public')
                        ->readStream($sourcePath);

                    if (!$stream) {
                        continue;
                    }

                    try {

                        $r2->writeStream(
                            $newPath,
                            $stream
                        );

                    } finally {

                        if (is_resource($stream)) {
                            fclose($stream);
                        }
                    }
                }

                $uploadedPaths[] = $newPath;

                /*
                |--------------------------------------------------------------------------
                | Save image media 'r2'
                |--------------------------------------------------------------------------
                */

                $postMedia = $post->media()->create([
                    'type' =>
                        'image',

                    'path' =>
                        $newPath,

                    'order' =>
                        $order++,
                ]);

                /*
                |--------------------------------------------------------------------------
                | Image description
                |--------------------------------------------------------------------------
                */

                $description = $request->input(
                    "media_descriptions.{$message->id}"
                );

                if ($description === null) {
                    $description = $message->message;
                }

                if (
                    $description &&
                    trim($description) !== ''
                ) {
                    $postMedia
                        ->description()
                        ->create([
                            'type' =>
                                'image',

                            'content' =>
                                trim($description),
                        ]);
                }

                /*
                |--------------------------------------------------------------------------
                | Images display for 30 seconds
                |--------------------------------------------------------------------------
                */

                $totalDuration += 30;

                continue;
            }

            /*
            |--------------------------------------------------------------------------
            | VIDEO
            |--------------------------------------------------------------------------
            */

            if ($message->type === 'video') {

                /*
                |--------------------------------------------------------------------------
                | Download video temporarily for ffprobe
                |--------------------------------------------------------------------------
                */

                $temporaryVideo = tempnam(
                    sys_get_temp_dir(),
                    'chat_reel_'
                );

                if (!$temporaryVideo) {
                    throw new \RuntimeException(
                        'Unable to create temporary video file.'
                    );
                }

                $temporaryFiles[] = $temporaryVideo;

                $videoStream = \Storage::disk($sourceDisk)
                    ->readStream($sourcePath);

                if (!$videoStream) {
                    continue;
                }

                $localFile = fopen(
                    $temporaryVideo,
                    'wb'
                );

                if (!$localFile) {

                    if (is_resource($videoStream)) {
                        fclose($videoStream);
                    }

                    throw new \RuntimeException(
                        'Unable to open temporary video file.'
                    );
                }

                try {

                    $copied = stream_copy_to_stream(
                        $videoStream,
                        $localFile
                    );

                    if ($copied === false) {
                        throw new \RuntimeException(
                            'Unable to download the message video.'
                        );
                    }

                } finally {

                    if (is_resource($videoStream)) {
                        fclose($videoStream);
                    }

                    if (is_resource($localFile)) {
                        fclose($localFile);
                    }
                }

                /*
                |--------------------------------------------------------------------------
                | Get video duration
                |--------------------------------------------------------------------------
                */

                $durationCommand =
                    new \Symfony\Component\Process\Process([
                        'ffprobe',
                        '-v',
                        'error',
                        '-show_entries',
                        'format=duration',
                        '-of',
                        'default=noprint_wrappers=1:nokey=1',
                        $temporaryVideo,
                    ]);

                $durationCommand->setTimeout(60);

                try {

                    $durationCommand->mustRun();

                    $videoDuration = (float) trim(
                        $durationCommand->getOutput()
                    );

                } catch (\Throwable $e) {

                    DB::rollBack();

                    $cleanup();

                    return response()->json([
                        'message' =>
                            'Unable to determine the message video duration.',
                    ], 422);
                }

                if ($videoDuration <= 0) {

                    DB::rollBack();

                    $cleanup();

                    return response()->json([
                        'message' =>
                            'The message video has an invalid duration.',
                    ], 422);
                }

                /*
                |--------------------------------------------------------------------------
                | Reel videos cannot exceed 90 seconds
                |--------------------------------------------------------------------------
                */

                if ($videoDuration > 90) {

                    DB::rollBack();

                    $cleanup();

                    return response()->json([
                        'message' =>
                            'The selected video is longer than 90 seconds and cannot be added directly to a Reel.',
                    ], 422);
                }

                /*
                |--------------------------------------------------------------------------
                | Upload video to R2
                |--------------------------------------------------------------------------
                */

                $extension =
                    pathinfo(
                        $sourcePath,
                        PATHINFO_EXTENSION
                    ) ?: 'mp4';

                $newPath =
                    'posts/reels/videos/' .
                    'forwarded_' .
                    Str::uuid() .
                    '.' .
                    $extension;

                $uploadStream = fopen(
                    $temporaryVideo,
                    'rb'
                );

                if (!$uploadStream) {
                    throw new \RuntimeException(
                        'Unable to read temporary video file.'
                    );
                }

                try {

                    $r2->writeStream(
                        $newPath,
                        $uploadStream
                    );

                } finally {

                    if (is_resource($uploadStream)) {
                        fclose($uploadStream);
                    }
                }

                $uploadedPaths[] = $newPath;

                /*
                |--------------------------------------------------------------------------
                | Save video media
                |--------------------------------------------------------------------------
                */

                $postMedia = $post->media()->create([
                    'type' =>
                        'video',

                    'path' =>
                        $newPath,

                    'order' =>
                        $order++,
                ]);

                /*
                |--------------------------------------------------------------------------
                | Video description
                |--------------------------------------------------------------------------
                */

                $description = $request->input(
                    "media_descriptions.{$message->id}"
                );

                if ($description === null) {
                    $description = $message->message;
                }

                if (
                    $description &&
                    trim($description) !== ''
                ) {
                    $postMedia
                        ->description()
                        ->create([
                            'type' =>
                                'video',

                            'content' =>
                                trim($description),
                        ]);
                }

                $totalDuration += $videoDuration;
            }
        }

        /*
        |--------------------------------------------------------------------------
        | Make sure Reel actually contains content
        |--------------------------------------------------------------------------
        */

        if (
            $reelType === 'text' &&
            !$content
        ) {

            DB::rollBack();

            $cleanup();

            return response()->json([
                'message' =>
                    'The selected message has no Reel content.',
            ], 422);
        }

        /*
        |--------------------------------------------------------------------------
        | Update total Reel duration
        |--------------------------------------------------------------------------
        */

        $post->update([
            'reel_duration' =>
                (int) ceil($totalDuration),
        ]);

        /*
        |--------------------------------------------------------------------------
        | Load response data
        |--------------------------------------------------------------------------
        */

        $post->load([
            'user',
            'media',
        ]);

        DB::commit();

        /*
        |--------------------------------------------------------------------------
        | Delete temporary local files
        |--------------------------------------------------------------------------
        */

        foreach ($temporaryFiles as $file) {
            if (file_exists($file)) {
                @unlink($file);
            }
        }

        return response()->json([
            'success' =>
                true,

            'message' =>
                'Added to your Reel status.',

            'post' =>
                $post,

            'reel' =>
                $post,

        ], 201);

    } catch (\Throwable $e) {

        DB::rollBack();

        $cleanup();

        report($e);

        return response()->json([
            'message' =>
                'Unable to add this message to your Reel.',

            'error' =>
                config('app.debug')
                    ? $e->getMessage()
                    : null,

        ], 500);
    }
}
}