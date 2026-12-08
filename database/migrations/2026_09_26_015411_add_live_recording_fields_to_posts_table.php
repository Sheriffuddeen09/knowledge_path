<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('posts', function (Blueprint $table) {
            $table->string('live_egress_id')->nullable()->index();
            $table->string('live_broadcaster_identity')->nullable();
            $table->string('live_recording_path')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('posts', function (Blueprint $table) {
            $table->dropColumn([
                'live_egress_id',
                'live_broadcaster_identity',
                'live_recording_path',
            ]);
        });
    }
};