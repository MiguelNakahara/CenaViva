<?php

use App\Models\Address;
use App\Models\ContactInfo;
use App\Models\User;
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
        Schema::create('artists', function (Blueprint $table) {
            $table->foreignIdFor(User::class)->cascadeOnDelete()->primary();
            $table->string('artistic_name');
            $table->string('spotify')->nullable();
            $table->decimal('fee',8,2)->nullable();
            $table->boolean('has_cnpj')->default(false);
            $table->boolean('has_mei')->default(false);
            $table->boolean('available_hire')->default(false);
            $table->boolean('issues_invoice')->default(false);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('artists');
    }
};
