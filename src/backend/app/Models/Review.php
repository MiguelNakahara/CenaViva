<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Review extends Model
{
    protected $table = 'reviewables';

    protected $fillable = [
        'reviewable_id',
        'reviewable_type',
        'reviewer_id',
        'comment',
        'rating',
    ];

    public function reviewable()
    {
        return $this->morphTo();
    }

    public function user(){
        return $this->belongsTo(User::class, 'reviewer_id');
    }

    public function images(){
        return $this->morphMany(Image::class, 'imageable')->orderBy('id');
    }
}
