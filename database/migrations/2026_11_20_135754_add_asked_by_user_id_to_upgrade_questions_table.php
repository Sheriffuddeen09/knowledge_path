<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('upgrade_questions', function (Blueprint $table) {
            $table->foreignId('asked_by_user_id')
                ->nullable()
                ->after('user_id')
                ->constrained('users')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('upgrade_questions', function (Blueprint $table) {
            $table->dropForeign(['asked_by_user_id']);
            $table->dropColumn('asked_by_user_id');
        });
    }
};