<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AuthorProfile extends Model
{
    protected $fillable = [
        'user_id',
        'username',
        'display_name',
        'bio',
        'cover_image',
        'website',
        'specialization',
        'is_featured',
    ];

    protected $casts = [
        'is_featured' => 'boolean',
    ];

    public function user()
        {
            return $this->belongsTo(User::class);
        }

        public function purchaseContents()
        {
            return $this->hasMany(AuthorPurchaseContent::class);
        }
    public function publishedArticles()
    {
        return $this->articles()
            ->where('status', 'published')
            ->whereNotNull('published_at');
    }
}