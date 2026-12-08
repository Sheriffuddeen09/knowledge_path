<?php

namespace App\Http\Controllers;

use App\Models\Post;
use App\Models\Media;
use Agence104\LiveKit\WebhookReceiver;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class LiveKitWebhookController extends Controller
{
    public function __invoke(Request $request)
    {
        try {

            $body = $request->getContent();
            $authorization = $request->header('Authorization');

            Log::info('LIVEKIT WEBHOOK RECEIVED', [
                'authorization_exists' => !empty($authorization),
                'body_length' => strlen($body),
            ]);

            $receiver = new WebhookReceiver(
                config('services.livekit.api_key'),
                config('services.livekit.api_secret')
            );

            $event = $receiver->receive(
                $body,
                $authorization
            );

            $eventName = $event->getEvent();

            Log::info('LIVEKIT WEBHOOK EVENT', [
                'event' => $eventName,
            ]);

            /*
            |--------------------------------------------------------------------------
            | Recording finished
            |--------------------------------------------------------------------------
            */

            if ($eventName !== 'egress_ended') {
                return response()->json([
                    'success' => true,
                ]);
            }

            $egressInfo = $event->getEgressInfo();

            if (!$egressInfo) {

                Log::warning('LIVEKIT EGRESS INFO MISSING');

                return response()->json([
                    'success' => true,
                ]);
            }

            $egressId = $egressInfo->getEgressId();
            $status = $egressInfo->getStatus();

            Log::info('LIVEKIT EGRESS ENDED', [
                'egress_id' => $egressId,
                'status' => $status,
            ]);

            /*
            |--------------------------------------------------------------------------
            | Find the Post
            |--------------------------------------------------------------------------
            */

            $post = Post::where(
                'live_egress_id',
                $egressId
            )->first();

            if (!$post) {

                Log::warning(
                    'LIVE POST NOT FOUND FOR EGRESS',
                    [
                        'egress_id' => $egressId,
                    ]
                );

                return response()->json([
                    'success' => true,
                ]);
            }

            /*
            |--------------------------------------------------------------------------
            | Make sure recording completed successfully
            |--------------------------------------------------------------------------
            */

            if (
                $status !==
                \Livekit\EgressStatus::EGRESS_COMPLETE
            ) {

                Log::error(
                    'LIVEKIT RECORDING FAILED',
                    [
                        'post_id' => $post->id,
                        'egress_id' => $egressId,
                        'status' => $status,
                        'error' => $egressInfo->getError(),
                    ]
                );

                return response()->json([
                    'success' => true,
                ]);
            }

            /*
            |--------------------------------------------------------------------------
            | Get final file
            |--------------------------------------------------------------------------
            */

            $files = $egressInfo->getFileResults();

            if (!$files || count($files) === 0) {

                Log::error(
                    'LIVEKIT RECORDING COMPLETED WITHOUT FILE',
                    [
                        'post_id' => $post->id,
                        'egress_id' => $egressId,
                    ]
                );

                return response()->json([
                    'success' => true,
                ]);
            }

            $file = $files[0];

            $location = $file->getLocation();
            $filename = $file->getFilename();

            Log::info(
                'LIVEKIT RECORDING FILE',
                [
                    'post_id' => $post->id,
                    'egress_id' => $egressId,
                    'location' => $location,
                    'filename' => $filename,
                ]
            );

            /*
            |--------------------------------------------------------------------------
            | IMPORTANT
            |--------------------------------------------------------------------------
            |
            | LiveKit uploaded the MP4 to S3.
            |
            | Your React application normally expects:
            |
            | /storage/live-recordings/file.mp4
            |
            | Therefore copy the completed S3 file into Laravel's
            | public storage.
            |
            */

            $s3Disk = Storage::disk('s3');
            $publicDisk = Storage::disk('public');

            /*
            |--------------------------------------------------------------------------
            | Check that the file exists in S3
            |--------------------------------------------------------------------------
            */

            if (!$s3Disk->exists($filename)) {

                Log::error(
                    'LIVEKIT FILE NOT FOUND IN S3',
                    [
                        'post_id' => $post->id,
                        'egress_id' => $egressId,
                        'filename' => $filename,
                        'location' => $location,
                    ]
                );

                return response()->json([
                    'success' => true,
                ]);
            }

            /*
            |--------------------------------------------------------------------------
            | Local Laravel path
            |--------------------------------------------------------------------------
            */

            $localPath = $filename;

            /*
            |--------------------------------------------------------------------------
            | Copy S3 file to Laravel public storage
            |--------------------------------------------------------------------------
            */

            $stream = $s3Disk->readStream($filename);

            if (!$stream) {

                Log::error(
                    'UNABLE TO READ LIVEKIT S3 FILE',
                    [
                        'post_id' => $post->id,
                        'filename' => $filename,
                    ]
                );

                return response()->json([
                    'success' => true,
                ]);
            }

            $saved = $publicDisk->put(
                $localPath,
                $stream
            );

            if (is_resource($stream)) {
                fclose($stream);
            }

            if (!$saved) {

                Log::error(
                    'FAILED TO COPY LIVEKIT VIDEO TO PUBLIC STORAGE',
                    [
                        'post_id' => $post->id,
                        'filename' => $filename,
                        'local_path' => $localPath,
                    ]
                );

                return response()->json([
                    'success' => true,
                ]);
            }

            /*
            |--------------------------------------------------------------------------
            | Verify Laravel file exists
            |--------------------------------------------------------------------------
            */

            if (!$publicDisk->exists($localPath)) {

                Log::error(
                    'VIDEO COPY REPORTED SUCCESS BUT FILE DOES NOT EXIST',
                    [
                        'post_id' => $post->id,
                        'local_path' => $localPath,
                    ]
                );

                return response()->json([
                    'success' => true,
                ]);
            }

            /*
            |--------------------------------------------------------------------------
            | Update Post
            |--------------------------------------------------------------------------
            */

            $post->update([
                'live_recording_path' => $localPath,
                'is_live' => false,
                'live_status' => 'ended',
                'live_viewers_count' => 0,
            ]);

            /*
            |--------------------------------------------------------------------------
            | Create replay Media
            |--------------------------------------------------------------------------
            */

            $existingVideo = $post->media()
                ->where('type', 'video')
                ->first();

            if (!$existingVideo) {

                $existingVideo = $post->media()->create([
                    'type' => 'video',
                    'path' => $localPath,
                ]);

                Log::info(
                    'LIVE REPLAY MEDIA CREATED',
                    [
                        'post_id' => $post->id,
                        'media_id' => $existingVideo->id,
                        'path' => $localPath,
                    ]
                );

            } else {

                $existingVideo->update([
                    'path' => $localPath,
                ]);

                Log::info(
                    'LIVE REPLAY MEDIA UPDATED',
                    [
                        'post_id' => $post->id,
                        'media_id' => $existingVideo->id,
                        'path' => $localPath,
                    ]
                );
            }

            /*
            |--------------------------------------------------------------------------
            | Broadcast replay ready
            |--------------------------------------------------------------------------
            */

            try {

                broadcast(
                    new \App\Events\LiveReplayReady(
                        $post->id,
                        $localPath
                    )
                );

            } catch (\Throwable $broadcastError) {

                Log::warning(
                    'LIVE REPLAY BROADCAST FAILED',
                    [
                        'post_id' => $post->id,
                        'error' => $broadcastError->getMessage(),
                    ]
                );
            }

            Log::info(
                'LIVE SUCCESSFULLY CONVERTED TO REPLAY',
                [
                    'post_id' => $post->id,
                    'egress_id' => $egressId,
                    's3_filename' => $filename,
                    'local_path' => $localPath,
                ]
            );

            return response()->json([
                'success' => true,
            ]);

        } catch (\Throwable $e) {

            Log::error(
                'LIVEKIT WEBHOOK ERROR',
                [
                    'error' => $e->getMessage(),
                    'file' => $e->getFile(),
                    'line' => $e->getLine(),
                    'trace' => $e->getTraceAsString(),
                ]
            );

            return response()->json([
                'message' => 'Webhook processing failed.',
            ], 500);
        }
    }
}