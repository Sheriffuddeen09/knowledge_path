<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\UserBadge;
use App\Models\UserUpgrade;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProfileUpgradeController extends Controller
{
    private const UPGRADE_COST = 50;

    private const PROFILE_TYPES = [
        'none',
        'author',
        'marketer',
        'question_page',
    ];

    private const QUESTION_CATEGORIES = [
        'Hadith',
        'Fiqh',
        'Aqeedah',
        'Tafsir',
        'Marriage',
        'Family',
        'Business',
        'Worship',
        'Seerah',
        'Islamic History',
        'General',
    ];

     
    public function index(Request $request)
    {
        $user = $request->user();

        $upgrade = UserUpgrade::where('user_id', $user->id)
            ->first();

        $badgeBalance = (int) UserBadge::where('user_id', $user->id)
            ->sum('badges');

        return response()->json([
            'upgrade' => $upgrade,
            'badge_balance' => $badgeBalance,
            'upgrade_cost' => self::UPGRADE_COST,
            'categories' => self::QUESTION_CATEGORIES,
            'profile_types' => self::PROFILE_TYPES,
            'has_upgrade' => $upgrade !== null,
            'current_name' => trim(
                $user->first_name . ' ' . $user->last_name
            ),
        ]);
    }

    
    public function save(Request $request)
    {
        $validated = $request->validate([
            'upgrade_name' => [
                'required',
                'string',
                'min:2',
                'max:100',
            ],

            'profile_type' => [
                'required',
                Rule::in(self::PROFILE_TYPES),
            ],

            'tag_enabled' => [
                'required',
                'boolean',
            ],

            'question_categories' => [
                'nullable',
                'array',
            ],

            'question_categories.*' => [
                'string',
                Rule::in(self::QUESTION_CATEGORIES),
            ],

            'business_description' => [
                'nullable',
                'string',
                'max:2000',
            ],
        ]);

        $user = $request->user();

        return DB::transaction(function () use (
            $user,
            $validated
        ) {
            $upgrade = UserUpgrade::where(
                'user_id',
                $user->id
            )
                ->lockForUpdate()
                ->first();

            $isNewUpgrade = !$upgrade;

            $badgeBalance = (int) UserBadge::where(
                'user_id',
                $user->id
            )->sum('badges');

             
            if (
                $isNewUpgrade &&
                $badgeBalance < self::UPGRADE_COST
            ) {
                return response()->json([
                    'message' => 'You do not have enough badges to upgrade.',
                    'required_badges' => self::UPGRADE_COST,
                    'badge_balance' => $badgeBalance,
                    'shortage' => self::UPGRADE_COST - $badgeBalance,
                ], 422);
            }

             
            $nameParts = preg_split(
                '/\s+/',
                trim($validated['upgrade_name']),
                2
            );

            $user->first_name = $nameParts[0];
            $user->last_name = $nameParts[1] ?? '';

            $user->save();

            $profileType = $validated['profile_type'];

            /*
             * Question Page categories. source
             */
            $categories = [];

            if ($profileType === 'question_page') {
                $categories = $validated['question_categories'] ?? [];

                if (empty($categories)) {
                    return response()->json([
                        'message' => 'Select at least one question category.',
                    ], 422);
                }
            }

            /*
             * Marketer description.
             */
            $businessDescription = null;

            if ($profileType === 'marketer') {
                $businessDescription =
                    $validated['business_description'] ?? null;
            }

            /*
             * Author link.
             *
             * Existing link is retained when editing.
             * A new link is generated when changing
             * to Author for the first time.
             */
            $subscriptionUrl = null;

            if ($profileType === 'author') {
                $subscriptionUrl = $upgrade?->subscription_url;
            }

            $upgradeData = [
                'profile_type' => $profileType,
                'tag_enabled' => (bool) $validated['tag_enabled'],
                'question_categories' => $categories,
                'subscription_url' => $subscriptionUrl,
                'business_description' => $businessDescription,
                'status' => 'approved',
                'badge_level' => $profileType === 'none' ? 0 : 1,
                'approved_at' => now(),
                'approved_by' => null,
            ];

            if ($upgrade) {
                $upgrade->update($upgradeData);
            } else {
                $upgrade = UserUpgrade::create([
                    'user_id' => $user->id,
                    ...$upgradeData,
                ]);

                /*
                 * Badge deduction.
                 */
                UserBadge::create([
                    'user_id' => $user->id,
                    'badges' => -self::UPGRADE_COST,
                    'source' => 'registration',
                ]);
            }

            $badgeBalance = (int) UserBadge::where(
                'user_id',
                $user->id
            )->sum('badges');

            return response()->json([
                'message' => $isNewUpgrade
                    ? 'Profile upgraded successfully!'
                    : 'Profile upgrade updated successfully!',

                'upgrade' => $upgrade,

                'user' => $user->fresh(),

                'badge_balance' => $badgeBalance,

                'has_upgrade' => true,
            ]);
        });
    }

     
    }