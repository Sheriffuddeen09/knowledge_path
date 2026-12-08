<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UpgradeQuestion extends Model
{
    protected $fillable = [
        'user_id',
        'asked_by_user_id',
        'category',
        'question',
        'answer',
        'approved_by',
        'post_id',
        'status',
        'approved_at',
    ];

    protected $casts = [
        'approved_at' => 'datetime',
    ];

    public function owner()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function asker()
    {
        return $this->belongsTo(
            User::class,
            'asked_by_user_id'
        );
    }

    public function approver()
    {
        return $this->belongsTo(
            User::class,
            'approved_by'
        );
    }
}