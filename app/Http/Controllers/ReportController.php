<?php

namespace App\Http\Controllers;

use App\Models\Report;
use App\Models\User;
use App\Models\Video;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Auth;
use App\Mail\ReporterMail;
use App\Mail\ReportedUserMail;

class ReportController extends Controller
{
    public function store(Request $request)
    {
        $request->validate([
            'video_id' => 'nullable|exists:videos,id',
            'reported_user_id' => 'required|exists:users,id',
            'category' => 'required|string|max:255',
            'description' => 'required|string',
        ]);

        $reporter = Auth::user();

        if (!$reporter) {
            return response()->json([
                'message' => 'Unauthenticated'
            ], 401);
        }

        // Prevent reporting yourself BEFORE creating the report
        if ((int) $request->reported_user_id === (int) $reporter->id) {
            return response()->json([
                'message' => 'You cannot report yourself.'
            ], 422);
        }

        $reportedUser = User::findOrFail(
            $request->reported_user_id
        );

        $video = $request->video_id
            ? Video::find($request->video_id)
            : null;

        $videoTitle = $video?->title ?? 'No specific video';

        // Create report
        $report = Report::create([
            'video_id' => $request->video_id,
            'reporter_id' => $reporter->id,
            'reported_user_id' => $reportedUser->id,
            'category' => $request->category,
            'description' => $request->description,
        ]);

        // Send confirmation email to reporter
        Mail::to($reporter->email)
            ->send(new ReporterMail($videoTitle));

        // Send notification email to reported user
        Mail::to($reportedUser->email)
            ->send(new ReportedUserMail($videoTitle));

        return response()->json([
            'message' => 'Report submitted successfully',
            'report' => $report,
        ]);
    }

    public function index()
    {
        $reports = Report::with([
            'reporter',
            'reportedUser',
            'video'
        ])
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json($reports);
    }
}
