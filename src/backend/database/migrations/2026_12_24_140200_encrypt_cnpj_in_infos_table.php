<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('infos', function (Blueprint $table) {
            if (!Schema::hasColumn('infos', 'cnpj_hash')) {
                $table->string('cnpj_hash', 64)->nullable()->index()->after('cnpj');
            }
        });

        Schema::table('infos', function (Blueprint $table) {
            $table->text('cnpj')->nullable()->change();
        });

        $key = (string) config('app.key');
        $rows = DB::table('infos')->select(['id', 'cnpj', 'cnpj_hash'])->get();

        foreach ($rows as $row) {
            if ($row->cnpj === null || $row->cnpj === '') {
                continue;
            }

            $isAlreadyEncrypted = false;
            $plainCnpj = $row->cnpj;

            try {
                $plainCnpj = Crypt::decryptString($row->cnpj);
                $isAlreadyEncrypted = true;
            } catch (\Throwable) {
                $isAlreadyEncrypted = false;
            }

            $digits = preg_replace('/\D/', '', (string) $plainCnpj);
            if ($digits === '') {
                continue;
            }

            $updates = [];
            if (!$isAlreadyEncrypted) {
                $updates['cnpj'] = Crypt::encryptString($digits);
            }
            if (!$row->cnpj_hash) {
                $updates['cnpj_hash'] = hash_hmac('sha256', $digits, $key);
            }

            if (!empty($updates)) {
                DB::table('infos')->where('id', $row->id)->update($updates);
            }
        }
    }

    public function down(): void
    {
        Schema::table('infos', function (Blueprint $table) {
            if (Schema::hasColumn('infos', 'cnpj_hash')) {
                $table->dropIndex(['cnpj_hash']);
                $table->dropColumn('cnpj_hash');
            }
        });
    }
};
