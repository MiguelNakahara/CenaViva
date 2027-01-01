<?php

namespace App\Http\Controllers;

use App\Enums\DocumentsType;
use App\Enums\LinksTypes;
use App\Models\Artist;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

class ArtistController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $artists = Artist::where('is_published', true)
            ->whereHas('user', fn ($q) => $q->where('status', 'active'))
            ->with(['user:id,name,user_type', 'user.images', 'images', 'categories'])
            ->orderBy('artistic_name')
            ->limit(20)
            ->get();

        return response()->json([
            'data' => $artists,
        ]);
    }

    public function searchArtist(Request $request)
    {
        $search = trim((string) $request->query('search', ''));
        $query = Artist::where('is_published', true)
            ->whereHas('user', fn ($q) => $q->where('status', 'active'))
            ->with(['categories', 'images'])
            ->orderBy('artistic_name');

        if ($search !== '') {
            $pattern = '%' . mb_strtolower($search) . '%';
            $query->whereRaw('LOWER(artistic_name) LIKE ?', [$pattern]);
        }

        return response()->json([
            'data' => $query->limit(15)->get(),
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        //
    }

    /**
     * Display the specified resource.
     */
    public function show(Request $request, int $id)
    {
        $artist = Artist::with([
            'info',
            'documents',
            'user:id,name,user_type,status',
            'user.images',
            'socialMedias',
            'images',
            'links',
            'categories',
            'reviews.user:id,name,user_type',
            'reviews.user.images',
            'reviews.user.artist:user_id,artistic_name',
            'reviews.user.artist.images',
            'reviews.images',
        ])->findOrFail($id);

        $authUser = $request->user('sanctum');
        $isOwner = $authUser && (int) $authUser->id === (int) $artist->user_id;
        $isAdmin = (bool) ($authUser?->is_admin);
        $userStatus = $artist->user?->status instanceof \BackedEnum
            ? $artist->user->status->value
            : (string) ($artist->user?->status ?? 'active');

        if (($userStatus !== 'active' || !$artist->is_published) && !$isOwner && !$isAdmin) {
            return response()->json([
                'message' => 'Portfólio não encontrado.',
            ], 404);
        }

        return response()->json([
            'data' => $artist
        ]);
    }


    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, int $id)
    {
        $authUser = $request->user('sanctum');
        if (!$authUser) {
            return response()->json([
                'message' => 'Sua sessão expirou. Faça login novamente.',
            ], 401);
        }

        $artist = Artist::find($id);
        if (!$artist) {
            return response()->json([
                'message' => 'Portfólio não encontrado.',
            ], 404);
        }

        $isOwner = (int) $artist->user_id === (int) $authUser->id;
        $isAdmin = (bool) $authUser->is_admin;

        if (!$isOwner && !$isAdmin) {
            return response()->json([
                'message' => 'Você não tem permissão para editar este portfólio.',
            ], 403);
        }
        $dataValidated = $request->validate([
            //artista
            'artistic_name' => 'required|string|max:255',
            'description' => 'required|string',
            'has_cnpj' => 'required|boolean',
            'has_mei' => 'required|boolean',
            'available_hire' => 'required|boolean',
            'issues_invoice' => 'required|boolean',
            'fee' => 'nullable|numeric|min:0',
            'spotify' => 'nullable|url:http,https|max:255',

            //infos
            'comercial_phone' => 'nullable|string|max:20',
            'whatsapp' => 'nullable|string|max:20',
            'website' => 'nullable|url:http,https|max:255',

            //links
            'youtube_links' => 'nullable|array|max:5',
            'youtube_links.*' => 'nullable|url:http,https|max:255',

            //images
            'images' => 'nullable|array|max:10',
            'images.*' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:2048',

            //documents
            'curriculum' => 'nullable|file|mimes:pdf|max:5120',
            'removed_curriculum' => 'nullable|integer',
            'clipping' => 'nullable|array|max:10',
            'clipping.*' => 'nullable|file|mimes:pdf,jpg,jpeg,png,webp|max:5120',
            'removed_clipping' => 'nullable|array',
            'removed_clipping.*' => 'integer',
            'removed_images' => 'nullable|array',
            'removed_images.*' => 'integer',

            //categories
            'categories' => 'required|array',
            'categories.*' => 'exists:artistic_categories,id',

            //social medias
            'social_medias' => 'nullable|array',
            'social_medias.*' => 'nullable|string|max:255',
        ], [
            'name.required' => 'O campo nome é obrigatório.',
            'artistic_name.required' => 'O campo nome artístico é obrigatório.',
            'description.required' => 'O campo descrição é obrigatório.',
            'has_cnpj.required' => 'O campo possui CNPJ é obrigatório.',
            'has_mei.required' => 'O campo possui MEI é obrigatório.',
            'available_hire.required' => 'O campo disponível para contratação é obrigatório.',
            'issues_invoice.required' => 'O campo emite nota fiscal é obrigatório.',

            'comercial_phone.max' => 'O campo telefone comercial deve ter no máximo 20 caracteres.',
            'whatsapp.max' => 'O campo WhatsApp deve ter no máximo 20 caracteres.',
            'website.url' => 'O campo site deve ser uma URL válida.',
            'youtube_links.*.url' => 'Cada link do YouTube deve ser uma URL válida.',

            'images.*.image' => 'Cada arquivo de imagem deve ser uma imagem válida.',
            'images.*.max' => 'Cada arquivo de imagem deve ter no máximo 2MB.',
            'documents.*.file' => 'Cada arquivo de documento deve ser um arquivo válido.',
            'documents.*.max' => 'Cada arquivo de documento deve ter no máximo 2MB.',

            'categories.required' => 'O campo categorias é obrigatório.',
            'categories.*.exists' => 'A categoria selecionada é inválida.',
            'social_medias.*.exists' => 'A rede social selecionada é inválida.',
        ]);

        try{
            //Artista
            $artist->update([
                'artistic_name' => $dataValidated['artistic_name'],
                'has_cnpj' => $dataValidated['has_cnpj'],
                'has_mei' => $dataValidated['has_mei'],
                'available_hire' => $dataValidated['available_hire'],
                'issues_invoice' => $dataValidated['issues_invoice'],
                'fee' => $dataValidated['fee'] ?? null,
                'spotify' => $dataValidated['spotify'] ?? null,
            ]);

            //Info
            $artist->info()->update([
                'description' => $dataValidated['description'],
                'comercial_phone' => $dataValidated['comercial_phone'] ?? null,
                'whatsapp' => $dataValidated['whatsapp'] ?? null,
            ]);

            //Youtube Links
            if (isset($dataValidated['youtube_links'])) {
                foreach($dataValidated['youtube_links'] as $link){
                    $artist->links()->updateOrCreate([
                        'url' => $link,
                        'type' => LinksTypes::YOUTUBE->value
                    ]);
                }
            }

            //website
            if(isset($dataValidated['website'])){
                $artist->links()->updateOrCreate([
                    'url' => $dataValidated['website'],
                    'type' => LinksTypes::WEBSITE->value
                ]);
            }

            //Categories
            $artist->categories()->sync($dataValidated['categories']);

            // Remoção de fotos existentes (somente as pertencentes a este artista)
            if (!empty($dataValidated['removed_images'])) {
                $imagesToRemove = $artist->images()->whereIn('id', $dataValidated['removed_images'])->get();
                foreach ($imagesToRemove as $oldImage) {
                    if ($oldImage->path && Storage::disk('public')->exists($oldImage->path)) {
                        Storage::disk('public')->delete($oldImage->path);
                    }
                    $oldImage->delete();
                }
            }

            //images
            if ($dataValidated['images'] ?? false) {
                foreach ($dataValidated['images'] as $image) {
                    $path = $image->store('portfolio/images', 'public');

                    $artist->images()->create([
                        'path' => $path,
                    ]);
                }
            }

            // Remoção explícita de currículo (sem substituição) — LGPD Art. 18, VI
            if (!empty($dataValidated['removed_curriculum']) && !$request->hasFile('curriculum')) {
                $curriculumToRemove = $artist->documents()
                    ->where('id', (int) $dataValidated['removed_curriculum'])
                    ->where('type', DocumentsType::CURRICULUM->value)
                    ->first();

                if ($curriculumToRemove) {
                    if ($curriculumToRemove->path) {
                        if (Storage::disk('local')->exists($curriculumToRemove->path)) {
                            Storage::disk('local')->delete($curriculumToRemove->path);
                        }
                        if (Storage::disk('public')->exists($curriculumToRemove->path)) {
                            Storage::disk('public')->delete($curriculumToRemove->path);
                        }
                    }
                    $curriculumToRemove->delete();
                }
            }

            //curriculum (disco privado local — substitui e apaga o arquivo anterior)
            if ($request->hasFile('curriculum')) {
                $existingCurriculums = $artist->documents()
                    ->where('type', DocumentsType::CURRICULUM->value)
                    ->get();

                foreach ($existingCurriculums as $oldDoc) {
                    if ($oldDoc->path) {
                        if (Storage::disk('local')->exists($oldDoc->path)) {
                            Storage::disk('local')->delete($oldDoc->path);
                        }
                        if (Storage::disk('public')->exists($oldDoc->path)) {
                            Storage::disk('public')->delete($oldDoc->path);
                        }
                    }
                    $oldDoc->delete();
                }

                $path = $request->file('curriculum')->store('documents/curriculums', 'local');

                $artist->documents()->create([
                    'path' => $path,
                    'type' => DocumentsType::CURRICULUM->value,
                ]);
            }

            // Remoção de clippings existentes (somente os pertencentes a este artista)
            if (!empty($dataValidated['removed_clipping'])) {
                $clippingsToRemove = $artist->documents()
                    ->whereIn('id', $dataValidated['removed_clipping'])
                    ->where('type', DocumentsType::CLIPPING->value)
                    ->get();

                foreach ($clippingsToRemove as $oldClip) {
                    if ($oldClip->path) {
                        if (Storage::disk('local')->exists($oldClip->path)) {
                            Storage::disk('local')->delete($oldClip->path);
                        }
                        if (Storage::disk('public')->exists($oldClip->path)) {
                            Storage::disk('public')->delete($oldClip->path);
                        }
                    }
                    $oldClip->delete();
                }
            }

            //clipping (disco privado local)
            if ($request->hasFile('clipping')) {
                foreach ($request->file('clipping') as $clip) {
                    $path = $clip->store('documents/clippings', 'local');

                    $artist->documents()->create([
                        'path' => $path,
                        'type' => DocumentsType::CLIPPING->value,
                    ]);
                }
            }

            //social medias


            if(isset($dataValidated['social_medias'])){
                $syncData = [];
                foreach($dataValidated['social_medias'] ?? [] as $socialMediaId => $access){
                    $cleanAccess = trim((string) $access);

                    if($cleanAccess !== ''){
                        $syncData[$socialMediaId] = ['access' => $cleanAccess];
                    }
                }

                $artist->socialMedias()->sync($syncData);
            }

            Cache::forget(LandingController::CACHE_KEY);

            return response()->json([
                'message' => 'Portfólio atualizado com sucesso!',
            ], 200);

        } catch (\Throwable $e) {
            report($e);
            return response()->json([
                'message' => 'Não foi possível atualizar o portfólio agora. Tente novamente em instantes.',
            ], 500);
        }
    }

    /**
     * Publicar ou despublicar o portfólio sem excluir a conta.
     */
    public function updatePublish(Request $request, int $id)
    {
        $authUser = $request->user('sanctum');
        if (!$authUser) {
            return response()->json([
                'message' => 'Sua sessão expirou. Faça login novamente.',
            ], 401);
        }

        $artist = Artist::find($id);
        if (!$artist) {
            return response()->json([
                'message' => 'Portfólio não encontrado.',
            ], 404);
        }

        if ((int) $artist->user_id !== (int) $authUser->id && !(bool) $authUser->is_admin) {
            return response()->json([
                'message' => 'Você não tem permissão para alterar a visibilidade deste portfólio.',
            ], 403);
        }

        $validated = $request->validate([
            'is_published' => 'required|boolean',
        ]);

        $artist->update([
            'is_published' => (bool) $validated['is_published'],
        ]);

        Cache::forget(LandingController::CACHE_KEY);

        return response()->json([
            'message' => $validated['is_published']
                ? 'Portfólio publicado novamente no catálogo!'
                : 'Portfólio despublicado. Ele não aparecerá mais nas buscas públicas até você republicá-lo.',
            'is_published' => (bool) $artist->is_published,
        ], 200);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(int $id)
    {
        //
    }

    public function artistsHighlighted(){
        $topArtists = Artist::withAvg('reviews', 'reviewable.rating')
            ->orderByDesc('')
            ->take(10)
            ->get();

        return response()->json([
            'top_artists' => $topArtists
        ]);
    }
}
