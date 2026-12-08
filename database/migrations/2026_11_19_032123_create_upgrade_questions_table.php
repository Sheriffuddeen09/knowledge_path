<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('upgrade_questions', function (Blueprint $table) {
            $table->id();

            // Question Page owner
            $table->foreignId('user_id')
                ->constrained('users')
                ->cascadeOnDelete();

            // Person asking
            $table->foreignId('asked_by_user_id')
                ->constrained('users')
                ->cascadeOnDelete();

            $table->string('category');

            $table->text('question');

            $table->text('answer')->nullable();

            $table->foreignId('approved_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            $table->foreignId('post_id')
                ->nullable();

            $table->enum('status', [
                'pending',
                'approved',
                'rejected',
            ])->default('pending');

            $table->timestamp('approved_at')->nullable();

            $table->timestamps();

            $table->index(['user_id', 'status']);
            $table->index(['asked_by_user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('upgrade_questions');
    }
};