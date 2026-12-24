<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Remove FK com cascadeOnDelete para permitir retenção mínima anonimizada após exclusão da conta
        Schema::table('user_consents', function (Blueprint $table) {
            $table->dropForeign(['user_id']);
        });

        Schema::table('user_consents', function (Blueprint $table) {
            $table->unsignedBigInteger('user_id')->nullable()->change();
            if (!Schema::hasColumn('user_consents', 'subject_hash')) {
                $table->string('subject_hash', 64)->nullable()->index()->after('user_id');
            }
            if (!Schema::hasColumn('user_consents', 'erased_at')) {
                $table->timestampTz('erased_at')->nullable()->after('revoked_at');
            }
        });

        Schema::table('user_consents', function (Blueprint $table) {
            $table->foreign('user_id')->references('id')->on('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('user_consents', function (Blueprint $table) {
            $table->dropForeign(['user_id']);
            if (Schema::hasColumn('user_consents', 'subject_hash')) {
                $table->dropIndex(['subject_hash']);
                $table->dropColumn('subject_hash');
            }
            if (Schema::hasColumn('user_consents', 'erased_at')) {
                $table->dropColumn('erased_at');
            }
        });
    }
};
