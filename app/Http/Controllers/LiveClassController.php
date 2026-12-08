<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\LiveClassRequest;
use App\Models\Notification;
use Illuminate\Support\Facades\Mail;
use App\Mail\StudentRequestedLiveClass;
use App\Mail\LiveClassAccepted;
use App\Mail\LiveClassDeclined;
use App\Models\Chat;
use App\Models\UserBadge;
use Illuminate\Support\Facades\Log;
use App\Models\TeacherReview;
use Illuminate\Support\Facades\DB;
use App\Events\UserActivityUpdated;

class LiveClassController extends Controller
{


    
public function sendRequest(Request $request)
{
    $user = $request->user();
    $teacherId = $request->teacher_id;

    $existing = LiveClassRequest::where('user_id', $user->id)
        ->where('teacher_id', $teacherId)
        ->first();

    if (
        $existing &&
        in_array($existing->status, ['pending', 'accepted']) &&
        !$existing->cleared_by_student
    ) {
        return response()->json([
            'status' => false,
            'message' => 'Request already sent'
        ], 409);
    }

    $total = UserBadge::where('user_id', $user->id)->sum('badges');

    if ($total < 20) {
        return response()->json([
            'message' => 'Not enough badges'
        ], 400);
    }

    UserBadge::create([
        'user_id' => $user->id,
        'badges' => -20,
        'source' => 'registration'
    ]);

    $studentName = trim(
        $user->first_name . ' ' . $user->last_name
    );

    // Re-send an existing request
    if (
        $existing &&
        (
            $existing->status === 'declined' ||
            $existing->cleared_by_student
        )
    ) {
        $existing->update([
            'status' => 'pending',
            'cleared_by_student' => false,
            'cleared_by_teacher' => false,
        ]);

        $existing->load(['teacher', 'user']);

        Mail::to($existing->teacher->email)
            ->send(new StudentRequestedLiveClass($existing));

        Notification::create([
            'user_id' => $existing->teacher_id,
            'type' => 'live_class_request',
            'data' => json_encode([
                'request_id' => $existing->id,
                'student_id' => $user->id,
                'student_name' => $studentName,
            ]),
            'redirect_url' => '/admin/dashboard',
            'read' => false,
        ]);

        // REAL-TIME NOTIFICATION TO TEACHER
        DB::afterCommit(function () use (
            $existing,
            $user,
            $studentName
        ) {
            broadcast(new UserActivityUpdated(
                recipientId: (int) $existing->teacher_id,
                type: 'live_class_request',
                entityId: (int) $existing->id,
                data: [
                    'request_id' => $existing->id,
                    'student_id' => $user->id,
                    'student_name' => $studentName,
                    'status' => 'pending',
                ]
            ));
        });

        return response()->json([
            'status' => true,
            'message' => 'Request sent successfully',
            'request' => $existing,
            'total' => UserBadge::where('user_id', $user->id)->sum('badges'),
        ]);
    }

    // Create a new request
    $requestModel = LiveClassRequest::create([
        'user_id' => $user->id,
        'teacher_id' => $teacherId,
    ]);

    $requestModel->load(['teacher', 'user']);

    Mail::to($requestModel->teacher->email)
        ->send(new StudentRequestedLiveClass($requestModel));

    Notification::create([
        'user_id' => $requestModel->teacher_id,
        'type' => 'live_class_request',
        'data' => json_encode([
            'request_id' => $requestModel->id,
            'student_id' => $user->id,
            'student_name' => $studentName,
        ]),
        'redirect_url' => '/admin/dashboard',
        'read' => false,
    ]);

    // REAL-TIME NOTIFICATION TO TEACHER
    DB::afterCommit(function () use (
        $requestModel,
        $user,
        $studentName
    ) {
        broadcast(new UserActivityUpdated(
            recipientId: (int) $requestModel->teacher_id,
            type: 'live_class_request',
            entityId: (int) $requestModel->id,
            data: [
                'request_id' => $requestModel->id,
                'student_id' => $user->id,
                'student_name' => $studentName,
                'status' => 'pending',
            ]
        ));
    });

    return response()->json([
        'status' => true,
        'message' => 'Request sent successfully',
        'request' => $requestModel,
        'total' => UserBadge::where('user_id', $user->id)->sum('badges'),
    ]);
}


