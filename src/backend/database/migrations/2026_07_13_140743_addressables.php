<?php

use App\Models\Address;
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
        Schema::create('addressables', function(Blueprint $table){
            $table->id();
            $table->foreignId('address_postal_code')->constrained('addresses', 'postal_code')->cascadeOnDelete();
            $table->morphs('addressable');
            $table->bigInteger('number')->nullable();
            $table->decimal('lat',10,2)->nullable();
            $table->decimal('lng', 10,2)->nullable();
            $table->string('complement')->nullable();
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
