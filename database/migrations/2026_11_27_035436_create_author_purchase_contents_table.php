<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('author_purchase_contents', function (Blueprint $table) {
            $table->id();

            $table->foreignId('author_profile_id')
                ->constrained('author_profiles')
                ->cascadeOnDelete();
            $table->string('currency');
            $table->string('title');
            $table->decimal('amount', 12, 2);
            $table->text('description');

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('author_purchase_contents');
    }
};