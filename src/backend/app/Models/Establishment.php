<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use App\Models\Info;
class Establishment extends Model
{
    protected $fillable = [
        'name',
        'capacity',
        'status',
    ];

    public function address(){
        return $this->morphToMany(Address::class, 'addressable')->withPivot('number', 'complement', 'lat', 'lng');
    }
    public function socialMedias(){
        return $this->morphToMany(SocialMedia::class, 'mediable')->withPivot('access');
    }

    public function user(){
        return $this->belongsTo(User::class);
    }

    public function info(){
        return $this->morphOne(Info::class, 'infoable');
    }

    public function reviews(){
        return $this->morphMany(Review::class, 'reviewable');
    }

    public function images(){
        return $this->morphMany(Image::class, 'imageable')->orderBy('id');
    }

    public function categories(){
        return $this->belongsToMany(EstablishmentCategory::class);
    }

    public function links(){
        return $this->morphMany(Link::class, 'linkable');
    }

    public function infrastructures(){
        return $this->belongsToMany(Infrastructure::class);
    }

    public function events(){
        return $this->hasMany(Event::class);
    }

}
