<?php

namespace App\Http\Controllers;

use App\Models\UpgradeQuestion;
use App\Models\UserUpgrade;
use App\Models\Post;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class UpgradeQuestionController extends Controller
{
    /**
     * Submit a question to a Question Page.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'owner_id' => 'required|exists:users,id',
            'category' => 'required|string|max:100',
            'question' => 'required|string|min:5|max:5000',
        ]);

        $upgrade = UserUpgrade::where(
            'user_id',
            $validated['owner_id']
        )
            ->where('status', 'approved')
            ->where('profile_type', 'question_page')
            ->first();

        if (!$upgrade) {
            return response()->json([
                'message' => 'This user does not have a Question Page.',
            ], 422);
        }

        $categories = $upgrade->question_categories ?? [];

        if (!in_array($validated['category'], $categories)) {
            return response()->json([
                'message' => 'This Question Page does not accept this category.',
            ], 422);
        }

        if ($request->user()->id == $validated['owner_id']) {
            return response()->json([
                'message' => 'You cannot ask yourself a question.',
            ], 422);
        }

        $question = UpgradeQuestion::create([
            'user_id' => $validated['owner_id'],
            'asked_by_user_id' => $request->user()->id,
            'category' => $validated['category'],
            'question' => $validated['question'],
            'status' => 'pending',
        ]);

        /*
         * Integrate your existing notification system here
         * to notify the Question Page owner.
         */

        return response()->json([
            'message' => 'Question submitted successfully.',
            'question' => $question,
        ], 201);
    }

    /**
     * Get questions received by the authenticated owner.
     */
    public function index(Request $request)
{
    $validated = $request->validate([
        'status' => 'required|in:pending,approved,rejected',
    ]);

    $questions = UpgradeQuestion::where(
        'user_id',
        $request->user()->id
    )
        ->where('status', $validated['status'])
        ->with([
            'asker:id,first_name,last_name,image',
        ])
        ->latest()
        ->get();

    return response()->json([
        'data' => $questions,
    ]);
}

    
    public function approve(Request $request, UpgradeQuestion $question)
    {
        $validated = $request->validate([
            'answer' => 'required|string|min:2|max:10000',
        ]);

        if ($question->user_id !== $request->user()->id) {
            abort(403);
        }

        if ($question->status !== 'pending') {
            return response()->json([
                'message' => 'This question has already been processed.',
            ], 422);
        }

        return DB::transaction(function () use (
                $request,
                $question,
                $validated
            ) {
                $question->update([
                    'answer' => $validated['answer'],
                    'status' => 'approved',
                    'approved_by' => $request->user()->id,
                    'approved_at' => now(),
                ]);

                // Create the public post here.
                $post = Post::create([
                    'user_id' => $request->user()->id,
                    'content' => $validated['answer'],
                    // Add your other required Post fields here.
                ]);

                $question->update([
                    'post_id' => $post->id,
                ]);

                return response()->json([
                    'message' => 'Question answered and published successfully.',
                    'question' => $question->load('asker'),
                    'post_id' => $post->id,
                    'post' => $post,
                ]);
            });
    }

     
    public function reject(Request $request, UpgradeQuestion $question)
    {
        if ($question->user_id !== $request->user()->id) {
            abort(403);
        }

        if ($question->status !== 'pending') {
            return response()->json([
                'message' => 'This question has already been processed.',
            ], 422);
        }

        $question->update([
            'status' => 'rejected',
        ]);

        return response()->json([
            'message' => 'Question rejected.',
            'question' => $question,
        ]);
    }

    /**
     * Get questions asked by the authenticated user.
     */
    public function myQuestions(Request $request)
    {
        return UpgradeQuestion::with([
            'owner:id,first_name,last_name',
        ])
            ->where('asked_by_user_id', $request->user()->id)
            ->latest()
            ->paginate(20);
    }
}