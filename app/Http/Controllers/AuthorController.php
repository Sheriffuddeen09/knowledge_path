<?php

namespace App\Http\Controllers;

use App\Models\AuthorProfile;
use App\Models\AuthorArticle;
use App\Models\Post;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Storage;

class AuthorController extends Controller
{
     

    
public function myProfile(Request $request)
{
    $user = $request->user();

    $this->checkAuthor($user);

    $profile = $user->authorProfile;

    if (!$profile) {
        return response()->json([
            'message' => 'Author profile not found.',
        ], 404);
    }

    $profile->setAttribute('upgrade', $user->upgrade);

    return response()->json([
        'profile' => $profile,
    ]);
}



    private function checkAuthor($user)
    {
        abort_unless(
            $user &&
            $user->upgrade()
                ->where('status', 'approved')
                ->where('profile_type', 'author')
                ->exists(),
            403,
            'You need an approved Author upgrade.'
        );
    }



    private function getProfile($user)
    {
        $this->checkAuthor($user);

        return $user->authorProfile()->firstOrFail();
    }
 

    public function verifyProfileSetup(Request $request, $token)
    {
        $user = $request->user();

        $upgrade = $user->upgrade()
            ->where('status', 'approved')
            ->where('profile_type', 'author')
            ->where('profile_setup_token', $token)
            ->first();

        if (
            !$upgrade ||
            !$upgrade->profile_setup_expires_at ||
            $upgrade->profile_setup_expires_at->isPast() ||
            $upgrade->profile_setup_completed_at
        ) {
            return response()->json([
                'message' => 'This author setup link is invalid or expired.',
            ], 403);
        }

        return response()->json([
            'valid' => true,
            'name' => trim(
                $user->first_name . ' ' . $user->last_name
            ),
            'profile' => $user->authorProfile,
        ]);
    }

    
    public function generatePublicLink(Request $request)
{
    $user = $request->user();

    $upgrade = $user->upgrade()
        ->where('profile_type', 'author')
        ->where('status', 'approved')
        ->first();

    if (!$upgrade) {
        return response()->json([
            'message' => 'You need an approved Author upgrade.',
        ], 403);
    }

    $profile = $user->authorProfile;

    if (!$profile) {
        return response()->json([
            'message' => 'Create and save your author profile first.',
        ], 404);
    }

    $publicUrl = rtrim(config('app.frontend_url'), '/')
        . '/authors/' . $profile->username;

    $upgrade->update([
        'subscription_url' => $publicUrl,
    ]);

    return response()->json([
        'message' => 'Public author link generated successfully.',
        'public_url' => $publicUrl,
    ]);
}


    public function completeProfileSetup(Request $request, $token)
    {
        $user = $request->user();

        $upgrade = $user->upgrade()
            ->where('status', 'approved')
            ->where('profile_type', 'author')
            ->where('profile_setup_token', $token)
            ->first();

        if (
            !$upgrade ||
            !$upgrade->profile_setup_expires_at ||
            $upgrade->profile_setup_expires_at->isPast() ||
            $upgrade->profile_setup_completed_at
        ) {
            return response()->json([
                'message' => 'This author setup link is invalid or expired.',
            ], 403);
        }

        $existingProfile = $user->authorProfile;

        $data = $request->validate([
            'username' => [
                'required',
                'alpha_dash',
                'max:50',
                Rule::unique('author_profiles', 'username')
                    ->ignore($existingProfile?->id),
            ],

            'display_name' => 'required|string|max:150',
            'bio' => 'nullable|string|max:2000',
            'website' => 'nullable|url|max:255',
            'specialization' => 'nullable|string|max:150',
            'cover_image' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:5120',
        ]);

        if ($request->hasFile('cover_image')) {
            $data['cover_image'] = $request->file('cover_image')
                ->store('author-covers', 'public');
        }

        $profile = $user->authorProfile()->create($data);

 
        $subscriptionUrl = rtrim(config('app.frontend_url'), '/')
            . '/authors/' . $profile->username;

        // Save the public URL and consume the setup link
        $upgrade->update([
            'subscription_url' => $subscriptionUrl,
            'profile_setup_token' => null,
            'profile_setup_expires_at' => null,
            'profile_setup_completed_at' => now(),
        ]);

        return response()->json([
            'message' => 'Your author profile has been created successfully.',
            'profile' => $profile,
            'public_url' => rtrim(config('app.frontend_url'), '/')
                . '/authors/' . $profile->username,
        ]);
    }

    public function saveProfile(Request $request)
{
    $user = $request->user();

    $this->checkAuthor($user);

    $profile = $user->authorProfile;

    $data = $request->validate([
        'username' => [
            'required',
            'alpha_dash',
            'max:50',
            Rule::unique('author_profiles', 'username')
                ->ignore($profile?->id),
        ],
        'display_name' => 'required|string|max:150',
        'bio' => 'nullable|string|max:2000',
        'website' => 'nullable|url|max:255',
        'specialization' => 'nullable|string|max:150',
        'cover_image' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:5120',
    ]);

    if ($request->hasFile('cover_image')) {
        if ($profile?->cover_image) {
            \Storage::disk('public')->delete($profile->cover_image);
        }

        $data['cover_image'] = $request->file('cover_image')
            ->store('author-covers', 'public');
    }

    $profile = $user->authorProfile()->updateOrCreate(
        ['user_id' => $user->id],
        $data
    );

    return response()->json([
        'message' => 'Author profile saved successfully.',
        'profile' => $profile,
    ]);
}

    
    
public function createPurchaseContent(Request $request)
{
    $user = $request->user();

    $profile = $this->getProfile($user);

    $data = $request->validate([
        'title' => 'required|string|max:200',
        'amount' => 'required|numeric|min:0.01|max:9999999999',
        'description' => 'required|string|max:1000',
        'currency' => 'required|string|in:$,₦,€',
    ]);

    $content = $profile->purchaseContents()->create($data);

    return response()->json([
        'message' => 'Purchase content created successfully.',
        'content' => $content,
    ], 201);
}

public function myPurchaseContents(Request $request)
{
    $profile = $this->getProfile($request->user());

    return response()->json([
        'contents' => $profile->purchaseContents()
            ->latest()
            ->get(),
    ]);
}

public function publicProfile($username)
{
    $profile = AuthorProfile::with([
        'user.upgrade',
        'purchaseContents',
    ])
        ->where('username', $username)
        ->firstOrFail();

    abort_unless(
        $profile->user->upgrade?->status === 'approved' &&
        $profile->user->upgrade?->profile_type === 'author',
        404
    );

    return response()->json([
        'profile' => $profile,
        'author' => $profile->user,
        'purchase_contents' => $profile->purchaseContents()
            ->latest()
            ->get(),
        'posts' => Post::where('user_id', $profile->user_id)
            ->where('post_type', 'post')
            ->latest()
            ->get(),
    ]);
}

public function deletePurchaseContent(Request $request, $id)
{
    $profile = $this->getProfile($request->user());

    $content = $profile->purchaseContents()
        ->where('id', $id)
        ->firstOrFail();

    $content->delete();

    return response()->json([
        'message' => 'Purchase content deleted successfully.',
    ]);
}
}