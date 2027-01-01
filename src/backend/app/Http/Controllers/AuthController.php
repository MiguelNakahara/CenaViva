<?php

namespace App\Http\Controllers;

use App\Enums\EstablishmentStatus;
use App\Enums\UserStatus;
use App\Enums\UserType;
use App\Http\Resources\UserResource;
use App\Models\Address;
use App\Models\SocialMedia;
use App\Models\User;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\Rule;
use App\Models\UserConsent;
use App\Support\DocumentValidator;

class AuthController extends Controller
{
    public const PRIVACY_POLICY_VERSION = '2026-12-24';

    public function register(Request $request){
        // Normaliza e-mail para minúsculas antes da validação (PostgreSQL é case-sensitive)
        if ($request->has('email')) {
            $request->merge(['email' => mb_strtolower(trim((string) $request->input('email')))]);
        }

        $userData = $request->validate([
            'expired_at' => 'nullable|date',
            'google_id' => 'nullable|string',
            'name' => 'string|required|max:80',
            'email' => 'email|required|unique:users',
            'password' => 'string|required|min:8',
            'user_type' => 'required|string|in:customer,artist,venue',
            'cpf' => 'nullable|string',
            'accepted_terms' => 'required|accepted',
            'date_of_birth' => [
                'date',
                'required',
                'before_or_equal:' . now()->subYears(18)->format('Y-m-d'),
            ],
        ], [
            'name.required' => 'O nome é obrigatório!',
            'email.required' => 'O email é obrigatório!',
            'email.unique' => 'Esse email já está sendo utilizado! Tente logar!',
            'email.email' => 'O formato do seu email está incorreto!',
            'password.min' => 'A senha precisa ter no mínimo 8 caracteres!',
            'password.required' => 'A senha é obrigatória!',
            'user_type.string' => 'Tipo do usuário inválido!',
            'user_type.required' => 'Tipo do usuário inválido!',
            'user_type.in' => 'Tipo de conta inválido.',
            'accepted_terms.required' => 'Você precisa aceitar os Termos de Uso e a Política de Privacidade.',
            'accepted_terms.accepted' => 'Você precisa aceitar os Termos de Uso e a Política de Privacidade.',
            'date_of_birth.date' => 'Formato da data é inválido!',
            'date_of_birth.required' => 'A data é obrigatória!',
            'date_of_birth.before_or_equal' => "Você deve ter 18 anos ou mais para se cadastrar na plataforma!"
        ]);

        // Minimização (LGPD Art. 6º, III): CPF não é coletado nem armazenado para perfil customer
        if ($userData['user_type'] === 'customer') {
            $userData['cpf'] = null;
        } else {
            // Valida dígitos verificadores e unicidade do CPF via blind index (cpf_hash)
            $cleanCpf = DocumentValidator::onlyDigits($userData['cpf'] ?? '');
            if ($cleanCpf !== '') {
                if (!DocumentValidator::isValidCpf($cleanCpf)) {
                    return response()->json([
                        'message' => 'O CPF informado é inválido.',
                        'errors' => ['cpf' => ['O CPF informado é inválido.']],
                    ], 422);
                }

                $cpfHash = User::blindIndex($cleanCpf);
                if ($cpfHash && User::where('cpf_hash', $cpfHash)->exists()) {
                    return response()->json([
                        'message' => 'Esse CPF já está sendo utilizado! Tente logar!',
                        'errors' => ['cpf' => ['Esse CPF já está sendo utilizado! Tente logar!']],
                    ], 422);
                }

                $userData['cpf'] = $cleanCpf;
            } else {
                $userData['cpf'] = null;
            }
        }

        unset($userData['accepted_terms']);


        $address = $request->validate([

            'postal_code' => 'required|max:8',
            'number' => 'nullable',
            'complement' => 'nullable',
            'lat' => 'nullable',
            'lng' => 'nullable',
            'street' => 'required',
            'neighborhood' => 'required',
            'city' => 'required',
            'abbreviation_state' => 'required',
            'state' => 'required',
        ], [
            'postal_code.required' => 'O CEP é obrigatório!',
            'postal_code.max' => 'O CEP deve ter no máximo 8 caracteres!',
            'street.required' => 'O nome da rua/logradouro é obrigatório!',
            'neighborhood.required' => 'O bairro é obrigatório!',
            'city.required' => 'A cidade é obrigatória!',
            'abbreviation_state.required' => 'A sigla do estado é obrigatória!',
            'state.required' => 'O estado é obrigatório!',
        ]);

        $userData['password'] = Hash::make($userData['password']);

        if (isset($userData['google_id']) && $userData['google_id'] !== '') {
            try {
                $decrypted = Crypt::decrypt($userData['google_id']);
            } catch (DecryptException $e) {
                report($e);
                return response()->json([
                    'message' => 'Não foi possível validar sua sessão do Google. Por favor, tente novamente.',
                ], 400);
            }

            // O token criptografado carrega sub + expires_at assinados pelo servidor
            if (is_array($decrypted) && isset($decrypted['sub'], $decrypted['expires_at'])) {
                if (now()->timestamp > (int) $decrypted['expires_at']) {
                    return response()->json([
                        'message' => 'O tempo para completar o cadastro expirou. Por favor, tente novamente.',
                    ], 400);
                }
                $userData['google_id'] = (string) $decrypted['sub'];
                $googleHash = User::blindIndex($userData['google_id']);
                if ($googleHash && User::where('google_id_hash', $googleHash)->exists()) {
                    return response()->json([
                        'message' => 'Esta conta do Google já está vinculada a outro cadastro. Tente fazer login.',
                        'errors' => ['google_id' => ['Esta conta do Google já está vinculada a outro cadastro.']],
                    ], 422);
                }
            } else {
                return response()->json([
                    'message' => 'Token de pré-cadastro do Google inválido. Tente novamente.',
                ], 400);
            }
        }
        unset($userData['expired_at']);

        $storedPublicPaths = [];
        $storedPrivatePaths = [];

        try {
            $sucess = DB::transaction(function () use ($userData, $request, $address, &$storedPublicPaths, &$storedPrivatePaths) {
                //User and Address create
                $user = User::create($userData);

                // Registro formal de consentimento LGPD (Termos de Uso + Política de Privacidade)
                UserConsent::create([
                    'user_id' => $user->id,
                    'consent_type' => 'terms_and_privacy',
                    'version' => self::PRIVACY_POLICY_VERSION,
                    'accepted' => true,
                    'accepted_at' => now(),
                    'ip_address' => $request->ip(),
                    'user_agent' => substr((string) $request->userAgent(), 0, 512),
                ]);

                $postalCodeKey = (int) preg_replace('/\D/', '', (string) $address['postal_code']);
                $address['postal_code'] = $postalCodeKey;
                $existingAddress = Address::find($postalCodeKey);
                $cep = Address::updateOrCreate(
                    ['postal_code' => $postalCodeKey],
                    [
                        'street' => trim((string) ($address['street'] ?? '')) !== '' ? trim((string) $address['street']) : ($existingAddress?->street ?? ''),
                        'neighborhood' => trim((string) ($address['neighborhood'] ?? '')) !== '' ? trim((string) $address['neighborhood']) : ($existingAddress?->neighborhood ?? ''),
                        'city' => trim((string) ($address['city'] ?? '')) !== '' ? trim((string) $address['city']) : ($existingAddress?->city ?? ''),
                        'abbreviation_state' => trim((string) ($address['abbreviation_state'] ?? '')) !== '' ? strtoupper(trim((string) $address['abbreviation_state'])) : ($existingAddress?->abbreviation_state ?? 'SP'),
                        'state' => trim((string) ($address['state'] ?? '')) !== '' ? trim((string) $address['state']) : ($existingAddress?->state ?? 'SP'),
                    ]
                );


                $userType = $user->user_type->value;

                if($userType != 'venue'){
                        $user->address()->sync([
                        $postalCodeKey => [
                            'number' => $request->input('number'),
                            'complement' => $request->input('complement'),
                            'lat' => $request->input('lat'),
                            'lng' => $request->input('lng'),
                            ]
                    ]);
                }

                // Establishment Create //
                if($userType === 'venue'){
                    $establishmentData = $request->validate([
                        'venueName' => 'required|string',
                        'capacity' => 'required|numeric',
                    ]);

                    $establishment = $user->establishment()->create([
                        'name' => $establishmentData['venueName'],
                        'capacity' => $establishmentData['capacity'],
                        'status' => EstablishmentStatus::ACTIVE,
                    ]);

                    // Add Address //

                    $establishment->address()->sync([
                        $postalCodeKey => [
                            'number' => $request->input('number'),
                            'complement' => $request->input('complement'),
                            'lat' => $request->input('lat'),
                            'lng' => $request->input('lng'),
                        ]
                    ]);

                    // Add Infos //

                    $infos = $request->validate([
                            'comercial_phone' => 'required',
                            'whatsapp' => 'required',
                            'venueDescription' => 'required|string|max:600',
                            'website' => 'nullable|url:http,https|max:255',
                            'cnpj' => 'required|string|max:18'
                        ], [
                            'comercial_phone.required' => 'O telefone comercial é obrigatório!',
                            'whatsapp.required' => 'O número de WhatsApp é obrigatório!',
                            'venueDescription.required' => 'A descrição é obrigatória!',
                            'venueDescription.string' => 'A descrição deve ser um texto válido!',
                            'website.url' => 'Informe um site válido começando com http:// ou https://.',
                            'cnpj.required' => 'O CNPJ é obrigatório!'
                        ]);

                    $cleanVenueCnpj = DocumentValidator::onlyDigits($infos['cnpj']);
                    if (!DocumentValidator::isValidCnpj($cleanVenueCnpj)) {
                        throw \Illuminate\Validation\ValidationException::withMessages([
                            'cnpj' => ['Informe um CNPJ válido para o estabelecimento.'],
                        ]);
                    }

                    $establishment->info()->create([
                        'comercial_phone' => $infos['comercial_phone'],
                        'whatsapp' => $infos['whatsapp'],
                        'website' => $infos['website'] ?? null,
                        'description' => $infos['venueDescription'],
                        'cnpj' => $cleanVenueCnpj,
                    ]);

                    // Add Social Medias //

                    $socialMedias = $request->validate([
                        'socialMedia' => 'nullable|array',
                    ], [
                        'socialMedia.array' => 'As redes sociais devem ser informadas em um formato válido!',
                    ]);

                    $socialMedias = $request->input("socialMedia", []);
                    $databaseMedias = SocialMedia::whereIn('name', array_keys($socialMedias))->get();
                    $sync = [];

                    foreach($databaseMedias as $media){
                        $access = $socialMedias[$media->name] ?? null;

                        if(!empty($access)){
                                $sync[$media->id] = [
                                    'access' => $access
                                ];
                            };
                        }
                    $establishment->socialMedias()->sync($sync);

                    // Add Categories //
                    $venueRelations = $request->validate([
                        'categories' => 'nullable|array',
                        'categories.*' => 'integer|exists:establishment_categories,id',
                        'infrastructures' => 'nullable|array',
                        'infrastructures.*' => 'integer|exists:infrastructures,id',
                    ], [
                        'categories.*.exists' => 'Uma das categorias selecionadas é inválida.',
                        'infrastructures.*.exists' => 'Um dos itens de infraestrutura selecionados é inválido.',
                    ]);

                    $establishment->categories()->sync($venueRelations['categories'] ?? []);

                    // Add Infrastructures //
                    $establishment->infrastructures()->sync($venueRelations['infrastructures'] ?? []);

                    // Add Images (com validação de tipo e tamanho) //
                    if ($request->hasFile('venuePhotos')) {
                        $request->validate([
                            'venuePhotos' => 'array|max:10',
                            'venuePhotos.*' => 'image|mimes:jpg,jpeg,png,webp|max:2048',
                        ], [
                            'venuePhotos.max' => 'Envie no máximo 10 fotos do estabelecimento.',
                            'venuePhotos.*.image' => 'Cada foto do estabelecimento deve ser uma imagem válida.',
                            'venuePhotos.*.mimes' => 'As fotos devem ser JPG, PNG ou WebP.',
                            'venuePhotos.*.max' => 'Cada foto deve ter no máximo 2 MB.',
                        ]);

                        $photos = $request->file('venuePhotos');
                        foreach ($photos as $photo) {
                            $path = $photo->store('portfolio', 'public');
                            $storedPublicPaths[] = $path;

                            $establishment->images()->create([
                                'path' => $path,
                            ]);
                        }
                    }
                    };

                // Artist Create //
                if($userType === 'artist'){

                    $artistData = $request->validate([
                        'artistic_name' => 'required|string|max:255',
                        'spotify' => 'nullable|url:http,https|max:255',
                        'fee' => 'numeric|nullable|min:0',
                    ], [
                        'artistic_name.required' => 'O nome artístico é obrigatório!',
                        'artistic_name.string' => 'O nome artístico deve ser um texto válido!',
                        'spotify.url' => 'O link do Spotify deve começar com http:// ou https://.',
                        'fee.numeric' => 'O cachê deve ser um valor numérico!',
                        'fee.min' => 'O cachê não pode ser negativo.',
                    ]);

                    $legalInfos = $request->validate([
                        'has_cnpj' => 'required',
                        'has_mei' => 'required',
                        'issues_invoice' => 'required',
                        'available_hire' => 'required'
                    ], [
                        'has_cnpj.required' => 'É obrigatório informar se possui CNPJ!',
                        'has_mei.required' => 'É obrigatório informar se possui MEI!',
                        'issues_invoice.required' => 'É obrigatório informar se emite nota fiscal!',
                        'available_hire.required' => 'É obrigatório informar se está disponível para contratação!',
                    ]);

                    // Converte cada flag individualmente (evita sobrescrita entre chaves)
                    foreach (['has_cnpj', 'has_mei', 'issues_invoice', 'available_hire'] as $flagKey) {
                        $artistData[$flagKey] = filter_var($legalInfos[$flagKey], FILTER_VALIDATE_BOOLEAN);
                    }

                    $artistRelations = $request->validate([
                        'categories' => 'nullable|array',
                        'categories.*' => 'integer|exists:artistic_categories,id',
                    ], [
                        'categories.*.exists' => 'Uma das categorias artísticas selecionadas é inválida.',
                    ]);

                    $artist = $user->artist()->create($artistData);
                    $artist->categories()->sync($artistRelations['categories'] ?? []);

                    // Add social medias //
                    $socialMedias = $request->validate([
                        'socialMedia' => 'nullable|array',
                    ], [
                        'socialMedia.array' => 'As redes sociais devem ser informadas em um formato válido!',
                    ]);

                    $socialMedias = $request->input("socialMedia", []);
                    $databaseMedias = SocialMedia::whereIn('name', array_keys($socialMedias))->get();
                    $sync = [];

                    foreach($databaseMedias as $media){
                        $access = $socialMedias[$media->name] ?? null;

                        if(!empty($access)){
                                $sync[$media->id] = [
                                    'access' => $access
                                ];
                            };
                        }
                    $artist->socialMedias()->sync($sync);

                    // Add infos //
                    $infos = $request->validate([
                            'comercial_phone' => 'required',
                            'whatsapp' => 'required',
                            'description' => 'required|string',
                            'cnpj' => 'nullable'
                        ], [
                            'comercial_phone.required' => 'O telefone comercial é obrigatório!',
                            'whatsapp.required' => 'O número de WhatsApp é obrigatório!',
                            'description.required' => 'A descrição é obrigatória!',
                            'description.string' => 'A descrição deve ser um texto válido!',
                        ]);

                    // Só armazena CNPJ para artista quando informado MEI ou CNPJ
                    $requiresCnpj = !empty($artistData['has_cnpj']) || !empty($artistData['has_mei']);
                    $cleanArtistCnpj = DocumentValidator::onlyDigits($infos['cnpj'] ?? '');
                    if ($requiresCnpj) {
                        if (!DocumentValidator::isValidCnpj($cleanArtistCnpj)) {
                            throw \Illuminate\Validation\ValidationException::withMessages([
                                'cnpj' => ['Informe um CNPJ válido para confirmar o cadastro como PJ ou MEI.'],
                            ]);
                        }
                        $infos['cnpj'] = $cleanArtistCnpj;
                    } else {
                        $infos['cnpj'] = null;
                    }

                    $artist->info()->create($infos);
                    // Add Links //
                    $links = $request->validate([
                        'website' => 'nullable|url:http,https|max:255',
                        'youtubeLinks' => 'nullable|array|max:5',
                        'youtubeLinks.*' => 'nullable|url:http,https|max:255',
                    ], [
                        'website.url' => 'Informe um site válido começando com http:// ou https://.',
                        'youtubeLinks.*.url' => 'Cada link do YouTube deve começar com http:// ou https://.',
                    ]);

                    if (!empty($links['website'])) {
                        $artist->links()->create([
                            'url' => $links['website'],
                            'type' => 'website',
                        ]);
                    }
                    if (!empty($links['youtubeLinks'])) {
                        foreach ($links['youtubeLinks'] as $link) {
                            if (trim((string) $link) !== '') {
                                $artist->links()->create([
                                    'url' => $link,
                                    'type' => 'youtube'
                                ]);
                            }
                        }
                    }

                    // Add Images/Documents (com validação de tipo e tamanho) //
                    if ($request->hasFile('portfolioPhotos')) {
                        $request->validate([
                            'portfolioPhotos' => 'array|max:10',
                            'portfolioPhotos.*' => 'image|mimes:jpg,jpeg,png,webp|max:2048',
                        ], [
                            'portfolioPhotos.max' => 'Envie no máximo 10 fotos no portfólio.',
                            'portfolioPhotos.*.image' => 'Cada foto do portfólio deve ser uma imagem válida.',
                            'portfolioPhotos.*.mimes' => 'As fotos devem ser JPG, PNG ou WebP.',
                            'portfolioPhotos.*.max' => 'Cada foto deve ter no máximo 2 MB.',
                        ]);

                        foreach ($request->file('portfolioPhotos') as $photo) {
                            $path = $photo->store('portfolio', 'public');
                            $storedPublicPaths[] = $path;

                            $artist->images()->create([
                                'path' => $path,
                            ]);
                        }
                    }

                    // Documents (armazenados em disco privado local) //
                    if ($request->hasFile('resumePdf')) {
                        $request->validate([
                            'resumePdf' => 'file|mimes:pdf|max:5120',
                        ], [
                            'resumePdf.file' => 'Envie um arquivo de currículo válido.',
                            'resumePdf.mimes' => 'O currículo deve estar em formato PDF.',
                            'resumePdf.max' => 'O currículo deve ter no máximo 5 MB.',
                        ]);

                        $pdf = $request->file('resumePdf')->store('documents/curriculums', 'local');
                        $storedPrivatePaths[] = $pdf;

                        $artist->documents()->create([
                            'path' => $pdf,
                            'type' => 'curriculum'
                        ]);
                    }

                    if ($request->hasFile('clipping')) {
                        $request->validate([
                            'clipping' => 'array|max:10',
                            'clipping.*' => 'file|mimes:pdf,jpg,jpeg,png,webp|max:5120',
                        ], [
                            'clipping.max' => 'Envie no máximo 10 arquivos de clipping.',
                            'clipping.*.file' => 'Cada clipping deve ser um arquivo válido.',
                            'clipping.*.mimes' => 'Os clippings devem ser PDF, JPG, PNG ou WebP.',
                            'clipping.*.max' => 'Cada clipping deve ter no máximo 5 MB.',
                        ]);

                        foreach ($request->file('clipping') as $clip) {
                            $path = $clip->store('documents/clippings', 'local');
                            $storedPrivatePaths[] = $path;

                            $artist->documents()->create([
                                'path' => $path,
                                'type' => 'clipping'
                            ]);
                        }
                    }
                };


                Auth::attempt($request->only(['email','password']));
                $token = $user->createToken('access_token')->plainTextToken;
                $userResource = new UserResource($user);

                return response()->json([
                    'user' => $userResource,
                    'token' => $token,
                    'message' => 'Cadastro realizado com sucesso'
                ], 201);

                });

                return $sucess;


        } catch (\Illuminate\Validation\ValidationException $e) {
            foreach ($storedPublicPaths as $path) {
                if (\Illuminate\Support\Facades\Storage::disk('public')->exists($path)) {
                    \Illuminate\Support\Facades\Storage::disk('public')->delete($path);
                }
            }
            foreach ($storedPrivatePaths as $path) {
                if (\Illuminate\Support\Facades\Storage::disk('local')->exists($path)) {
                    \Illuminate\Support\Facades\Storage::disk('local')->delete($path);
                }
            }
            throw $e;
        } catch (\Throwable $e) {
            foreach ($storedPublicPaths as $path) {
                if (\Illuminate\Support\Facades\Storage::disk('public')->exists($path)) {
                    \Illuminate\Support\Facades\Storage::disk('public')->delete($path);
                }
            }
            foreach ($storedPrivatePaths as $path) {
                if (\Illuminate\Support\Facades\Storage::disk('local')->exists($path)) {
                    \Illuminate\Support\Facades\Storage::disk('local')->delete($path);
                }
            }
            report($e);
            return response()->json([
                'message' => 'Ocorreu um erro interno ao concluir o cadastro. Tente novamente em instantes.',
            ], 500);
        }

    }

