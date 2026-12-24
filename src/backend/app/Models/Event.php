<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Event extends Model
{
    protected $fillable = [
        'name',
        'description',
        'value',
        'start_time',
        'end_time'
    ];

    public function establishment(){
        return $this->belongsTo(Establishment::class);
    }

    public function images(){
        return $this->morphMany(Image::class, 'imageable')->orderBy('id');
    }

    public function artists(){
        return $this->belongsToMany(Artist::class);
    }

    public function reviews(){
        return $this->morphMany(Review::class, 'reviewable');
    }
}
