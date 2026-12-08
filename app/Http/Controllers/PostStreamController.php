<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Post;
use Illuminate\Support\Facades\Storage;

class PostStreamController extends Controller
{
    public function stream(Request $request, $postId)
    {
        $post = Post::with('media')->findOrFail($postId);

        $media = $post->media->firstWhere('type', 'video');

        if (!$media) {
            abort(404, 'No video found for this post');
        }

        $filePath = $media->path;

        if (!$filePath) {
            abort(404, 'Video file not found');
        }

        /*
        |--------------------------------------------------------------------------
        | Determine storage disk
        |--------------------------------------------------------------------------
        */

        $disk = null;

        if (Storage::disk('r2')->exists($filePath)) {
            $disk = Storage::disk('r2');
        } elseif (Storage::disk('public')->exists($filePath)) {
            $disk = Storage::disk('public');
        }

        if (!$disk) {
            abort(404, 'Video file not found');
        }

        /*
        |--------------------------------------------------------------------------
        | Get file information
        |--------------------------------------------------------------------------
        */

        $size = $disk->size($filePath);

        $mimeType = $disk->mimeType($filePath)
            ?: 'video/mp4';

        $start = 0;
        $end = $size - 1;

        /*
        |--------------------------------------------------------------------------
        | Handle HTTP Range request
        |--------------------------------------------------------------------------
        */

        if ($request->headers->has('Range')) {

            if (!preg_match(
                '/bytes=(\d*)-(\d*)/',
                $request->header('Range'),
                $matches
            )) {
                return response('', 416, [
                    'Content-Range' => "bytes */{$size}",
                ]);
            }

            $rangeStart = $matches[1];
            $rangeEnd = $matches[2];

            if ($rangeStart === '' && $rangeEnd === '') {
                return response('', 416, [
                    'Content-Range' => "bytes */{$size}",
                ]);
            }

            // Suffix range: bytes=-500
            if ($rangeStart === '') {

                $suffixLength = (int) $rangeEnd;

                if ($suffixLength <= 0) {
                    return response('', 416, [
                        'Content-Range' => "bytes */{$size}",
                    ]);
                }

                $start = max(0, $size - $suffixLength);

            } else {

                $start = (int) $rangeStart;

                if ($rangeEnd !== '') {
                    $end = (int) $rangeEnd;
                }
            }

            if (
                $start >= $size ||
                $start < 0 ||
                $end < $start
            ) {
                return response('', 416, [
                    'Content-Range' => "bytes */{$size}",
                ]);
            }

            $end = min($end, $size - 1);
        }

        $length = $end - $start + 1;

        /*
        |--------------------------------------------------------------------------
        | Stream video
        |--------------------------------------------------------------------------
        */

        $headers = [
            'Content-Type' => $mimeType,
            'Content-Length' => $length,
            'Accept-Ranges' => 'bytes',
            'Content-Range' => "bytes {$start}-{$end}/{$size}",
            'Cache-Control' => 'private, no-store',
        ];

        return response()->stream(function () use (
            $disk,
            $filePath,
            $start,
            $length
        ) {

            $stream = $disk->readStream($filePath);

            if (!$stream) {
                return;
            }

            // Move to requested byte position
            if ($start > 0) {
                fseek($stream, $start);
            }

            $remaining = $length;
            $bufferSize = 8192;

            while (
                !feof($stream) &&
                $remaining > 0
            ) {

                $readLength = min(
                    $bufferSize,
                    $remaining
                );

                $data = fread(
                    $stream,
                    $readLength
                );

                if ($data === false || $data === '') {
                    break;
                }

                echo $data;

                $remaining -= strlen($data);

                if (ob_get_level()) {
                    ob_flush();
                }

                flush();
            }

            fclose($stream);

        }, $request->headers->has('Range') ? 206 : 200, $headers);
    }
}
