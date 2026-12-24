<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SocialMedia extends Model
{
    public $timestamps = false;

    protected $table = 'social_medias';

    protected $fillable = [
        'name'
    ];

    public function artist(){
        return $this->morphedByMany(Artist::class, 'mediable');
    }
    public function establishment(){
        return $this->morphedByMany(Establishment::class, 'mediable');
    }
}
