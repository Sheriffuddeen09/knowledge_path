<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\UserFollower;
use Illuminate\Http\Request;

class UserFollowerController extends Controller
{
    public function follow(Request $request, User $user)
{
    $follower = $request->user();

    if ((int) $follower->id === (int) $user->id) {
        return response()->json([
            'success' => false,
            'message' => 'You cannot follow yourself.',
        ], 422);
    }

    if (!in_array(
        strtolower($follower->role ?? ''),
        ['admin', 'student']
    )) {
        return response()->json([
            'success' => false,
            'message' => 'You are not allowed to follow users.',
        ], 403);
    }

    $alreadyFollowing = UserFollower::where('user_id', $user->id)
        ->where('follower_id', $follower->id)
        ->exists();

    if (!$alreadyFollowing) {
        UserFollower::create([
            'user_id' => $user->id,
            'follower_id' => $follower->id,
        ]);
    }

    return response()->json([
        'success' => true,
        'already_following' => $alreadyFollowing,
        'message' => $alreadyFollowing
            ? 'You are already following this user.'
            : 'You are now following this user.',
        'user_id' => $user->id,
    ]);
}


    public function followingIds(Request $request)
    {
        $ids = $request->user()
            ->following()
            ->pluck('user_id')
            ->map(fn ($id) => (int) $id)
            ->values();

        return response()->json([
            'following_ids' => $ids,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | UNFOLLOW A USER (OPTIONAL)
    |--------------------------------------------------------------------------
    */

    public function unfollow(Request $request, User $user)
    {
        $deleted = $request->user()
            ->following()
            ->where('user_id', $user->id)
            ->delete();

        return response()->json([
            'success' => true,
            'message' => $deleted
                ? 'You have unfollowed this user.'
                : 'You were not following this user.',
        ]);
    }
}