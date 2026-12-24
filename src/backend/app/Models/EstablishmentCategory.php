<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EstablishmentCategory extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'name'
    ];

    public function establishments(){
        return $this->belongsToMany(Establishment::class);
    }
}
