<?php

use App\Models\Artist;
use App\Models\ArtisticCategory;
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
        Schema::create('artist_artistic_category', function (Blueprint $table) {
            $table->foreignIdFor(Artist::class)->cascadeOnDelete();
            $table->foreignIdFor(ArtisticCategory::class)->cascadeOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        //
    }
};
