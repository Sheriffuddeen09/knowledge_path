<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\CommentReport;
use App\Models\PostComment;
use App\Models\Notification;
use App\Mail\CommentReportedMail;
use App\Mail\CommentReporterConfirmationMail;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

class CommentReportController extends Controller
{
    /*
    |--------------------------------------------------------------------------
    | Submit comment report
    |--------------------------------------------------------------------------
    */

    public function store(Request $request)
    {
        $request->validate([
            'comment_id' => 'required|exists:post_comments,id',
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

        // Get comment
        $comment = PostComment::with('post')
            ->findOrFail($request->comment_id);

        // Ensure reported user owns the comment
        if ((int) $comment->user_id !== (int) $request->reported_user_id) {
            return response()->json([
                'message' => 'The reported user does not own this comment.'
            ], 422);
        }

        // Save or update report
        $report = CommentReport::updateOrCreate(
            [
                'comment_id' => $request->comment_id,
                'reporter_id' => $authId,
            ],
            [
                'reported_user_id' => $request->reported_user_id,
                'reason' => $request->reason,
                'details' => $request->details,
            ]
        );

        $report->load([
            'reporter',
            'reportedUser',
            'comment',
        ]);

        // Send email to reported user
        Mail::to($report->reportedUser->email)
            ->send(new CommentReportedMail($report));

        // Send confirmation to reporter
        Mail::to($report->reporter->email)
            ->send(new CommentReporterConfirmationMail($report));

        // Comment owner
        $recipientId = $comment->user_id;

        // Create notification
        Notification::updateOrCreate(
            [
                'user_id' => $recipientId,
                'type' => 'comment_reported',
                'parent_id' => $comment->parent_id,
            ],
            [
                'data' => json_encode([
                    'comment_id' => $request->comment_id,
                    'reporter_id' => $authId,
                    'parent_id' => $comment->parent_id,
                ]),

                'redirect_url' => "/post/{$comment->post_id}#comments",

                'read' => false,
            ]
        );

        return response()->json([
            'message' => 'Report submitted successfully.',
            'report' => $report,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Get report for a specific comment
    |--------------------------------------------------------------------------
    */

    public function getCommentReport($commentId)
    {
        $report = CommentReport::where(
            'comment_id',
            $commentId
        )
            ->with([
                'reporter:id,first_name,last_name,email',
                'comment:id,post_id,body,image,parent_id',
            ])
            ->first();

        if (!$report) {
            return response()->json([
                'message' => 'Report not found.'
            ], 404);
        }

        $commentImageUrl = null;

        if ($report->comment?->image) {

            $imagePath = $report->comment->image;

            // Check R2 first
            if (
                Storage::disk('r2')->exists($imagePath)
            ) {
                $commentImageUrl = Storage::disk('r2')->url(
                    $imagePath
                );
            }

            // Fall back to public storage
            elseif (
                Storage::disk('public')->exists($imagePath)
            ) {
                $commentImageUrl = Storage::disk('public')->url(
                    $imagePath
                );
            }
        }

        return response()->json([
            'report_id' => $report->id,

            'comment_id' => $report->comment_id,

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

            'comment' => [
                'id' => $report->comment?->id,

                'post_id' => $report->comment?->post_id,

                'parent_id' => $report->comment?->parent_id,

                'body' => $report->comment?->body,

                'image' => $commentImageUrl,
            ],
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Get all comment reports
    |--------------------------------------------------------------------------
    */

    public function index()
    {
        return CommentReport::with([
            'comment',
            'reporter:id,first_name,last_name,email',
            'reportedUser:id,first_name,last_name,email',
        ])
            ->latest()
            ->get();
    }
}
