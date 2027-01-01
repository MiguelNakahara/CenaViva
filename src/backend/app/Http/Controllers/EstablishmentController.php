<?php

namespace App\Http\Controllers;

use App\Enums\EstablishmentStatus;
use App\Models\Address;
use App\Models\Establishment;
use App\Models\SocialMedia;
use App\Models\User;
use App\Support\DocumentValidator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class EstablishmentController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $establishments = Establishment::select(['id', 'name', 'capacity', 'status', 'created_at'])
            ->where('status', EstablishmentStatus::ACTIVE->value)
            ->whereHas('user', fn ($q) => $q->where('status', 'active'))
            ->with([
                'images:id,imageable_id,imageable_type,path',
                'address:postal_code,street,neighborhood,city',
                'categories:id,name',
            ])
            ->withAvg('reviews', 'rating')
            ->orderByDesc('reviews_avg_rating')
            ->orderByDesc('created_at')
            ->limit(20)
            ->get();

        return response()->json([
            'establishments' => $establishments,
            'data' => $establishments,
        ]);
    }

    public function topEstablishments(){
        $topEstablishments = Establishment::query()->withAvg('reviews', 'reviewable.rating')->orderByDesc('reviews_avg_rating')->take(10);

        return response()->json([
            'top_establishments' => $topEstablishments
        ]);
    }

    public function myEstablishments(Request $request, int $id){
        $authUser = $request->user('sanctum');
        if (!$authUser) {
            return response()->json(['message' => 'Não autenticado.'], 401);
        }

        if ((int) $authUser->id !== $id) {
            return response()->json(['message' => 'Você não tem permissão para ver estes estabelecimentos.'], 403);
        }

        $establishments = Establishment::where('user_id', $id)->with(['infrastructures', 'categories', 'address', 'socialMedias', 'images', 'info'])->get();

        return response()->json($establishments);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $authUser = $request->user('sanctum');
        if (!$authUser) {
            return response()->json([
                'message' => 'Sua sessão expirou. Faça login novamente para cadastrar um estabelecimento.',
            ], 401);
        }

        $requestedUserId = $request->input('user_id');
        if ($requestedUserId !== null && (int) $requestedUserId !== (int) $authUser->id) {
            return response()->json([
                'message' => 'Você não tem permissão para cadastrar estabelecimento para outro usuário.',
            ], 403);
        }

        $user = User::find((int) $authUser->id);

        if (!$user) {
            return response()->json([
                'message' => 'Usuário responsável não encontrado.',
            ], 404);
        }

        $validated = $request->validate([
            // Estabelecimento
            'venueName' => 'required|string|max:255',
            'venueDescription' => 'required|string|max:600',
            'capacity' => 'required|integer|min:1',
            'cnpj' => 'required|string|max:18',

            // Endereço e coordenadas
            'postal_code' => 'required|string|max:20',
            'number' => 'required|string|max:20',
            'complement' => 'nullable|string|max:255',
            'street' => 'nullable|string|max:255',
            'neighborhood' => 'nullable|string|max:255',
            'city' => 'required|string|max:255',
            'abbreviation_state' => 'required|string|max:2',
            'state' => 'required|string|max:100',
            'lat' => 'required|numeric|between:-90,90',
            'lng' => 'required|numeric|between:-180,180',

            // Contatos
            'comercial_phone' => 'required|string|max:20',
            'whatsapp' => 'required|string|max:20',
            'website' => 'nullable|url:http,https|max:255',

            // Relacionamentos
            'categories' => 'nullable|array',
            'categories.*' => 'integer|exists:establishment_categories,id',
            'infrastructures' => 'nullable|array',
            'infrastructures.*' => 'integer|exists:infrastructures,id',
            'socialMedia' => 'nullable|array',
            'socialMedia.*' => 'nullable|string|max:255',

            // Fotos
            'venuePhotos' => 'nullable|array',
            'venuePhotos.*' => 'image|mimes:jpeg,jpg,png,webp|max:2048',
        ], [
            'venueName.required' => 'O nome do estabelecimento é obrigatório.',
            'venueDescription.required' => 'A descrição do espaço é obrigatória.',
            'venueDescription.max' => 'A descrição deve ter no máximo 600 caracteres.',
            'capacity.required' => 'A capacidade estimada é obrigatória.',
            'capacity.integer' => 'A capacidade deve ser um número inteiro.',
            'capacity.min' => 'A capacidade deve ser de pelo menos 1 pessoa.',
            'cnpj.required' => 'O CNPJ é obrigatório.',
            'postal_code.required' => 'O CEP é obrigatório.',
            'number.required' => 'O número é obrigatório.',
            'street.required' => 'A rua é obrigatória.',
            'neighborhood.required' => 'O bairro é obrigatório.',
            'city.required' => 'A cidade é obrigatória.',
            'abbreviation_state.required' => 'A sigla do estado é obrigatória.',
            'state.required' => 'O estado é obrigatório.',
            'lat.required' => 'A latitude é obrigatória.',
            'lat.numeric' => 'A latitude deve ser um valor numérico.',
            'lat.between' => 'A latitude deve estar entre -90 e 90.',
            'lng.required' => 'A longitude é obrigatória.',
            'lng.numeric' => 'A longitude deve ser um valor numérico.',
            'lng.between' => 'A longitude deve estar entre -180 e 180.',
            'comercial_phone.required' => 'O telefone comercial é obrigatório.',
            'whatsapp.required' => 'O WhatsApp é obrigatório.',
            'website.url' => 'Informe um endereço de site válido.',
            'categories.*.exists' => 'Uma das categorias selecionadas é inválida.',
            'infrastructures.*.exists' => 'Um dos itens de infraestrutura selecionados é inválido.',
            'venuePhotos.*.image' => 'Cada arquivo enviado deve ser uma imagem válida.',
            'venuePhotos.*.mimes' => 'As imagens devem estar nos formatos JPG, PNG ou WebP.',
            'venuePhotos.*.max' => 'Cada imagem deve ter no máximo 2 MB.',
        ]);

        $cleanCnpj = DocumentValidator::onlyDigits($validated['cnpj']);
        if (!DocumentValidator::isValidCnpj($cleanCnpj)) {
            return response()->json([
                'message' => 'O CNPJ informado é inválido.',
                'errors' => ['cnpj' => ['Informe um CNPJ válido.']],
            ], 422);
        }
        $validated['cnpj'] = $cleanCnpj;

        $postalCode = preg_replace('/\D/', '', $validated['postal_code']);
        if ($postalCode === '') {
            return response()->json([
                'message' => 'O CEP informado é inválido.',
                'errors' => ['postal_code' => ['Informe um CEP válido.']],
            ], 422);
        }

        $storedPaths = [];
        $establishment = null;

        try {
            $establishment = DB::transaction(function () use ($request, $user, $validated, $postalCode, &$storedPaths) {
                $created = $user->establishments()->create([
                    'name' => $validated['venueName'],
                    'capacity' => (int) $validated['capacity'],
                    'status' => EstablishmentStatus::ACTIVE->value,
                ]);

                // Endereço e coordenadas
                $postalCodeKey = (int) $postalCode;
                $existingAddress = Address::find($postalCodeKey);
                $cep = Address::updateOrCreate(
                    ['postal_code' => $postalCodeKey],
                    [
                        'street' => trim((string) ($validated['street'] ?? '')) !== '' ? trim((string) $validated['street']) : ($existingAddress?->street ?? ''),
                        'neighborhood' => trim((string) ($validated['neighborhood'] ?? '')) !== '' ? trim((string) $validated['neighborhood']) : ($existingAddress?->neighborhood ?? ''),
                        'city' => trim((string) ($validated['city'] ?? '')) !== '' ? trim((string) $validated['city']) : ($existingAddress?->city ?? ''),
                        'abbreviation_state' => strtoupper($validated['abbreviation_state']),
                        'state' => $validated['state'],
                    ]
                );

                $numberDigits = preg_replace('/\D/', '', $validated['number']);
                $created->address()->sync([
                    $postalCodeKey => [
                        'number' => $numberDigits !== '' ? (int) $numberDigits : null,
                        'complement' => !empty($validated['complement']) ? $validated['complement'] : null,
                        'lat' => (float) $validated['lat'],
                        'lng' => (float) $validated['lng'],
                    ],
                ]);

                // Informações complementares
                $created->info()->create([
                    'comercial_phone' => preg_replace('/\D/', '', $validated['comercial_phone']),
                    'whatsapp' => preg_replace('/\D/', '', $validated['whatsapp']),
                    'website' => !empty($validated['website']) ? $validated['website'] : null,
                    'description' => $validated['venueDescription'],
                    'cnpj' => preg_replace('/\D/', '', $validated['cnpj']),
                ]);

                // Redes sociais (espera socialMedia[NomeDaRede] = acesso)
                $socialMedias = $validated['socialMedia'] ?? [];
                if (!empty($socialMedias)) {
                    $databaseMedias = SocialMedia::whereIn('name', array_keys($socialMedias))->get();
                    $sync = [];

                    foreach ($databaseMedias as $media) {
                        $access = trim((string) ($socialMedias[$media->name] ?? ''));
                        if ($access !== '') {
                            $sync[$media->id] = ['access' => $access];
                        }
                    }

                    if (!empty($sync)) {
                        $created->socialMedias()->sync($sync);
                    }
                }

                // Categorias e infraestrutura
                if (!empty($validated['categories'])) {
                    $created->categories()->sync($validated['categories']);
                }

                if (!empty($validated['infrastructures'])) {
                    $created->infrastructures()->sync($validated['infrastructures']);
                }

                // Fotos
                if ($request->hasFile('venuePhotos')) {
                    foreach ($request->file('venuePhotos') as $photo) {
                        $path = $photo->store('establishments/images', 'public');
                        $storedPaths[] = $path;
                        $created->images()->create([
                            'path' => $path,
                        ]);
                    }
                }

                return $created;
            });
        } catch (\Throwable $e) {
            foreach ($storedPaths as $path) {
                if (Storage::disk('public')->exists($path)) {
                    Storage::disk('public')->delete($path);
                }
            }

            return response()->json([
                'message' => 'Erro ao cadastrar o estabelecimento. Tente novamente.',
            ], 500);
        }

        $establishment->load([
            'infrastructures',
            'categories',
            'address',
            'socialMedias',
            'images',
            'info',
            'user',
        ]);

        return response()->json([
            'message' => 'Estabelecimento cadastrado com sucesso!',
            'data' => $establishment,
        ], 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(Request $request, int $id)
    {
        $establishment = Establishment::with([
            'infrastructures',
            'categories',
            'address',
            'socialMedias',
            'images',
            'info',
            'user:id,name,user_type,status',
            'reviews.user:id,name,user_type',
            'reviews.images',
        ])->find($id);

        if (!$establishment) {
            return response()->json([
                'message' => 'Estabelecimento não encontrado!'
            ], 404);
        }

        $authUser = $request->user('sanctum');
        $isOwner = $authUser && (int) $authUser->id === (int) $establishment->user_id;
        $isAdmin = (bool) ($authUser?->is_admin);
        $estStatus = $establishment->status instanceof \BackedEnum
            ? $establishment->status->value
            : (string) ($establishment->status ?? 'active');
        $ownerStatus = $establishment->user?->status instanceof \BackedEnum
            ? $establishment->user->status->value
            : (string) ($establishment->user?->status ?? 'active');

        if (($estStatus !== EstablishmentStatus::ACTIVE->value || $ownerStatus !== 'active') && !$isOwner && !$isAdmin) {
            return response()->json([
                'message' => 'Estabelecimento não encontrado!'
            ], 404);
        }

        if ($isOwner && $establishment->info) {
            $establishment->info->makeVisible(['cnpj']);
        }

        return response()->json([
            'data' => $establishment,
        ], 200);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, int $id)
    {
        $establishment = Establishment::with([
            'infrastructures',
            'categories',
            'address',
            'socialMedias',
            'images',
            'info',
            'user',
        ])->find($id);

        if (!$establishment) {
            return response()->json([
                'message' => 'Estabelecimento não encontrado!'
            ], 404);
        }

        $authUser = $request->user('sanctum');
        if (!$authUser) {
            return response()->json([
                'message' => 'Sua sessão expirou. Faça login novamente.'
            ], 401);
        }

        if ((int) $establishment->user_id !== (int) $authUser->id) {
            return response()->json([
                'message' => 'Você não tem permissão para editar este estabelecimento.'
            ], 403);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string|max:600',
            'capacity' => 'required|integer|min:1',

            // Endereço e coordenadas
            'street' => 'nullable|string|max:255',
            'number' => 'nullable|string|max:20',
            'complement' => 'nullable|string|max:255',
            'neighborhood' => 'nullable|string|max:255',
            'city' => 'nullable|string|max:255',
            'state' => 'nullable|string|max:2',
            'postal_code' => 'nullable|string|max:20',
            'lat' => 'nullable|numeric|between:-90,90',
            'lng' => 'nullable|numeric|between:-180,180',

            // Contatos e CNPJ
            'whatsapp' => 'nullable|string|max:20',
            'comercial_phone' => 'nullable|string|max:20',
            'website' => 'nullable|url:http,https|max:255',
            'cnpj' => 'nullable|string|max:18',

            // Relacionamentos
            'categories' => 'nullable|array',
            'categories.*' => 'integer|exists:establishment_categories,id',
            'infrastructures' => 'nullable|array',
            'infrastructures.*' => 'integer|exists:infrastructures,id',
            'social_medias' => 'nullable|array',
            'social_medias.*' => 'nullable|string|max:255',

            // Imagens
            'images' => 'nullable|array',
            'images.*' => 'image|mimes:jpeg,jpg,png,webp|max:2048',
            'removed_images' => 'nullable|array',
            'removed_images.*' => 'integer',
        ], [
            'name.required' => 'O nome do estabelecimento é obrigatório.',
            'name.max' => 'O nome do estabelecimento deve ter no máximo 255 caracteres.',
            'description.max' => 'A descrição deve ter no máximo 600 caracteres.',
            'capacity.required' => 'A capacidade estimada é obrigatória.',
            'capacity.integer' => 'A capacidade deve ser um número inteiro.',
            'capacity.min' => 'A capacidade deve ser de pelo menos 1 pessoa.',
            'state.max' => 'A UF deve ter no máximo 2 caracteres.',
            'lat.numeric' => 'A latitude deve ser um valor numérico.',
            'lat.between' => 'A latitude deve estar entre -90 e 90.',
            'lng.numeric' => 'A longitude deve ser um valor numérico.',
            'lng.between' => 'A longitude deve estar entre -180 e 180.',
            'website.url' => 'Informe um endereço de website válido.',
            'categories.*.exists' => 'Uma das categorias selecionadas é inválida.',
            'infrastructures.*.exists' => 'Um dos itens de infraestrutura selecionados é inválido.',
            'images.*.image' => 'Cada arquivo enviado deve ser uma imagem válida.',
            'images.*.mimes' => 'As imagens devem estar nos formatos JPG, PNG ou WebP.',
            'images.*.max' => 'Cada imagem deve ter no máximo 2 MB.',
        ]);

        $hasCnpjInput = $request->has('cnpj');
        $cleanCnpjValidation = DocumentValidator::onlyDigits((string) ($validated['cnpj'] ?? ''));
        if ($hasCnpjInput && $cleanCnpjValidation !== '' && !DocumentValidator::isValidCnpj($cleanCnpjValidation)) {
            return response()->json([
                'message' => 'O CNPJ informado é inválido.',
                'errors' => ['cnpj' => ['Informe um CNPJ válido.']],
            ], 422);
        }

        $pathsToDelete = [];
        $storedPaths = [];

        try {
            DB::transaction(function () use ($request, $establishment, $validated, $hasCnpjInput, $cleanCnpjValidation, &$pathsToDelete, &$storedPaths) {
                // Dados principais (não permite alterar status via edição do proprietário)
                $establishment->update([
                    'name' => $validated['name'],
                    'capacity' => $validated['capacity'],
                ]);

                // Informações complementares (infos)
                $cleanWhatsapp = preg_replace('/\D/', '', (string) ($validated['whatsapp'] ?? ''));
                $cleanPhone = preg_replace('/\D/', '', (string) ($validated['comercial_phone'] ?? ''));

                $infoData = [
                    'description' => $validated['description'] ?? '',
                    'whatsapp' => $cleanWhatsapp !== '' ? $cleanWhatsapp : null,
                    'comercial_phone' => $cleanPhone !== '' ? $cleanPhone : null,
                    'website' => !empty($validated['website']) ? $validated['website'] : null,
                ];

                // Só altera CNPJ quando explicitamente enviado e não vazio (evita zerar em edições parciais)
                if ($hasCnpjInput && $cleanCnpjValidation !== '') {
                    $infoData['cnpj'] = $cleanCnpjValidation;
                }

                if ($establishment->info) {
                    $establishment->info->update($infoData);
                } else {
                    $establishment->info()->create($infoData);
                }

                // Endereço e coordenadas (addresses + addressables)
                $postalCode = preg_replace('/\D/', '', (string) ($validated['postal_code'] ?? ''));
                if ($postalCode !== '') {
                    $postalCodeKey = (int) $postalCode;
                    $existingAddress = Address::find($postalCodeKey);
                    $stateCode = strtoupper(trim((string) ($validated['state'] ?? '')));
                    $abbrState = $stateCode !== '' ? $stateCode : ($existingAddress?->abbreviation_state ?? 'SP');
                    $fullState = ($existingAddress && strlen((string) $existingAddress->state) > 2 && $abbrState === $existingAddress->abbreviation_state)
                        ? $existingAddress->state
                        : $abbrState;

                    $address = Address::updateOrCreate(
                        ['postal_code' => $postalCodeKey],
                        [
                            'street' => $validated['street'] ?? $existingAddress?->street ?? '',
                            'neighborhood' => $validated['neighborhood'] ?? $existingAddress?->neighborhood ?? '',
                            'city' => $validated['city'] ?? $existingAddress?->city ?? '',
                            'abbreviation_state' => $abbrState,
                            'state' => $fullState,
                        ]
                    );

                    $numberDigits = preg_replace('/\D/', '', (string) ($validated['number'] ?? ''));
                    $lat = isset($validated['lat']) && $validated['lat'] !== '' ? (float) $validated['lat'] : null;
                    $lng = isset($validated['lng']) && $validated['lng'] !== '' ? (float) $validated['lng'] : null;

                    $establishment->address()->sync([
                        $postalCodeKey => [
                            'number' => $numberDigits !== '' ? (int) $numberDigits : null,
                            'complement' => !empty($validated['complement']) ? $validated['complement'] : null,
                            'lat' => $lat,
                            'lng' => $lng,
                        ],
                    ]);
                }

                // Categorias
                if ($request->has('categories')) {
                    $establishment->categories()->sync($validated['categories'] ?? []);
                } elseif ($request->boolean('clear_categories')) {
                    $establishment->categories()->detach();
                }

                // Infraestruturas
                if ($request->has('infrastructures')) {
                    $establishment->infrastructures()->sync($validated['infrastructures'] ?? []);
                } elseif ($request->boolean('clear_infrastructures')) {
                    $establishment->infrastructures()->detach();
                }

                // Redes sociais
                if ($request->has('social_medias')) {
                    $syncSocials = [];
                    foreach ($validated['social_medias'] ?? [] as $socialMediaId => $access) {
                        $cleanAccess = trim((string) $access);
                        if ($cleanAccess !== '') {
                            $syncSocials[$socialMediaId] = ['access' => $cleanAccess];
                        }
                    }
                    $establishment->socialMedias()->sync($syncSocials);
                }

                // Remoção de imagens existentes (somente as pertencentes a este estabelecimento)
                if (!empty($validated['removed_images'])) {
                    $imagesToRemove = $establishment->images()
                        ->whereIn('id', $validated['removed_images'])
                        ->get();

                    foreach ($imagesToRemove as $image) {
                        if ($image->path) {
                            $pathsToDelete[] = $image->path;
                        }
                        $image->delete();
                    }
                }

                // Upload de novas imagens
                if ($request->hasFile('images')) {
                    foreach ($request->file('images') as $imageFile) {
                        $path = $imageFile->store('establishments/images', 'public');
                        $storedPaths[] = $path;
                        $establishment->images()->create([
                            'path' => $path,
                        ]);
                    }
                }
            });
        } catch (\Throwable $e) {
            foreach ($storedPaths as $path) {
                if (Storage::disk('public')->exists($path)) {
                    Storage::disk('public')->delete($path);
                }
            }

            return response()->json([
                'message' => 'Erro ao atualizar o estabelecimento. Tente novamente.',
            ], 500);
        }

        // Remove os arquivos antigos somente após o commit da transação
        foreach ($pathsToDelete as $path) {
            if (Storage::disk('public')->exists($path)) {
                Storage::disk('public')->delete($path);
            }
        }

        $establishment->load([
            'infrastructures',
            'categories',
            'address',
            'socialMedias',
            'images',
            'info',
            'user',
        ]);

        return response()->json([
            'message' => 'Estabelecimento atualizado com sucesso!',
            'data' => $establishment,
        ], 200);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Request $request, int $id)
    {
        $authUser = $request->user('sanctum');
        if (!$authUser) {
            return response()->json([
                'message' => 'Sua sessão expirou. Faça login novamente.'
            ], 401);
        }

        $establishment = Establishment::with(['images', 'events.images'])->find($id);
        if (!$establishment) {
            return response()->json([
                'message' => 'Estabelecimento não encontrado!'
            ], 404);
        }

        if ((int) $establishment->user_id !== (int) $authUser->id) {
            return response()->json([
                'message' => 'Você não tem permissão para excluir este estabelecimento.'
            ], 403);
        }

        $filesToDelete = [];
        DB::transaction(function () use ($establishment, &$filesToDelete) {
            foreach ($establishment->events as $event) {
                foreach ($event->images as $img) {
                    if ($img->path) $filesToDelete[] = $img->path;
                    $img->delete();
                }
                $event->artists()->detach();
                $event->delete();
            }

            foreach ($establishment->images as $img) {
                if ($img->path) $filesToDelete[] = $img->path;
                $img->delete();
            }

            $establishment->categories()->detach();
            $establishment->infrastructures()->detach();
            $establishment->socialMedias()->detach();
            $establishment->address()->detach();
            $establishment->info()?->delete();
            $establishment->delete();
        });

        foreach ($filesToDelete as $path) {
            if (Storage::disk('public')->exists($path)) {
                Storage::disk('public')->delete($path);
            }
        }

        \Illuminate\Support\Facades\Cache::forget(\App\Http\Controllers\LandingController::CACHE_KEY);

        return response()->json([
            'message' => 'Estabelecimento deletado com sucesso!'
        ], 200);
    }
}
