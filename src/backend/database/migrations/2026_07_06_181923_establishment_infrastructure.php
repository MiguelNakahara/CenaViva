<?php

use App\Models\Establishment;
use App\Models\Infrastructure;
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
        Schema::create('establishment_infrastructure', function(Blueprint $table){
            $table->foreignIdFor(Establishment::class);
            $table->foreignIdFor(Infrastructure::class);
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
