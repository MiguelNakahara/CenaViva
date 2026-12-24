<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserConsent extends Model
{
    protected $fillable = [
        'user_id',
        'subject_hash',
        'consent_type',
        'version',
        'accepted',
        'accepted_at',
        'revoked_at',
        'erased_at',
        'ip_address',
        'user_agent',
    ];

    protected $hidden = [
        'subject_hash',
        'ip_address',
        'user_agent',
    ];

    protected function casts(): array
    {
        return [
            'accepted' => 'boolean',
            'accepted_at' => 'datetime',
            'revoked_at' => 'datetime',
            'erased_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
