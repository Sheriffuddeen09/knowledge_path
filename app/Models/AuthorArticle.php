<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AuthorArticle extends Model
{
    protected $fillable = [
        'author_profile_id',
        'title',
        'slug',
        'excerpt',
        'content',
        'cover_image',
        'category',
        'status',
        'published_at',
    ];

    protected $casts = [
        'published_at' => 'datetime',
    ];

    public function author()
    {
        return $this->belongsTo(
            AuthorProfile::class,
            'author_profile_id'
        );
    }
}