    // Get requests for the logged-in teacher
    public function allRequests(Request $request)
{
    $teacher = $request->user();

    Log::info('Authenticated Teacher', [
        'teacher_id' => $teacher?->id,
        'teacher' => $teacher,
    ]);

    // Check relationship before filters
    $allRequests = $teacher->liveRequestsReceived()->get();

    Log::info('All Live Requests', [
        'count' => $allRequests->count(),
        'requests' => $allRequests->toArray(),
    ]);

    // Build the query
    $query = $teacher->liveRequestsReceived()
        ->with('student')
        ->where(function ($q) {
            $q->where('status', 'pending')
              ->orWhere(function ($q2) {
                  $q2->whereIn('status', ['accepted', 'declined'])
                     ->where('cleared_by_teacher', false);
              });
        });

    Log::info('Generated SQL', [
        'sql' => $query->toSql(),
        'bindings' => $query->getBindings(),
    ]);

    $requests = $query->get();

    Log::info('Filtered Requests', [
        'count' => $requests->count(),
        'requests' => $requests->toArray(),
    ]);

    return response()->json([
        'status' => true,
        'requests' => $requests,
        'pending_requests' => $requests->where('status', 'pending')->count(),
    ]);
}



    
public function respond(Request $request, $id)
{
    $teacher = $request->user();

    $requestModel = LiveClassRequest::with(['student', 'teacher'])
        ->where('id', $id)
        ->where('teacher_id', $teacher->id)
        ->firstOrFail();

    $status = $request->action;

    if (!in_array($status, ['accepted', 'declined'])) {
        return response()->json([
            'status' => false,
            'message' => 'Invalid action'
        ], 422);
    }

    $requestModel->status = $status;
    $requestModel->save();

    if ($status === 'accepted') {

        Chat::firstOrCreate([
            'teacher_id' => $requestModel->teacher_id,
            'student_id' => $requestModel->user_id,
            'type' => 'private',
        ]);

        Mail::to($requestModel->student->email)
            ->send(new LiveClassAccepted($requestModel));
    }

    if ($status === 'declined') {

        Mail::to($requestModel->student->email)
            ->send(new LiveClassDeclined($requestModel));

        UserBadge::create([
            'user_id' => $requestModel->user_id,
            'badges' => 20,
            'source' => 'registration'
        ]);
    }

    // REAL-TIME NOTIFICATION TO STUDENT
    DB::afterCommit(function () use ($requestModel, $teacher, $status) {

        $teacherName = trim(
            $teacher->first_name . ' ' . $teacher->last_name
        );

        broadcast(new UserActivityUpdated(
            recipientId: (int) $requestModel->user_id,
            type: 'live_class_response',
            entityId: (int) $requestModel->id,
            data: [
                'request_id' => $requestModel->id,
                'teacher_id' => $teacher->id,
                'teacher_name' => $teacherName,
                'status' => $status,
            ]
        ));

    });

    return response()->json([
        'status' => true,
        'message' => "Request {$status} successfully",
        'request' => $requestModel,
    ]);
}




public function myRequests(Request $request)
{
    $user = $request->user();

    $requests = $user->liveRequestsSent()
        ->with('teacher')
        ->where('cleared_by_student', false)
        ->latest()
        ->get();

    $requests->each(function ($liveRequest) {

        $liveRequest->has_review = TeacherReview::where(
            'teacher_request_id',
            $liveRequest->teacher_request_id
        )->exists();

    });

    return response()->json([
        'status' => true,
        'requests' => $requests,
    ]);
}


public function clearRequestByStudent($id, Request $request)
{
    $user = $request->user();

    $requestModel = LiveClassRequest::where('id', $id)
        ->where('user_id', $user->id)
        ->whereIn('status', ['accepted', 'declined'])
        ->firstOrFail();

    $requestModel->update([
        'cleared_by_student' => true,
    ]);

    return response()->json([
        'status' => true,
        'message' => 'Request history removed',
    ]);
}




public function clearByTeacher($id, Request $request)
{
    $teacher = $request->user();

    $requestModel = LiveClassRequest::where('id', $id)
        ->where('teacher_id', $teacher->id)
        ->whereIn('status', ['accepted', 'declined'])
        ->firstOrFail();

    $requestModel->update([
        'cleared_by_teacher' => true,
    ]);

    return response()->json([
        'status' => true,
        'message' => 'Request history removed',
    ]);
}

public function requestsSummary(Request $request)
{
    $teacher = $request->user();

    // Fetch all requests with student info
    $requests = LiveClassRequest::with('student')
        ->where('teacher_id', $teacher->id)
        ->get();

    // Optional: categorize by status
    $data = [
        'all' => $requests,
        'accepted' => $requests->where('status', 'accepted')->values(),
        'pending' => $requests->where('status', 'pending')->values(),
        'declined' => $requests->where('status', 'declined')->values(),
    ];

    return response()->json([
        'status' => true,
        'data' => $data,
    ]);
}



}
