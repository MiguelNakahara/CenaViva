<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ArtisticCategory extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'name'
    ];

    public function artists(){
        return $this->belongsToMany(Artist::class);
    }
}