    public function login(Request $request){

        
        $request->validate([
            'email' => 'required|string',
            'password' => 'required|string'
            ]);

            $credentials = [
                'email' => mb_strtolower(trim((string) $request->input('email'))),
                'password' => (string) $request->input('password'),
        ];

        if (!Auth::attempt($credentials)) {
            return response()->json([
                'message' => 'Erro ao logar, verifique suas credenciais',
            ], 401);
        }

        $user = User::with('images')->where('email', $credentials['email'])->first();
        $token = $user->createToken('access_token');

        if($user->status !== UserStatus::ACTIVE){
            return response()->json([
                'message' => 'Sua conta está suspensa ou inativa.',
            ], 403);
        }

        return response()->json([
            'user' => $user->toSessionArray(),
            'token' => $token->plainTextToken,
            'message' => "Seja bem vindo(a)!"
            ]);

            }


    public function googleLogin(Request $request){

        $request->validate([
            'token' => 'required|string',
        ]);
        $message = "";

        $response = Http::withToken($request->token)->get('https://www.googleapis.com/oauth2/v3/userinfo');

        if($response->failed() || $response->json('email_verified') !== true){
            return response()->json([
                'message' => 'Erro ao logar, verifique suas credenciais',
            ],401);
        }

        $googleSub = (string) $response->json('sub');
        $googleEmail = mb_strtolower(trim((string) $response->json('email')));
        $googleHash = User::blindIndex($googleSub);

        $user = User::with('images')
            ->where(function ($query) use ($googleHash, $googleEmail) {
                if ($googleHash) {
                    $query->where('google_id_hash', $googleHash);
                }
                $query->orWhere('email', $googleEmail);
            })
            ->first();

        if($user && $user->status !== UserStatus::ACTIVE){
            return response()->json([
                'message' => 'Sua conta está suspensa ou inativa.',
            ], 403);
        }

        if(!$user || ($user && $user->user_type === null || $user->date_of_birth === null)){
            $authComplete = false;
        }else
        {
            $authComplete = true;
        }

        if($user){
            if(!$user->google_id){
                $user->update([
                    'google_id' => $googleSub,
                ]);
                $message = 'Bem vindo de volta! Vinculamos sua conta com o Google!';
            }else{
                $message = 'Bem vindo de volta!';
            }
        }

        if (!$user) {
            $expiresAt = now()->addMinutes(15);
            $userPayload = [
                'google_id' => Crypt::encrypt([
                    'sub' => $googleSub,
                    'expires_at' => $expiresAt->timestamp,
                ]),
                'name' => $response->json('name'),
                'email' => $googleEmail,
                'expired_at' => $expiresAt,
            ];

            $message = 'Bem vindo! Falta pouco, vamos completar seu cadastro!';
            $authComplete = false;
        } else {
            $userPayload = $user->toSessionArray();
        }

        if($user instanceof User){
            $token = $user->createToken('access_token')->plainTextToken;
        }else{
            $token = null;
        }

        return response()->json([
                'user' => $userPayload,
                'token' => $token,
                'message' => $message,
                'authComplete' => $authComplete
            ], 200);
    }

    /**
     * Revoga apenas o token do dispositivo atual.
     */
    public function logout(Request $request)
    {
        $token = $request->user()?->currentAccessToken();
        if ($token) {
            $token->delete();
        }

        return response()->json([
            'message' => 'Sessão encerrada com sucesso.',
        ], 200);
    }

    /**
     * Revoga todos os tokens ativos do usuário em todos os dispositivos.
     */
    public function logoutAll(Request $request)
    {
        $user = $request->user();
        if ($user) {
            $user->tokens()->delete();
        }

        return response()->json([
            'message' => 'Sessões encerradas em todos os dispositivos.',
        ], 200);
    }
}
