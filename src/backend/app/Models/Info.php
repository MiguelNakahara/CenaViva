<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Info extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'whatsapp',
        'comercial_phone',
        'website',
        'description',
        'cnpj',
        'cnpj_hash',
    ];

    /**
     * CNPJ pode identificar pessoa física (MEI) — oculto por padrão em respostas públicas.
     * Exibido apenas ao próprio titular autenticado.
     */
    protected $hidden = [
        'cnpj',
        'cnpj_hash',
    ];

    protected function casts(): array
    {
        return [
            'cnpj' => 'encrypted',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (Info $info) {
            if ($info->isDirty('cnpj')) {
                $digits = preg_replace('/\D/', '', (string) ($info->cnpj ?? ''));
                if ($digits === '') {
                    $info->cnpj = null;
                    $info->cnpj_hash = null;
                } else {
                    $info->cnpj = $digits;
                    $info->cnpj_hash = User::blindIndex($digits);
                }
            }
        });
    }

    public function infoable()
    {
        return $this->morphTo();
    }
}
