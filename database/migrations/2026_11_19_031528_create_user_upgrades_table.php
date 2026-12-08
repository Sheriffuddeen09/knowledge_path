<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('user_upgrades', function (Blueprint $table) {
            $table->id();

            $table->foreignId('user_id')
                ->unique()
                ->constrained('users')
                ->cascadeOnDelete();

            // Profile upgrade type
            $table->string('profile_type')
                ->default('none');

            // Allow friends to tag this user
            $table->boolean('tag_enabled')
                ->default(false);

            // Question Page categories
            $table->json('question_categories')
                ->nullable();

            // Unique Author subscription/follow link
            $table->string('subscription_url')
                ->nullable()
                ->unique();

            // Marketer business information
            $table->text('business_description')
                ->nullable();

            // Upgrade status
            $table->enum('status', [
                'pending',
                'approved',
                'rejected',
            ])->default('approved');

            // Upgrade badge level
            $table->unsignedInteger('badge_level')
                ->default(0);

            $table->timestamp('approved_at')
                ->nullable();

            $table->foreignId('approved_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('user_upgrades');
    }
};