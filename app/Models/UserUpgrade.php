<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UserUpgrade extends Model
{
    protected $fillable =  [
        'user_id',
        'profile_type',
        'tag_enabled',
        'question_categories',
        'subscription_url',
        'business_description',
        'status',
        'badge_level',
        'approved_at',
        'approved_by',
        'profile_setup_token',
        'profile_setup_expires_at',
        'profile_setup_completed_at',
    ];
    protected $casts = [
        'tag_enabled' => 'boolean',
        'question_categories' => 'array',
        'badge_level' => 'integer',
        'approved_at' => 'datetime',
        'profile_setup_expires_at' => 'datetime',
        'profile_setup_completed_at' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function questions()
    {
        return $this->hasMany(
            UpgradeQuestion::class,
            'user_id'
        );
    }

    public function isApproved(): bool
    {
        return $this->status === 'approved';
    }

    public function isAuthor(): bool
    {
        return $this->profile_type === 'author';
    }

    public function isMarketer(): bool
    {
        return $this->profile_type === 'marketer';
    }

    public function isQuestionPage(): bool
    {
        return $this->profile_type === 'question_page';
    }

    public function isNone(): bool
    {
        return $this->profile_type === 'none';
    }

    public function authorProfile()
    {
        return $this->hasOne(AuthorProfile::class);
    }

}