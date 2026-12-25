<?php

namespace App\Models;

use Carbon\Carbon;
use DateTimeInterface;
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

    protected function casts(): array
    {
        return [
            'start_time' => 'datetime',
            'end_time' => 'datetime',
        ];
    }

    protected function serializeDate(DateTimeInterface $date): string
    {
        return Carbon::instance($date)
            ->setTimezone(config('app.timezone', 'America/Sao_Paulo'))
            ->toIso8601String();
    }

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
