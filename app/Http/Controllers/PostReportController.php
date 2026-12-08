<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\PostReport;
use App\Models\Notification;
use App\Mail\PostReportedMail;
use App\Mail\PostReporterConfirmationMail;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

class PostReportController extends Controller
{
    /*
    |--------------------------------------------------------------------------
    | Submit post report
    |--------------------------------------------------------------------------
    */

    public function store(Request $request)
    {
        $request->validate([
            'post_id' => 'required|exists:posts,id',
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

        $report = PostReport::updateOrCreate(
            [
                'post_id' => $request->post_id,
                'reporter_id' => $authId,
            ],
            [
                'reported_user_id' => $request->reported_user_id,
                'reason' => $request->reason,
                'details' => $request->details,
            ]
        );

        $report->load([
            'reportedUser',
            'reporter',
        ]);

        // Send email to reported user
        Mail::to($report->reportedUser->email)
            ->send(new PostReportedMail($report));

        // Send confirmation email to reporter
        Mail::to($report->reporter->email)
            ->send(new PostReporterConfirmationMail($report));

        // Create notification
        $reporter = auth()->user();

        Notification::create([
            'user_id' => $request->reported_user_id,
            'type' => 'post_reported',

            'data' => json_encode([
                'post_id' => $request->post_id,
                'reporter_id' => $authId,

                'reporter_name' => trim(
                    $reporter->first_name . ' ' .
                    $reporter->last_name
                ),
            ]),

            'redirect_url' => "/post/report/{$request->post_id}",

            'read' => false,
        ]);

        return response()->json([
            'message' => 'Report submitted successfully.',
            'report' => $report,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Get report for a specific post
    |--------------------------------------------------------------------------
    */

    public function getPostReport($postId)
    {
        $report = PostReport::where('post_id', $postId)
            ->with([
                'reporter:id,first_name,last_name,email',
                'post:id,content',
                'post.postMedia',
            ])
            ->first();

        if (!$report) {
            return response()->json([
                'message' => 'Report not found.'
            ], 404);
        }

        // Convert post media paths into usable URLs
        $media = $report->post?->postMedia
            ->map(function ($item) {

                $filePath = $item->file_path
                    ?? $item->media_path
                    ?? $item->path
                    ?? null;

                $fileUrl = null;

                if ($filePath) {

                    // Check R2 first
                    if (
                        Storage::disk('r2')->exists($filePath)
                    ) {
                        $fileUrl = Storage::disk('r2')->url(
                            $filePath
                        );
                    }

                    // Fall back to public storage
                    elseif (
                        Storage::disk('public')->exists($filePath)
                    ) {
                        $fileUrl = Storage::disk('public')->url(
                            $filePath
                        );
                    }
                }

                return array_merge(
                    $item->toArray(),
                    [
                        'file_url' => $fileUrl,
                    ]
                );

            })
            ->values();

        return response()->json([
            'report_id' => $report->id,

            'post_id' => $report->post_id,

            'reporter' => [
                'id' => $report->reporter->id,

                'name' => trim(
                    $report->reporter->first_name . ' ' .
                    $report->reporter->last_name
                ),

                'email' => $report->reporter->email,
            ],

            'reason' => $report->reason,

            'details' => $report->details,

            'created_at' => $report->created_at
                ->toDateTimeString(),

            'post' => [
                'id' => $report->post?->id,

                'content' => $report->post?->content,

                'media' => $media,
            ],
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Get all post reports
    |--------------------------------------------------------------------------
    */

    public function index()
    {
        return PostReport::with([
            'post',
            'reporter:id,first_name,last_name,email',
            'reportedUser:id,first_name,last_name,email',
        ])
            ->latest()
            ->get();
    }
}
