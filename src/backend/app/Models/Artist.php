<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use App\Models\Info;

class Artist extends Model
{
    protected $primaryKey = 'user_id';

    protected $fillable = [
        'user_id',
        'artistic_name',
        'comercial_phone',
        'description',
        'spotify',
        'fee',
        'has_cnpj',
        'has_mei',
        'issues_invoice',
        'available_hire',
        'is_published',
    ];

    protected function casts(): array
    {
        return [
            'has_cnpj' => 'boolean',
            'has_mei' => 'boolean',
            'issues_invoice' => 'boolean',
            'available_hire' => 'boolean',
            'is_published' => 'boolean',
        ];
    }

    public function documents(){
        return $this->morphMany(Document::class, 'documentable');
    }

    public function socialMedias(){
        return $this->morphToMany(SocialMedia::class, 'mediable')->withPivot('access');
    }

    public function reviews(){
        return $this->morphMany(Review::class, 'reviewable');
    }

    public function user():BelongsTo{
        return $this->belongsTo(User::class);
    }

    public function info(){
        return $this->morphOne(Info::class, 'infoable');
    }

    public function images(){
        return $this->morphMany(Image::class, 'imageable');
    }

    public function categories(){
        return $this->belongsToMany(ArtisticCategory::class);
    }

    public function links(){
        return $this->morphMany(Link::class, 'linkable');
    }

    public function events(){
        return $this->belongsToMany(Event::class);
    }
}
