<?php

namespace App\Http\Controllers;

use App\Events\ReactionUpdated;
use App\Models\Video;
use App\Models\VideoReaction;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class VideoReactionController extends Controller
{
    // GET reactions for a video
    public function index($video_id)
    {
        Video::findOrFail($video_id);

        return $this->getReactionData($video_id);
    }

    // POST or update reaction
    public function store(Request $request, $video_id)
    {
        $request->validate([
            'emoji' => 'required|string|max:10',
        ]);

        $user = Auth::user();

        if (!$user) {
            return response()->json([
                'error' => 'Unauthenticated',
            ], 401);
        }

        Video::findOrFail($video_id);

        VideoReaction::updateOrCreate(
            [
                'video_id' => $video_id,
                'user_id' => $user->id,
            ],
            [
                'emoji' => $request->emoji,
            ]
        );

        return $this->broadcastAndReturn($video_id);
    }

    // DELETE reaction
    public function destroy($video_id)
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json([
                'error' => 'Unauthenticated',
            ], 401);
        }

        Video::findOrFail($video_id);

        VideoReaction::where('video_id', $video_id)
            ->where('user_id', $user->id)
            ->delete();

        return $this->broadcastAndReturn($video_id);
    }

    // Get reaction counts, users and current user's reaction
    protected function getReactionData($video_id)
    {
        $users = VideoReaction::with('user')
            ->where('video_id', $video_id)
            ->orderByDesc('created_at')
            ->get()
            ->filter(fn($reaction) => $reaction->user !== null)
            ->map(fn($reaction) => [
                'id' => $reaction->user->id,
                'name' => trim(
                    ($reaction->user->first_name
                        ?? $reaction->user->name
                        ?? '') . ' ' .
                    ($reaction->user->last_name ?? '')
                ),
                'emoji' => $reaction->emoji,
            ])
            ->values();

        $counts = VideoReaction::where('video_id', $video_id)
            ->select('emoji', DB::raw('COUNT(*) as total'))
            ->groupBy('emoji')
            ->get()
            ->pluck('total', 'emoji');

        $myReaction = Auth::check()
            ? VideoReaction::where('video_id', $video_id)
                ->where('user_id', Auth::id())
                ->value('emoji')
            : null;

        return response()->json([
            'counts' => $counts,
            'users' => $users,
            'my_reaction' => $myReaction,
        ]);
    }

    // Broadcast updated reactions and return response
    protected function broadcastAndReturn($video_id)
    {
        $data = $this->getReactionData($video_id);

        $response = json_decode($data->getContent(), true);

        event(new ReactionUpdated(
            $video_id,
            $response['counts'],
            $response['users']
        ));

        return response()->json($response);
    }
}
