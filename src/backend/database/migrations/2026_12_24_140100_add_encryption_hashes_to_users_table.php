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
        // Adiciona colunas de hash determinístico (blind index) para unique/lookup sem expor texto puro
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'cpf_hash')) {
                $table->string('cpf_hash', 64)->nullable()->unique()->after('cpf');
            }
            if (!Schema::hasColumn('users', 'google_id_hash')) {
                $table->string('google_id_hash', 64)->nullable()->unique()->after('google_id');
            }
        });

        // Remove unique antigo em google_id para permitir payload criptografado em coluna TEXT
        try {
            Schema::table('users', function (Blueprint $table) {
                $table->dropUnique(['google_id']);
            });
        } catch (\Throwable) {
            // Índice já removido ou com nome distinto
        }

        // Amplia colunas para TEXT (valores criptografados excedem 255 caracteres)
        Schema::table('users', function (Blueprint $table) {
            $table->text('cpf')->nullable()->change();
            $table->text('google_id')->nullable()->change();
        });

        // Migra dados existentes em texto puro para criptografado + blind index
        $key = (string) config('app.key');
        $users = DB::table('users')->select(['id', 'cpf', 'google_id', 'cpf_hash', 'google_id_hash'])->get();

        foreach ($users as $row) {
            $updates = [];

            if ($row->cpf !== null && $row->cpf !== '') {
                $isAlreadyEncrypted = false;
                $plainCpf = $row->cpf;

                try {
                    $plainCpf = Crypt::decryptString($row->cpf);
                    $isAlreadyEncrypted = true;
                } catch (\Throwable) {
                    $isAlreadyEncrypted = false;
                }

                $digits = preg_replace('/\D/', '', (string) $plainCpf);
                if ($digits !== '') {
                    if (!$isAlreadyEncrypted) {
                        $updates['cpf'] = Crypt::encryptString($digits);
                    }
                    if (!$row->cpf_hash) {
                        $updates['cpf_hash'] = hash_hmac('sha256', $digits, $key);
                    }
                }
            }

            if ($row->google_id !== null && $row->google_id !== '') {
                $isAlreadyEncrypted = false;
                $plainGoogle = $row->google_id;

                try {
                    $plainGoogle = Crypt::decryptString($row->google_id);
                    $isAlreadyEncrypted = true;
                } catch (\Throwable) {
                    $isAlreadyEncrypted = false;
                }

                $normalized = trim((string) $plainGoogle);
                if ($normalized !== '') {
                    if (!$isAlreadyEncrypted) {
                        $updates['google_id'] = Crypt::encryptString($normalized);
                    }
                    if (!$row->google_id_hash) {
                        $updates['google_id_hash'] = hash_hmac('sha256', $normalized, $key);
                    }
                }
            }

            if (!empty($updates)) {
                DB::table('users')->where('id', $row->id)->update($updates);
            }
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'cpf_hash')) {
                $table->dropUnique(['cpf_hash']);
                $table->dropColumn('cpf_hash');
            }
            if (Schema::hasColumn('users', 'google_id_hash')) {
                $table->dropUnique(['google_id_hash']);
                $table->dropColumn('google_id_hash');
            }
        });
    }
};
