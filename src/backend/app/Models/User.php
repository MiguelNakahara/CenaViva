<?php

namespace App\Models;

use App\Enums\UserStatus;
use App\Enums\UserType;
use App\Notifications\ResetPasswordNotification;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, HasApiTokens;

    protected $fillable = [
        'name',
        'email',
        'password',
        'user_type',
        'cpf',
        'cpf_hash',
        'date_of_birth',
        'google_id',
        'google_id_hash',
    ];

    /**
     * Campos privados ocultados por padrão em serializações JSON/toArray().
     * Para o próprio titular autenticado, o controller os expõe explicitamente.
     */
    protected $hidden = [
        'password',
        'remember_token',
        'google_id',
        'google_id_hash',
        'cpf',
        'cpf_hash',
        'date_of_birth',
        'email',
        'is_admin'
    ];

    protected static function booted(): void
    {
        static::saving(function (User $user) {
            if ($user->isDirty('cpf')) {
                $digits = preg_replace('/\D/', '', (string) ($user->cpf ?? ''));
                if ($digits === '') {
                    $user->cpf = null;
                    $user->cpf_hash = null;
                } else {
                    $user->cpf = $digits;
                    $user->cpf_hash = static::blindIndex($digits);
                }
            }

            if ($user->isDirty('google_id')) {
                $value = trim((string) ($user->google_id ?? ''));
                if ($value === '') {
                    $user->google_id = null;
                    $user->google_id_hash = null;
                } else {
                    $user->google_id = $value;
                    $user->google_id_hash = static::blindIndex($value);
                }
            }
        });
    }

    public static function blindIndex(?string $value): ?string
    {
        $normalized = trim((string) ($value ?? ''));
        if ($normalized === '') {
            return null;
        }

        return hash_hmac('sha256', $normalized, (string) config('app.key'));
    }

    public function maskedCpf(): ?string
    {
        $digits = preg_replace('/\D/', '', (string) ($this->cpf ?? ''));
        if (strlen($digits) !== 11) {
            return null;
        }

        return '***.' . substr($digits, 3, 3) . '.' . substr($digits, 6, 3) . '-**';
    }

    /**
     * Dados mínimos seguros para armazenar no localStorage do frontend.
     */
    public function toSessionArray(): array
    {
        $userType = $this->user_type instanceof \BackedEnum
            ? $this->user_type->value
            : (string) $this->user_type;

        $profileImage = null;
        if ($this->relationLoaded('images') && $this->images->isNotEmpty()) {
            $avatar = $this->images->firstWhere('type', 'avatar') ?? $this->images->first();
            $profileImage = $avatar?->path;
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'user_type' => $userType,
            'profile_image' => $profileImage,
            'is_admin' => (bool) $this->is_admin
        ];
    }

    public function address()
    {
        return $this->morphToMany(Address::class, 'addressable')->withPivot('number', 'complement', 'lat', 'lng');
    }

    public function images()
    {
        return $this->morphMany(Image::class, 'imageable');
    }

    public function info()
    {
        return $this->morphOne(Info::class, 'infoable');
    }

    public function artist()
    {
        return $this->hasOne(Artist::class);
    }

    public function establishment()
    {
        return $this->hasOne(Establishment::class);
    }

    public function establishments()
    {
        return $this->hasMany(Establishment::class);
    }

    public function consents()
    {
        return $this->hasMany(UserConsent::class);
    }

    public function getAuthPassword()
    {
        return $this->password;
    }

    public function sendPasswordResetNotification($token): void
    {
        $this->notify(new ResetPasswordNotification($token));
    }

    public function reviews()
    {
        return $this->hasMany(Review::class, 'reviewer_id');
    }

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'date_of_birth' => 'date',
            'password' => 'hashed',
            'cpf' => 'encrypted',
            'google_id' => 'encrypted',
            'user_type' => UserType::class,
            'is_admin' => 'boolean',
            'status' => UserStatus::class
        ];
    }
}
