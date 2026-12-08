<?php

namespace App\Http\Controllers;

use App\Models\Post;
use Agence104\LiveKit\AccessToken;
use Agence104\LiveKit\AccessTokenOptions;
use Agence104\LiveKit\EncodedOutputs;
use Agence104\LiveKit\EgressServiceClient;
use Agence104\LiveKit\VideoGrant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Livekit\EncodedFileOutput;
use Livekit\EncodedFileType;
use Agence104\LiveKit\RoomServiceClient;


class LiveVideoController extends Controller
{


public function viewerToken(Post $post)
{
    $user = auth()->user();

    if (
        !$post->is_live ||
        $post->live_status !== 'live'
    ) {
        return response()->json([
            'success' => false,
            'message' => 'This live stream is no longer active.',
        ], 404);
    }

    $identity = 'viewer_' . $user->id . '_' . Str::random(10);

    try {

        $tokenOptions = (new AccessTokenOptions())
            ->setIdentity($identity);

        $videoGrant = (new VideoGrant())
            ->setRoomJoin()
            ->setRoomName($post->live_room_name)
            ->setCanSubscribe(true)
            ->setCanPublish(false);

        $token = (new AccessToken(
            config('services.livekit.api_key'),
            config('services.livekit.api_secret')
        ))
            ->init($tokenOptions)
            ->setGrant($videoGrant)
            ->toJwt();

        return response()->json([
            'success' => true,
            'token' => $token,
            'server_url' => config('services.livekit.ws_url'),
            'room_name' => $post->live_room_name,
            'identity' => $identity,
        ]);

    } catch (\Throwable $e) {

        Log::error('LiveKit viewer token failed', [
            'post_id' => $post->id,
            'user_id' => $user->id,
            'error' => $e->getMessage(),
            'file' => $e->getFile(),
            'line' => $e->getLine(),
        ]);

        return response()->json([
            'success' => false,
            'message' => 'Unable to connect to live video.',
        ], 500);
    }
}

    
    public function start(Request $request)
{
    $request->validate([
        'content' => 'nullable|string|max:700',
    ]);

    $user = $request->user();

    /* startRecording
    |--------------------------------------------------------------------------
    | Check for an existing database live
    |--------------------------------------------------------------------------
    */

    $existingLive = Post::where('user_id', $user->id)
        ->where('is_live', true)
        ->where('live_status', 'live')
        ->latest('id')
        ->first();

    if ($existingLive) {

        $liveKitRoomIsActive = false;
        $broadcasterIsConnected = false;

        /*
        |--------------------------------------------------------------------------
        | Check whether the LiveKit room actually still exists
        |--------------------------------------------------------------------------
        */

        try {

            $roomClient = new RoomServiceClient(
                config('services.livekit.url'),
                config('services.livekit.api_key'),
                config('services.livekit.api_secret')
            );

            /*
             * listRooms() accepts room names, so we only check
             * the room belonging to this database record.
             */
            $rooms = $roomClient->listRooms([
                $existingLive->live_room_name,
            ]);

            if (!empty($rooms)) {

                $liveKitRoomIsActive = true;

                /*
                |--------------------------------------------------------------------------
                | Check whether the original broadcaster is still connected
                |--------------------------------------------------------------------------
                */

                try {

                    $participants = $roomClient->listParticipants(
                        $existingLive->live_room_name
                    );

                    foreach ($participants as $participant) {

                        /*
                         * agence104 returns ParticipantInfo objects.
                         */
                        if (
                            method_exists($participant, 'getIdentity') &&
                            $participant->getIdentity() ===
                                $existingLive->live_broadcaster_identity
                        ) {
                            $broadcasterIsConnected = true;
                            break;
                        }

                        /*
                         * Fallback in case the SDK returns an array-like object.
                         */
                        if (
                            is_array($participant) &&
                            (($participant['identity'] ?? null) ===
                                $existingLive->live_broadcaster_identity)
                        ) {
                            $broadcasterIsConnected = true;
                            break;
                        }
                    }

                } catch (\Throwable $participantError) {

                    Log::warning(
                        'Unable to check LiveKit participants',
                        [
                            'post_id' => $existingLive->id,
                            'room_name' => $existingLive->live_room_name,
                            'error' => $participantError->getMessage(),
                        ]
                    );
                }
            }

        } catch (\Throwable $roomError) {

            /*
             * If LiveKit cannot be queried, do NOT automatically
             * create another live. Keep the existing DB protection.
             */
            Log::warning(
                'Unable to check LiveKit room for existing live',
                [
                    'post_id' => $existingLive->id,
                    'room_name' => $existingLive->live_room_name,
                    'error' => $roomError->getMessage(),
                ]
            );

            return response()->json([
                'success' => false,
                'message' => 'Unable to verify your existing live session. Please try again.',
                'post' => $existingLive->load([
                    'user:id,first_name,last_name,image',
                ]),
            ], 503);
        }

        /*
        |--------------------------------------------------------------------------
        | Existing DB record is stale
        |--------------------------------------------------------------------------
        |
        | The database says LIVE, but LiveKit has no broadcaster.
        |
        */

        if (!$broadcasterIsConnected) {

            Log::info(
                'Cleaning up stale live session before starting a new one',
                [
                    'post_id' => $existingLive->id,
                    'user_id' => $user->id,
                    'room_name' => $existingLive->live_room_name,
                    'room_exists' => $liveKitRoomIsActive,
                    'broadcaster_identity' =>
                        $existingLive->live_broadcaster_identity,
                ]
            );

            /*
             * If an old room still exists but the broadcaster
             * is gone, delete the room as well.
             */
            if ($liveKitRoomIsActive) {

                try {

                    $roomClient->deleteRoom(
                        $existingLive->live_room_name
                    );

                } catch (\Throwable $deleteRoomError) {

                    Log::warning(
                        'Unable to delete stale LiveKit room',
                        [
                            'post_id' => $existingLive->id,
                            'room_name' =>
                                $existingLive->live_room_name,
                            'error' =>
                                $deleteRoomError->getMessage(),
                        ]
                    );
                }
            }

            /*
             * Mark the old post as ended.
             */
            $existingLive->update([
                'is_live' => false,
                'live_status' => 'ended',
                'live_ended_at' => now(),
            ]);

            $existingLive->refresh();

        } else {

            /*
             |--------------------------------------------------------------------------
             | Broadcaster is genuinely still connected
             |--------------------------------------------------------------------------
             */

            return response()->json([
                'success' => false,
                'message' => 'You already have an active live session.',
                'post' => $existingLive->load([
                    'user:id,first_name,last_name,image',
                ]),
            ], 422);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Create a new LiveKit room
    |--------------------------------------------------------------------------
    */

    $roomName = 'live_' . $user->id . '_' . Str::uuid();

    $identity = 'user_' . $user->id . '_' . Str::random(8);

    try {
 

        $post = Post::create([
            'user_id' => $user->id,

            'content' => $request->input('content'),

            'post_type' => 'post',

            'is_live' => true,
            'live_status' => 'live',

            'live_room_name' => $roomName,

            'live_broadcaster_identity' => $identity,

            'live_started_at' => now(),

            'live_ended_at' => null,

            'live_viewers_count' => 0,

            'live_egress_id' => null,

            'live_recording_path' => null,
        ]);

        /*
        |--------------------------------------------------------------------------
        | Create broadcaster token
        |--------------------------------------------------------------------------
        */

        $tokenOptions = (new AccessTokenOptions())
            ->setIdentity($identity);

        $videoGrant = (new VideoGrant())
            ->setRoomJoin()
            ->setRoomName($roomName)
            ->setCanPublish()
            ->setCanSubscribe();

        $token = (new AccessToken(
            config('services.livekit.api_key'),
            config('services.livekit.api_secret')
        ))
            ->init($tokenOptions)
            ->setGrant($videoGrant)
            ->toJwt();

        /*
        |--------------------------------------------------------------------------
        | Return live information
        |--------------------------------------------------------------------------
        */

        return response()->json([
            'success' => true,

            'message' => 'Live session created.',

            'post' => $post->fresh()->load([
                'user:id,first_name,last_name,image',
            ]),

            'live' => [
                'room_name' => $roomName,

                'token' => $token,

                'server_url' => config('services.livekit.ws_url'),

                'identity' => $identity,
            ],
        ], 201);

    } catch (\Throwable $e) {

        /*
        |--------------------------------------------------------------------------
        | Remove database post if Live creation fails
        |--------------------------------------------------------------------------
        */

        if (isset($post) && $post) {
            $post->delete();
        }

        Log::error(
            'LiveKit live start failed',
            [
                'user_id' => $user->id,
                'error' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]
        );

        return response()->json([
            'success' => false,
            'message' => 'Unable to start live session.',
            'error' => $e->getMessage(),
        ], 500);
    }
}

 
    public function startRecording(Request $request, Post $post)
    {
        $user = $request->user();
 

        if ((int) $post->user_id !== (int) $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'You are not allowed to record this live.',
            ], 403);
        }

        if (
            !$post->is_live ||
            $post->live_status !== 'live'
        ) {
            return response()->json([
                'success' => false,
                'message' => 'This live session is no longer active.',
            ], 422);
        }
 
        if (!empty($post->live_egress_id)) {
            return response()->json([
                'success' => true,
                'message' => 'Live recording is already running.',
                'egress_id' => $post->live_egress_id,
                'recording_path' => $post->live_recording_path,
            ]);
        }

        try {

            $egressClient = new EgressServiceClient(
                config('services.livekit.url'),
                config('services.livekit.api_key'),
                config('services.livekit.api_secret')
            );

            $filename = 'live-recordings/'
                . $post->id
                . '-'
                . time()
                . '.mp4';

            $fileOutput = new EncodedFileOutput([
                'file_type' => EncodedFileType::MP4,

                'filepath' => $filename,

                's3' => new \Livekit\S3Upload([
                    'access_key' => config('filesystems.disks.s3.key'),

                    'secret' => config('filesystems.disks.s3.secret'),

                    'region' => config('filesystems.disks.s3.region'),

                    'bucket' => config('filesystems.disks.s3.bucket'),
                ]),
            ]);
 
            $outputs = (new EncodedOutputs())
                ->setFile($fileOutput);
 

            $egress = $egressClient->startParticipantEgress(
                $post->live_room_name,
                $post->live_broadcaster_identity,
                $outputs
            );
 

            $post->update([
                'live_egress_id' => $egress->getEgressId(),

                'live_recording_path' => $filename,
            ]);

            return response()->json([
                'success' => true,

                'message' => 'Live recording started.',

                'egress_id' => $egress->getEgressId(),

                'recording_path' => $filename,
            ]);

        } catch (\Throwable $e) {

            Log::error('LiveKit Egress failed to start', [
                'post_id' => $post->id,

                'user_id' => $user->id,

                'room_name' => $post->live_room_name,

                'identity' => $post->live_broadcaster_identity,

                'error' => $e->getMessage(),

                'file' => $e->getFile(),

                'line' => $e->getLine(),
            ]);

            return response()->json([
                'success' => false,

                'message' => 'Unable to start live recording.',

                'error' => $e->getMessage(),
            ], 500);
        }
    }

