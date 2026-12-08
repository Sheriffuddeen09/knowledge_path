<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_upgrades', function (Blueprint $table) {
            $table->string('profile_setup_token')
                ->nullable()
                ->unique();

            $table->timestamp('profile_setup_expires_at')
                ->nullable();

            $table->timestamp('profile_setup_completed_at')
                ->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('user_upgrades', function (Blueprint $table) {
            $table->dropUnique(['profile_setup_token']);

            $table->dropColumn([
                'profile_setup_token',
                'profile_setup_expires_at',
                'profile_setup_completed_at',
            ]);
        });
    }
};