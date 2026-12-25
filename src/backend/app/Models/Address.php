<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Address extends Model
{
    protected $primaryKey = 'postal_code';
    public $incrementing =false;

    protected $fillable = [
        'postal_code',
        'street',
        'neighborhood',
        'city',
        'abbreviation_state',
        'state',
        'region',

    ];

    public function getPostalCodeAttribute($value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        $digits = preg_replace('/\D/', '', (string) $value);
        if ($digits === '') {
            return null;
        }
        return strlen($digits) <= 8 ? str_pad($digits, 8, '0', STR_PAD_LEFT) : $digits;
    }

    public function user() {
        return $this->morphedByMany(User::class, 'addrressable');
    }

    public function establishment(){
        return $this->morphedByMany(Establishment::class, 'addressable');
    }
}
