<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AuthorPurchaseContent extends Model
{
    protected $fillable = [
        'author_profile_id',
        'title',
        'amount',
        'description',
        'currency'
    ];

    protected $casts = [
        'amount' => 'decimal:2',
    ];

    public function authorProfile()
    {
        return $this->belongsTo(AuthorProfile::class);
    }
}