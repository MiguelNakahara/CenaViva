<?php

namespace App\Http\Controllers;

use App\Models\Address;
use App\Models\Establishment;
use App\Models\User;
use App\Models\UserConsent;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    public function me(Request $request)
    {
        $authUser = $request->user('sanctum');
        if (!$authUser) {
            return response()->json(['message' => 'Não autenticado.'], 401);
        }

        $authUser->load(['images']);

        return response()->json([
            'user' => $authUser->toSessionArray(),
        ], 200);
    }

    public function index(Request $request)
    {
        $authUser = $request->user('sanctum');
        $userType = $authUser?->user_type instanceof \BackedEnum
            ? $authUser->user_type->value
            : (string) ($authUser?->user_type ?? '');

        if (!$authUser || $userType !== 'admin') {
            return response()->json([
                'message' => 'Você não tem permissão para listar usuários.',
            ], 403);
        }

        $users = User::select(['id', 'name', 'user_type', 'created_at', 'updated_at'])
            ->orderBy('id', 'asc')
            ->paginate(20);

        return response()->json([
            'users' => $users->items(),
            'data' => $users->items(),
            'total' => $users->total(),
        ], 200);
    }

    public function show(Request $request, int $id)
    {
        $authUser = $request->user('sanctum');
        $isSelf = $authUser !== null && (int) $authUser->id === $id;

        $relations = [
            'images',
            'establishment.info',
            'establishment.address',
            'establishment.images',
            'establishments.info',
            'establishments.address',
            'establishments.images',
            'establishments.categories',
            'artist.info',
            'artist.categories',
            'artist.images',
            'reviews.images',
            'reviews.reviewable',
        ];

        if ($isSelf) {
            $relations[] = 'address';
            $relations[] = 'consents';
        }

        $user = User::with($relations)->find($id);

        if (!$user) {
            return response()->json([
                'message' => 'Perfil de usuário não encontrado!'
            ], 404);
        }

        $isAdmin = (bool) ($authUser?->is_admin);
        $userStatus = $user->status instanceof \BackedEnum
            ? $user->status->value
            : (string) ($user->status ?? 'active');

        if ($userStatus !== 'active' && !$isSelf && !$isAdmin) {
            return response()->json([
                'message' => 'Perfil de usuário não encontrado!'
            ], 404);
        }

        $isAdmin = (bool) ($authUser?->is_admin);
        $userStatus = $user->status instanceof \BackedEnum
            ? $user->status->value
            : (string) ($user->status ?? 'active');

        if ($userStatus !== 'active' && !$isSelf && !$isAdmin) {
            return response()->json([
                'message' => 'Perfil de usuário não encontrado!'
            ], 404);
        }

        $userData = $this->formatUserData($user, $isSelf);

        return response()->json([
            'user' => $userData,
            'data' => $userData,
            ...$userData
        ], 200);
    }

    public function update(Request $request, int $id)
    {
        $authUser = $request->user('sanctum');
        if (!$authUser) {
            return response()->json(['message' => 'Não autenticado.'], 401);
        }

        if ((int) $authUser->id !== $id) {
            return response()->json([
                'message' => 'Você não tem permissão para editar este perfil.',
            ], 403);
        }

        $user = User::with([
            'address',
            'images',
            'establishment.info',
            'establishment.address',
            'establishment.images',
            'establishments.info',
            'establishments.address',
            'establishments.images',
            'establishments.categories',
            'artist.info',
            'artist.categories',
            'artist.images',
            'reviews.images',
            'reviews.reviewable',
            'consents',
        ])->find($id);

        if (!$user) {
            return response()->json([
                'message' => 'Usuário não encontrado!'
            ], 404);
        }

        // Normaliza e-mail para minúsculas antes da validação (PostgreSQL é case-sensitive)
        if ($request->has('email')) {
            $request->merge(['email' => mb_strtolower(trim((string) $request->input('email')))]);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => ['required', 'email', Rule::unique('users')->ignore($user->id)],
            'birth_date' => 'required|date|before_or_equal:' . now()->subYears(18)->format('Y-m-d'),
            'whatsapp' => 'nullable|string',
            'business_phone' => 'nullable|string',
            'website' => 'nullable|string',
            'profile_image' => 'nullable|image|mimes:jpeg,jpg,png,webp|max:2048',
            'address' => 'nullable|array',
            'address.street' => 'nullable|string',
            'address.number' => 'nullable|string',
            'address.complement' => 'nullable|string',
            'address.neighborhood' => 'nullable|string',
            'address.city' => 'nullable|string',
            'address.state' => 'nullable|string|max:2',
            'address.zip_code' => 'nullable|string',
            'categories' => 'nullable|array',
        ], [
            'name.required' => 'O nome é obrigatório.',
            'email.required' => 'O e-mail é obrigatório.',
            'email.email' => 'Informe um e-mail válido.',
            'email.unique' => 'Este e-mail já está sendo utilizado.',
            'birth_date.required' => 'A data de nascimento é obrigatória.',
            'birth_date.date' => 'Informe uma data de nascimento válida.',
            'birth_date.before_or_equal' => 'Você deve ter 18 anos ou mais para manter uma conta na plataforma.',
            'profile_image.image' => 'O arquivo deve ser uma imagem.',
            'profile_image.mimes' => 'A imagem deve ser no formato JPG, PNG ou WebP.',
            'profile_image.max' => 'A imagem não pode ter mais de 2 MB.',
        ]);

        $newProfileImagePath = null;
        if ($request->hasFile('profile_image')) {
            $newProfileImagePath = $request->file('profile_image')->store('profiles', 'public');

            if (!$newProfileImagePath) {
                Log::error('Falha ao salvar foto de perfil no disco público.', [
                    'user_id' => $user->id,
                ]);
                return response()->json([
                    'message' => 'Não foi possível salvar a foto de perfil no servidor.',
                ], 500);
            }
        }

        $user->name = $validated['name'];
        $user->email = $validated['email'];
        $user->date_of_birth = $validated['birth_date'];
        $user->save();

        if ($newProfileImagePath) {
            $currentAvatar = $user->images()->first();
            if ($currentAvatar) {
                if ($currentAvatar->path && Storage::disk('public')->exists($currentAvatar->path)) {
                    Storage::disk('public')->delete($currentAvatar->path);
                }
                $currentAvatar->update(['path' => $newProfileImagePath]);
            } else {
                $user->images()->create([
                    'path' => $newProfileImagePath,
                ]);
            }
        }

        $userType = $user->user_type instanceof \BackedEnum ? $user->user_type->value : (string) $user->user_type;
        $infoTarget = $userType === 'venue' ? ($user->establishment ?? $user->establishments->first()) : $user->artist;

        if ($infoTarget) {
            $cleanWhatsapp = preg_replace('/\D/', '', (string) $request->input('whatsapp', ''));
            $cleanPhone = preg_replace('/\D/', '', (string) ($request->input('business_phone') ?? $request->input('comercial_phone') ?? ''));
            $website = (string) $request->input('website', '');

            $infoData = [
                'whatsapp' => $cleanWhatsapp,
                'comercial_phone' => $cleanPhone,
                'website' => $website,
            ];

            if ($infoTarget->info) {
                $infoTarget->info->update($infoData);
            } else {
                $infoTarget->info()->create(array_merge([
                    'description' => 'Sem descrição',
                    'cnpj' => null,
                ], $infoData));
            }
        }

        if ($request->has('address') && is_array($request->input('address'))) {
            $addr = $request->input('address');
            $existingAddress = $user->address()->first();
            $existingPivot = $existingAddress?->pivot;

            $incomingPostal = preg_replace('/\D/', '', (string) ($addr['zip_code'] ?? ''));
            $postalCode = $incomingPostal !== ''
                ? $incomingPostal
                : preg_replace('/\D/', '', (string) ($existingAddress?->postal_code ?? ''));

            if ($postalCode !== '') {
                $postalCodeKey = (int) $postalCode;
                $targetAddress = Address::find($postalCodeKey);

                $incomingStreet = trim((string) ($addr['street'] ?? ''));
                $incomingNeighborhood = trim((string) ($addr['neighborhood'] ?? ''));
                $incomingCity = trim((string) ($addr['city'] ?? ''));
                $incomingState = strtoupper(trim((string) ($addr['state'] ?? '')));

                $street = $incomingStreet !== '' ? $incomingStreet : ($targetAddress?->street ?? $existingAddress?->street ?? '');
                $neighborhood = $incomingNeighborhood !== '' ? $incomingNeighborhood : ($targetAddress?->neighborhood ?? $existingAddress?->neighborhood ?? '');
                $city = $incomingCity !== '' ? $incomingCity : ($targetAddress?->city ?? $existingAddress?->city ?? '');
                $abbrState = $incomingState !== ''
                    ? substr($incomingState, 0, 2)
                    : ($targetAddress?->abbreviation_state ?? $existingAddress?->abbreviation_state ?? 'SP');
                $fullState = ($targetAddress && strlen((string) $targetAddress->state) > 2 && $abbrState === $targetAddress->abbreviation_state)
                    ? $targetAddress->state
                    : ($incomingState !== '' ? $abbrState : ($targetAddress?->state ?? $existingAddress?->state ?? $abbrState));

                Address::updateOrCreate(
                    ['postal_code' => $postalCodeKey],
                    [
                        'street' => $street,
                        'neighborhood' => $neighborhood,
                        'city' => $city,
                        'abbreviation_state' => $abbrState,
                        'state' => $fullState,
                    ]
                );

                $hasNumber = array_key_exists('number', $addr) && trim((string) $addr['number']) !== '';
                $numDigits = $hasNumber ? preg_replace('/\D/', '', (string) $addr['number']) : '';
                $number = $hasNumber && $numDigits !== '' ? (int) $numDigits : $existingPivot?->number;

                $hasComplement = array_key_exists('complement', $addr) && trim((string) $addr['complement']) !== '';
                $complement = $hasComplement ? trim((string) $addr['complement']) : $existingPivot?->complement;

                $lat = array_key_exists('lat', $addr) && $addr['lat'] !== null && $addr['lat'] !== ''
                    ? (float) $addr['lat']
                    : $existingPivot?->lat;
                $lng = array_key_exists('lng', $addr) && $addr['lng'] !== null && $addr['lng'] !== ''
                    ? (float) $addr['lng']
                    : $existingPivot?->lng;

                // Usa chave inteira para evitar detach silencioso no sync() com CEPs iniciados em 0
                $user->address()->sync([
                    $postalCodeKey => [
                        'number' => $number,
                        'complement' => $complement,
                        'lat' => $lat,
                        'lng' => $lng,
                    ],
                ]);
            }
        }

        if ($user->artist && $request->has('categories')) {
            $categories = (array) $request->input('categories', []);
            $user->artist->categories()->sync($categories);
        }

        $user->load([
            'address',
            'images',
            'establishment.info',
            'establishment.address',
            'establishment.images',
            'establishments.info',
            'establishments.address',
            'artist.info',
            'artist.categories',
            'artist.images',
            'consents',
        ]);

        $userData = $this->formatUserData($user, true);

        return response()->json([
            'message' => 'Perfil atualizado com sucesso!',
            'user' => $user->toSessionArray(),
            'data' => $userData,
        ], 200);
    }

    /**
     * Exclusão definitiva da conta e remoção dos dados/arquivos pessoais (LGPD Art. 18, VI).
     */
    public function destroy(Request $request, int $id)
    {
        $authUser = $request->user('sanctum');
        if (!$authUser) {
            return response()->json(['message' => 'Não autenticado.'], 401);
        }

        if ((int) $authUser->id !== $id) {
            return response()->json([
                'message' => 'Você não tem permissão para excluir esta conta.',
            ], 403);
        }

        $user = User::with([
            'images',
            'info',
            'artist.images',
            'artist.documents',
            'artist.links',
            'artist.info',
            'artist.reviews.images',
            'establishments.images',
            'establishments.info',
            'establishments.events.images',
            'establishments.events.reviews.images',
            'establishments.reviews.images',
            'reviews.images',
        ])->find($id);

        if (!$user) {
            return response()->json([
                'message' => 'Usuário não encontrado!'
            ], 404);
        }

        $filesToDelete = [];

        try {
            DB::transaction(function () use ($user, &$filesToDelete) {
                // 1) Revoga todos os tokens de acesso Sanctum
                $user->tokens()->delete();

                // 2) Retenção mínima anonimizada da prova de consentimento (LGPD Art. 16, I)
                $subjectHash = User::blindIndex("erased-user:{$user->id}");
                $user->consents()->update([
                    'user_id' => null,
                    'subject_hash' => $subjectHash,
                    'ip_address' => null,
                    'user_agent' => null,
                    'erased_at' => now(),
                ]);

                // 3) Remove avaliações feitas pelo usuário (e suas imagens)
                foreach ($user->reviews as $review) {
                    foreach ($review->images as $image) {
                        if ($image->path) {
                            $filesToDelete[] = $image->path;
                        }
                        $image->delete();
                    }
                    $review->delete();
                }

                // 4) Remove dados do artista (documentos, imagens, links, categorias, redes, info, reviews recebidas)
                if ($user->artist) {
                    $artist = $user->artist;

                    foreach ($artist->images as $image) {
                        if ($image->path) {
                            $filesToDelete[] = $image->path;
                        }
                        $image->delete();
                    }

                    foreach ($artist->documents as $document) {
                        if ($document->path) {
                            $filesToDelete[] = $document->path;
                        }
                        $document->delete();
                    }

                    foreach ($artist->reviews as $review) {
                        foreach ($review->images as $image) {
                            if ($image->path) {
                                $filesToDelete[] = $image->path;
                            }
                            $image->delete();
                        }
                        $review->delete();
                    }

                    $artist->links()->delete();
                    $artist->categories()->detach();
                    $artist->socialMedias()->detach();
                    $artist->events()->detach();
                    $artist->info()?->delete();
                    $artist->delete();
                }

                // 5) Remove estabelecimentos e eventos vinculados
                foreach ($user->establishments as $establishment) {
                    $this->purgeEstablishment($establishment, $filesToDelete);
                }

                // 6) Remove imagens, info e endereços do usuário
                foreach ($user->images as $image) {
                    if ($image->path) {
                        $filesToDelete[] = $image->path;
                    }
                    $image->delete();
                }

                $user->info()?->delete();
                $user->address()->detach();

                // Limpa eventuais tokens de recuperação de senha pendentes
                if ($user->email) {
                    DB::table('password_reset_tokens')->where('email', $user->email)->delete();
                }

                // 7) Exclui o usuário
                $user->delete();
            });
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'Não foi possível excluir a conta agora. Tente novamente em instantes.',
            ], 500);
        }

        // Remove arquivos físicos somente após commit bem-sucedido
        foreach (array_unique($filesToDelete) as $path) {
            if (Storage::disk('public')->exists($path)) {
                Storage::disk('public')->delete($path);
            }
            if (Storage::disk('local')->exists($path)) {
                Storage::disk('local')->delete($path);
            }
        }

        return response()->json([
            'message' => 'Conta e dados pessoais excluídos com sucesso.',
        ], 200);
    }

    public function export(Request $request)
    {
        $authUser = $request->user('sanctum');
        if (!$authUser) {
            return response()->json(['message' => 'Não autenticado.'], 401);
        }

        $user = User::with([
            'address',
            'images',
            'consents',
            'artist.info',
            'artist.categories',
            'artist.links',
            'artist.socialMedias',
            'artist.documents',
            'artist.images',
            'establishments.info',
            'establishments.address',
            'establishments.categories',
            'establishments.infrastructures',
            'establishments.socialMedias',
            'establishments.events',
            'reviews.images',
        ])->find($authUser->id);

        if (!$user) {
            return response()->json(['message' => 'Usuário não encontrado.'], 404);
        }

        $userType = $user->user_type instanceof \BackedEnum
            ? $user->user_type->value
            : (string) $user->user_type;

        $payload = [
            'exported_at' => now()->toIso8601String(),
            'account' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'user_type' => $userType,
                'cpf' => $user->cpf,
                'date_of_birth' => $user->date_of_birth?->format('Y-m-d'),
                'created_at' => $user->created_at?->toIso8601String(),
                'updated_at' => $user->updated_at?->toIso8601String(),
            ],
            'addresses' => $user->address->map(fn ($addr) => [
                'postal_code' => $addr->postal_code,
                'street' => $addr->street,
                'number' => $addr->pivot?->number,
                'complement' => $addr->pivot?->complement,
                'neighborhood' => $addr->neighborhood,
                'city' => $addr->city,
                'state' => $addr->state,
                'lat' => $addr->pivot?->lat,
                'lng' => $addr->pivot?->lng,
            ])->values()->all(),
            'consents' => $user->consents->map(fn ($consent) => [
                'consent_type' => $consent->consent_type,
                'version' => $consent->version,
                'accepted' => $consent->accepted,
                'accepted_at' => $consent->accepted_at?->toIso8601String(),
                'revoked_at' => $consent->revoked_at?->toIso8601String(),
            ])->values()->all(),
            'artist_profile' => $user->artist ? [
                'artistic_name' => $user->artist->artistic_name,
                'spotify' => $user->artist->spotify,
                'fee' => $user->artist->fee,
                'has_cnpj' => $user->artist->has_cnpj,
                'has_mei' => $user->artist->has_mei,
                'available_hire' => $user->artist->available_hire,
                'issues_invoice' => $user->artist->issues_invoice,
                'description' => $user->artist->info?->description,
                'whatsapp' => $user->artist->info?->whatsapp,
                'comercial_phone' => $user->artist->info?->comercial_phone,
                'website' => $user->artist->info?->website,
                'cnpj' => $user->artist->info?->cnpj,
                'categories' => $user->artist->categories->pluck('name')->values()->all(),
                'social_medias' => $user->artist->socialMedias->map(fn ($sm) => ['platform' => $sm->name, 'access' => $sm->pivot?->access])->values()->all(),
                'links' => $user->artist->links->map(fn ($l) => ['type' => $l->type, 'url' => $l->url])->values()->all(),
                'documents' => $user->artist->documents->map(fn ($d) => ['id' => $d->id, 'type' => $d->type, 'filename' => basename((string) $d->path)])->values()->all(),
            ] : null,
            'establishments' => $user->establishments->map(fn ($est) => [
                'id' => $est->id,
                'name' => $est->name,
                'capacity' => $est->capacity,
                'status' => $est->status,
                'description' => $est->info?->description,
                'whatsapp' => $est->info?->whatsapp,
                'comercial_phone' => $est->info?->comercial_phone,
                'website' => $est->info?->website,
                'cnpj' => $est->info?->cnpj,
                'categories' => $est->categories->pluck('name')->values()->all(),
                'infrastructures' => $est->infrastructures->pluck('name')->values()->all(),
                'social_medias' => $est->socialMedias->map(fn ($sm) => ['platform' => $sm->name, 'access' => $sm->pivot?->access])->values()->all(),
                'events' => $est->events->map(fn ($ev) => [
                    'id' => $ev->id,
                    'name' => $ev->name,
                    'description' => $ev->description,
                    'value' => $ev->value,
                    'start_time' => $ev->start_time,
                    'end_time' => $ev->end_time,
                ])->values()->all(),
            ])->values()->all(),
            'reviews_authored' => $user->reviews->map(fn ($rev) => [
                'id' => $rev->id,
                'rating' => $rev->rating,
                'comment' => $rev->comment,
                'created_at' => $rev->created_at?->toIso8601String(),
            ])->values()->all(),
        ];

        $json = json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        return response($json, 200, [
            'Content-Type' => 'application/json; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="cenaviva-meus-dados.json"',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function consents(Request $request)
    {
        $authUser = $request->user('sanctum');
        if (!$authUser) {
            return response()->json(['message' => 'Não autenticado.'], 401);
        }

        return response()->json([
            'data' => $authUser->consents()->orderByDesc('created_at')->get(),
        ], 200);
    }

    public function storeConsent(Request $request)
    {
        $authUser = $request->user('sanctum');
        if (!$authUser) {
            return response()->json(['message' => 'Não autenticado.'], 401);
        }

        $validated = $request->validate([
            'consent_type' => ['required', 'string', Rule::in(['terms_and_privacy', 'marketing', 'cookies_analytics'])],
            'accepted' => 'required|boolean',
        ], [
            'consent_type.in' => 'Tipo de consentimento inválido.',
        ]);

        // Termos obrigatórios não podem ser revogados mantendo a conta ativa (use exclusão de conta)
        if ($validated['consent_type'] === 'terms_and_privacy' && !$validated['accepted']) {
            return response()->json([
                'message' => 'Para revogar os Termos de Uso e Privacidade obrigatórios, exclua sua conta.',
            ], 422);
        }

        $consent = UserConsent::create([
            'user_id' => $authUser->id,
            'consent_type' => $validated['consent_type'],
            'version' => AuthController::PRIVACY_POLICY_VERSION,
            'accepted' => (bool) $validated['accepted'],
            'accepted_at' => $validated['accepted'] ? now() : null,
            'revoked_at' => $validated['accepted'] ? null : now(),
            'ip_address' => $request->ip(),
            'user_agent' => substr((string) $request->userAgent(), 0, 512),
        ]);

        return response()->json([
            'message' => 'Preferência de consentimento registrada.',
            'data' => $consent,
        ], 201);
    }

    private function purgeEstablishment(Establishment $establishment, array &$filesToDelete): void
    {
        foreach ($establishment->events as $event) {
            foreach ($event->images as $image) {
                if ($image->path) {
                    $filesToDelete[] = $image->path;
                }
                $image->delete();
            }

            foreach ($event->reviews as $review) {
                foreach ($review->images as $image) {
                    if ($image->path) {
                        $filesToDelete[] = $image->path;
                    }
                    $image->delete();
                }
                $review->delete();
            }

            $event->artists()->detach();
            $event->delete();
        }

        foreach ($establishment->images as $image) {
            if ($image->path) {
                $filesToDelete[] = $image->path;
            }
            $image->delete();
        }

        foreach ($establishment->reviews as $review) {
            foreach ($review->images as $image) {
                if ($image->path) {
                    $filesToDelete[] = $image->path;
                }
                $image->delete();
            }
            $review->delete();
        }

        $establishment->categories()->detach();
        $establishment->infrastructures()->detach();
        $establishment->socialMedias()->detach();
        $establishment->address()->detach();
        $establishment->info()?->delete();
        $establishment->delete();
    }

    private function formatUserData(User $user, bool $isSelf): array
    {
        $userType = $user->user_type instanceof \BackedEnum ? $user->user_type->value : (string) $user->user_type;

        $userData = [
            'id' => $user->id,
            'name' => $user->name,
            'user_type' => $userType,
            'created_at' => $user->created_at,
            'updated_at' => $user->updated_at,
        ];

        // Dados privados apenas para o próprio titular autenticado
        if ($isSelf) {
            $userData['email'] = $user->email;
            $userData['cpf'] = $user->cpf;
            $userData['masked_cpf'] = $user->maskedCpf();
            $userData['date_of_birth'] = $user->date_of_birth?->format('Y-m-d');
            $userData['address'] = $user->relationLoaded('address') ? $user->address->toArray() : [];
            $userData['consents'] = $user->relationLoaded('consents') ? $user->consents->toArray() : [];
        }

        if ($user->relationLoaded('images') && $user->images->isNotEmpty()) {
            $avatar = $user->images->first();
            if ($avatar) {
                $userData['profile_image'] = $avatar->path;
            }
        }

        if ($user->relationLoaded('establishments')) {
            $userData['establishments'] = $user->establishments->map(function (Establishment $est) {
                return [
                    'id' => $est->id,
                    'name' => $est->name,
                    'capacity' => $est->capacity,
                    'status' => $est->status,
                    'address' => $est->address->toArray(),
                    'images' => $est->images->toArray(),
                    'categories' => $est->categories->toArray(),
                ];
            })->values()->all();
        }

        if ($userType === 'venue') {
            $establishment = $user->establishment ?? $user->establishments->first();
            $info = $establishment?->info;

            $userData['whatsapp'] = $info?->whatsapp;
            $userData['commercial_phone'] = $info?->comercial_phone;
            $userData['business_phone'] = $info?->comercial_phone;
            $userData['website'] = $info?->website;
            if ($isSelf) {
                $userData['cnpj'] = $info?->cnpj;
                if (empty($userData['address']) && $establishment && $establishment->address->isNotEmpty()) {
                    $userData['address'] = $establishment->address->toArray();
                }
            }

            if (empty($userData['profile_image']) && $establishment && $establishment->images->isNotEmpty()) {
                $userData['profile_image'] = $establishment->images->first()?->path;
            }
        }

        if ($userType === 'artist' && $user->artist) {
            $artist = $user->artist;
            $info = $artist->info;

            $userData['commercial_phone'] = $info?->comercial_phone;
            $userData['business_phone'] = $info?->comercial_phone;
            $userData['whatsapp'] = $info?->whatsapp;
            $userData['website'] = $info?->website;
            if ($isSelf) {
                $userData['cnpj'] = $info?->cnpj;
            }

            if ($artist->categories && $artist->categories->isNotEmpty()) {
                $userData['categories'] = $artist->categories->toArray();
            }

            if (empty($userData['profile_image']) && $artist->images && $artist->images->isNotEmpty()) {
                $userData['profile_image'] = $artist->images->first()?->path;
            }
        }

        if ($user->relationLoaded('reviews')) {
            $userData['top_reviews'] = $user->reviews
                ->sortByDesc(fn ($review) => [$review->rating, optional($review->created_at)->timestamp ?? 0])
                ->take(6)
                ->values()
                ->map(function ($review) {
                    $item = $review->toArray();
                    $reviewable = $review->reviewable;
                    $type = match ($review->reviewable_type) {
                        \App\Models\Establishment::class => 'establishment',
                        \App\Models\Artist::class => 'artist',
                        \App\Models\Event::class => 'event',
                        default => '',
                    };
                    $item['target_type'] = $type;
                    $item['target_name'] = $reviewable?->artistic_name ?? $reviewable?->name ?? '';
                    if ($type === 'event' && $reviewable) {
                        $item['target_establishment_id'] = $reviewable->establishment_id ?? null;
                    }
                    return $item;
                })
                ->all();
        }

        return $userData;
    }
}