 public function end(Request $request, Post $post)
{
    $user = $request->user();

    if ((int) $post->user_id !== (int) $user->id) {
        return response()->json([
            'success' => false,
            'message' => 'You are not allowed to end this live.',
        ], 403);
    }

    if (
        !$post->is_live &&
        $post->live_status === 'ended'
    ) {
        return response()->json([
            'success' => true,
            'message' => 'Live session has already ended.',
            'post' => $post->fresh()->load([
                'user:id,first_name,last_name,image',
            ]),
        ]);
    }

    try {
 

        if (!empty($post->live_egress_id)) {

            $egressClient = new EgressServiceClient(
                config('services.livekit.url'),
                config('services.livekit.api_key'),
                config('services.livekit.api_secret')
            );

            try {

                $egressClient->stopEgress(
                    $post->live_egress_id
                );

            } catch (\Throwable $egressError) {

                Log::warning(
                    'Unable to stop LiveKit Egress',
                    [
                        'post_id' => $post->id,
                        'egress_id' => $post->live_egress_id,
                        'error' => $egressError->getMessage(),
                    ]
                );
            }
        }
 

        $post->update([
            'is_live' => false,
            'live_status' => 'ended',
            'live_ended_at' => now(),
        ]);

        $post->refresh();
 

        return response()->json([
            'success' => true,
            'message' => 'Live session ended.',
            'recording_processing' => !empty($post->live_egress_id),
            'post' => $post->load([
                'user:id,first_name,last_name,image',
            ]),
        ]);

    } catch (\Throwable $e) {

        Log::error(
            'LiveKit live end failed',
            [
                'post_id' => $post->id,
                'user_id' => $user->id,
                'egress_id' => $post->live_egress_id,
                'error' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]
        );

        return response()->json([
            'success' => false,
            'message' => 'Unable to end live session.',
        ], 500);
    }
}


public function replay(Post $post)
{
    $post->load([
        'user:id,first_name,last_name,image',
        'media',
    ]);

    $video = $post->media()
        ->where('type', 'video')
        ->latest('id')
        ->first();

    return response()->json([
        'success' => true,
        'ready' => !empty($video),
        'processing' => $post->live_egress_id && !$video,
        'post' => $post,
        'video' => $video,
    ]);
}
 

public function updateDescription(Request $request, Post $post)
{
    $user = $request->user();

    if ((int) $post->user_id !== (int) $user->id) {
        return response()->json([
            'success' => false,
            'message' => 'You are not allowed to edit this live description.',
        ], 403);
    }

    $data = $request->validate([
        'content' => ['nullable', 'string', 'max:700'],
    ]);

    $post->update([
        'content' => $data['content'] ?? null,
    ]);

    return response()->json([
        'success' => true,
        'message' => 'Description updated.',
        'post' => $post->fresh()->load([
            'user:id,first_name,last_name,image',
        ]),
    ]);
}
}