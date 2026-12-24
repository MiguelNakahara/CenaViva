<?php

use App\Models\Establishment;
use App\Models\EstablishmentCategory;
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
        Schema::create('establishment_establishment_category', function (Blueprint $table) {
            $table->foreignIdFor(Establishment::class)->cascadeOnDelete();
            $table->foreignIdFor(EstablishmentCategory::class)->cascadeOnDelete();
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
