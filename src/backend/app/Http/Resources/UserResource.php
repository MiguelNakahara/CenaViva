<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    /**
     * Retorna apenas dados mínimos seguros de sessão/identificação.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $userType = $this->user_type instanceof \BackedEnum
            ? $this->user_type->value
            : $this->user_type;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'user_type' => $userType,
        ];
    }
}
