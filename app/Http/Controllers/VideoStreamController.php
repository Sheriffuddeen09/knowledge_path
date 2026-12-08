<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Video;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class VideoStreamController extends Controller
{
    public function stream(Request $request, Video $video)
    {
        $path = $video->video_path;

        if (!$path) {
            abort(404, 'Video file not found');
        }

        // Prefer R2, then fall back to public storage.
        if (Storage::disk('r2')->exists($path)) {
            $diskName = 'r2';
        } elseif (Storage::disk('public')->exists($path)) {
            $diskName = 'public';
        } else {
            abort(404, 'Video file not found');
        }

        $disk = Storage::disk($diskName);

        $size = $disk->size($path);

        if ($size <= 0) {
            abort(404, 'Video file is empty');
        }

        $start = 0;
        $end = $size - 1;

        $range = $request->header('Range');

        if ($range) {
            // Only support a single byte range.
            if (!preg_match('/^bytes=(\d*)-(\d*)$/', trim($range), $matches)) {
                return response('', 416, [
                    'Content-Range' => "bytes */{$size}",
                    'Accept-Ranges' => 'bytes',
                ]);
            }

            $rangeStart = $matches[1];
            $rangeEnd = $matches[2];

            // Suffix range: bytes=-500
            if ($rangeStart === '') {
                $suffixLength = (int) $rangeEnd;

                if ($suffixLength <= 0) {
                    return response('', 416, [
                        'Content-Range' => "bytes */{$size}",
                        'Accept-Ranges' => 'bytes',
                    ]);
                }

                $start = max(0, $size - $suffixLength);
            } else {
                $start = (int) $rangeStart;

                if ($rangeEnd !== '') {
                    $end = (int) $rangeEnd;
                }
            }

            if ($start >= $size || $start > $end) {
                return response('', 416, [
                    'Content-Range' => "bytes */{$size}",
                    'Accept-Ranges' => 'bytes',
                ]);
            }

            $end = min($end, $size - 1);
        }

        $length = $end - $start + 1;

        $headers = [
            'Content-Type' => 'video/mp4',
            'Content-Length' => $length,
            'Accept-Ranges' => 'bytes',
            'Cache-Control' => 'private, no-cache',
        ];

        if ($range) {
            $headers['Content-Range'] = "bytes {$start}-{$end}/{$size}";
        }

        return new StreamedResponse(function () use (
            $diskName,
            $path,
            $start,
            $length
        ) {
            if ($diskName === 'r2') {
                // Use the S3-compatible Range request.
                $client = Storage::disk('r2')->getClient();

                $response = $client->getObject([
                    'Bucket' => config('filesystems.disks.r2.bucket'),
                    'Key' => $path,
                    'Range' => "bytes={$start}-" . ($start + $length - 1),
                ]);

                $body = $response['Body'];

                while (!$body->eof()) {
                    echo $body->read(8192);
                    flush();
                }

                $body->close();

                return;
            }

            // Local public storage.
            $stream = Storage::disk('public')->readStream($path);

            if (!$stream) {
                return;
            }

            fseek($stream, $start);

            $remaining = $length;

            while ($remaining > 0 && !feof($stream)) {
                $chunk = fread($stream, min(8192, $remaining));

                if ($chunk === false || $chunk === '') {
                    break;
                }

                echo $chunk;
                flush();

                $remaining -= strlen($chunk);
            }

            fclose($stream);

        }, $range ? 206 : 200, $headers);
    }
}
