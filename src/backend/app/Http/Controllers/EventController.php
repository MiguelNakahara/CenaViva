<?php

namespace App\Http\Controllers;

use App\Http\Controllers\LandingController;
use App\Models\Establishment;
use App\Models\Event;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class EventController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $events = Event::whereHas('establishment', fn ($q) => $q->where('status', 'active')->whereHas('user', fn ($u) => $u->where('status', 'active')))
            ->with([
            'images',
            'artists.images',
            'artists.user.images',
            'establishment',
            'establishment.address',
            'establishment.categories',
        ])
            ->orderBy('start_time', 'asc')
            ->limit(50)
            ->get();

        return response()->json([
            'events' => $events,
            'data' => $events,
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $authUser = $request->user('sanctum');
        if (!$authUser) {
            return response()->json([
                'message' => 'Sua sessão expirou. Faça login novamente para cadastrar um evento.',
            ], 401);
        }

        $eventData = $request->validate([
            'establishment_id' => 'required|integer|exists:establishments,id',
            'name' => 'required|string|max:35',
            'description' => 'required|string|max:600',
            'value' => 'nullable|numeric|min:0|max:5000',
            'start_time' => 'required|date',
            'end_time' => 'required|date|after:start_time',
            'images' => 'nullable|array|max:5',
            'images.*' => 'image|mimes:jpg,jpeg,png,webp|max:2048',
            'artists' => 'nullable|array|max:10',
            'artists.*' => 'integer|exists:artists,user_id'
        ], [
            'establishment_id.required' => 'O estabelecimento é obrigatório.',
            'establishment_id.exists' => 'Estabelecimento não encontrado.',
            'name.required' => 'O nome do evento é obrigatório.',
            'name.max' => 'O nome do evento deve ter no máximo 35 caracteres.',
            'description.required' => 'A descrição do evento é obrigatória.',
            'description.max' => 'A descrição do evento deve ter no máximo 600 caracteres.',
            'value.numeric' => 'O valor do ingresso deve ser numérico.',
            'value.min' => 'O valor do ingresso não pode ser negativo.',
            'value.max' => 'O valor máximo permitido é R$ 5.000,00.',
            'start_time.required' => 'Informe a data e horário de início do evento.',
            'start_time.date' => 'A data e horário de início são inválidos.',
            'end_time.required' => 'Informe a data e horário de término do evento.',
            'end_time.date' => 'A data e horário de término são inválidos.',
            'end_time.after' => 'O término do evento deve ser posterior ao início.',
            'images.max' => 'Envie no máximo 5 imagens.',
            'images.*.image' => 'Cada arquivo enviado deve ser uma imagem válida.',
            'images.*.mimes' => 'As imagens devem estar nos formatos JPG, PNG ou WebP.',
            'images.*.max' => 'Cada imagem deve ter no máximo 2 MB.',
            'artists.max' => 'Você pode selecionar no máximo 10 artistas por evento.',
            'artists.*.exists' => 'Um dos artistas selecionados é inválido.',
        ]);

        //Establishment Verification
        $establishment = Establishment::find($eventData['establishment_id']);
        if (!$establishment) {
            return response()->json([
                'message' => 'Estabelecimento não encontrado.',
            ], 404);
        }

        if ((int) $establishment->user_id !== (int) $authUser->id) {
            return response()->json([
                'message' => 'Você não tem permissão para criar eventos neste estabelecimento.',
            ], 403);
        }

        $storedPaths = [];

        try {
            //Event Create
            $event = DB::transaction(function () use ($request, $eventData, $establishment, &$storedPaths) {
                $tz = config('app.timezone', 'America/Sao_Paulo');
                $created = $establishment->events()->create([
                    'name' => $eventData['name'],
                    'description' => $eventData['description'],
                    'value' => isset($eventData['value']) && $eventData['value'] !== '' ? (float) $eventData['value'] : 0,
                    'start_time' => Carbon::parse($eventData['start_time'], $tz)->setTimezone($tz),
                    'end_time' => Carbon::parse($eventData['end_time'], $tz)->setTimezone($tz),
                ]);

                if(!empty($eventData['artists'])){
                    $created->artists()->sync($eventData['artists']);
                }

                //Images Create
                if ($request->hasFile('images')) {
                    foreach ($request->file('images') as $file) {
                        $path = $file->store('establishments/events', 'public');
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
                'message' => 'Erro ao cadastrar o evento. Tente novamente.',
            ], 500);
        }

        Cache::forget(LandingController::CACHE_KEY);

        $data = $event->load([
            'images',
            'artists',
            'establishment',
            'establishment.address',
        ]);

        return response()->json([
            'message' => 'Evento criado com sucesso!',
            'data' => $data,
        ], 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(Request $request, int $id)
    {
        $event = Event::with([
            'images',
            'artists' => fn ($q) => $q->whereHas('user', fn ($u) => $u->where('status', 'active')),
            'artists.categories',
            'artists.images',
            'artists.user.images',
            'establishment',
            'establishment.user:id,status',
            'establishment.address',
            'reviews.user:id,name,user_type',
            'reviews.images',
        ])->find($id);

        if (!$event) {
            return response()->json([
                'message' => 'Evento não encontrado.',
            ], 404);
        }

        $authUser = $request->user('sanctum');
        $isOwner = $authUser && (int) $authUser->id === (int) ($event->establishment?->user_id);
        $isAdmin = (bool) ($authUser?->is_admin);
        $estStatus = $event->establishment?->status instanceof \BackedEnum
            ? $event->establishment->status->value
            : (string) ($event->establishment?->status ?? 'active');
        $ownerStatus = $event->establishment?->user?->status instanceof \BackedEnum
            ? $event->establishment->user->status->value
            : (string) ($event->establishment?->user?->status ?? 'active');

        if (($estStatus !== 'active' || $ownerStatus !== 'active') && !$isOwner && !$isAdmin) {
            return response()->json([
                'message' => 'Evento não encontrado.',
            ], 404);
        }

        return response()->json([
            'data' => $event,
        ], 200);
    }

    public function showInactiveEvents(int $establishmentId)
    {
        $establishment = Establishment::find($establishmentId);
        if (!$establishment) {
            return response()->json([
                'message' => 'Estabelecimento não encontrado.',
            ], 404);
        }

        $events = $establishment->events()
            ->with(['images', 'artists.images', 'artists.user.images'])
            ->withAvg('reviews', 'rating')
            ->withCount('reviews')
            ->where('end_time', '<', now())
            ->orderBy('end_time', 'desc')
            ->limit(8)
            ->get();

        return response()->json([
            'data' => $events,
        ]);
    }

    public function showActiveEvents(int $establishmentId)
    {
        $establishment = Establishment::find($establishmentId);
        if (!$establishment) {
            return response()->json([
                'message' => 'Estabelecimento não encontrado.',
            ], 404);
        }

        $events = $establishment->events()
            ->with(['images', 'artists.images', 'artists.user.images'])
            ->withAvg('reviews', 'rating')
            ->withCount('reviews')
            ->where('end_time', '>=', now())
            ->orderBy('start_time', 'asc')
            ->limit(8)
            ->get();

        return response()->json([
            'data' => $events,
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
                'message' => 'Sua sessão expirou. Faça login novamente para editar este evento.',
            ], 401);
        }

        $event = Event::with(['images', 'artists', 'establishment'])->find($id);
        if (!$event) {
            return response()->json([
                'message' => 'Evento não encontrado.',
            ], 404);
        }

        if (!$event->establishment || (int) $event->establishment->user_id !== (int) $authUser->id) {
            return response()->json([
                'message' => 'Você não tem permissão para editar este evento.',
            ], 403);
        }

        $eventData = $request->validate([
            'name' => 'required|string|max:35',
            'description' => 'required|string|max:600',
            'value' => 'nullable|numeric|min:0|max:5000',
            'start_time' => 'required|date',
            'end_time' => 'required|date|after:start_time',
            'images' => 'nullable|array|max:5',
            'images.*' => 'image|mimes:jpg,jpeg,png,webp|max:2048',
            'removed_images' => 'nullable|array',
            'removed_images.*' => 'integer',
            'artists' => 'nullable|array|max:10',
            'artists.*' => 'integer|exists:artists,user_id',
        ], [
            'name.required' => 'O nome do evento é obrigatório.',
            'name.max' => 'O nome do evento deve ter no máximo 35 caracteres.',
            'description.required' => 'A descrição do evento é obrigatória.',
            'description.max' => 'A descrição do evento deve ter no máximo 600 caracteres.',
            'value.numeric' => 'O valor do ingresso deve ser numérico.',
            'value.min' => 'O valor do ingresso não pode ser negativo.',
            'value.max' => 'O valor máximo permitido é R$ 5.000,00.',
            'start_time.required' => 'Informe a data e horário de início do evento.',
            'start_time.date' => 'A data e horário de início são inválidos.',
            'end_time.required' => 'Informe a data e horário de término do evento.',
            'end_time.date' => 'A data e horário de término são inválidos.',
            'end_time.after' => 'O término do evento deve ser posterior ao início.',
            'images.max' => 'Envie no máximo 5 imagens.',
            'images.*.image' => 'Cada arquivo enviado deve ser uma imagem válida.',
            'images.*.mimes' => 'As imagens devem estar nos formatos JPG, PNG ou WebP.',
            'images.*.max' => 'Cada imagem deve ter no máximo 2 MB.',
            'artists.max' => 'Você pode selecionar no máximo 10 artistas por evento.',
            'artists.*.exists' => 'Um dos artistas selecionados é inválido.',
        ]);

        // Valida limite total de imagens (mantidas + novas <= 5)
        $removedIds = $eventData['removed_images'] ?? [];
        $keptImagesCount = $event->images()->whereNotIn('id', $removedIds)->count();
        $newImagesCount = $request->hasFile('images') ? count($request->file('images')) : 0;
        if ($keptImagesCount + $newImagesCount > 5) {
            return response()->json([
                'message' => 'O evento pode ter no máximo 5 imagens no total.',
                'errors' => ['images' => ['O evento pode ter no máximo 5 imagens no total.']],
            ], 422);
        }

        $pathsToDelete = [];
        $storedPaths = [];

        try {
            DB::transaction(function () use ($request, $event, $eventData, $removedIds, &$pathsToDelete, &$storedPaths) {
                $tz = config('app.timezone', 'America/Sao_Paulo');
                $event->update([
                    'name' => $eventData['name'],
                    'description' => $eventData['description'],
                    'value' => isset($eventData['value']) && $eventData['value'] !== '' ? (float) $eventData['value'] : 0,
                    'start_time' => Carbon::parse($eventData['start_time'], $tz)->setTimezone($tz),
                    'end_time' => Carbon::parse($eventData['end_time'], $tz)->setTimezone($tz),
                ]);

                if ($request->has('artists')) {
                    $event->artists()->sync($eventData['artists'] ?? []);
                } elseif ($request->boolean('clear_artists')) {
                    $event->artists()->detach();
                }

                if (!empty($removedIds)) {
                    $imagesToRemove = $event->images()->whereIn('id', $removedIds)->get();
                    foreach ($imagesToRemove as $image) {
                        if ($image->path) {
                            $pathsToDelete[] = $image->path;
                        }
                        $image->delete();
                    }
                }

                if ($request->hasFile('images')) {
                    foreach ($request->file('images') as $file) {
                        $path = $file->store('establishments/events', 'public');
                        $storedPaths[] = $path;

                        $event->images()->create([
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
                'message' => 'Erro ao atualizar o evento. Tente novamente.',
            ], 500);
        }

        foreach ($pathsToDelete as $path) {
            if (Storage::disk('public')->exists($path)) {
                Storage::disk('public')->delete($path);
            }
        }

        Cache::forget(LandingController::CACHE_KEY);

        $data = $event->load([
            'images',
            'artists.categories',
            'artists.images',
            'establishment',
            'establishment.address',
        ]);

        return response()->json([
            'message' => 'Evento atualizado com sucesso!',
            'data' => $data,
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
                'message' => 'Sua sessão expirou. Faça login novamente.',
            ], 401);
        }

        $event = Event::with(['images', 'reviews.images', 'establishment'])->find($id);
        if (!$event) {
            return response()->json([
                'message' => 'Evento não encontrado.',
            ], 404);
        }

        if (!$event->establishment || (int) $event->establishment->user_id !== (int) $authUser->id) {
            return response()->json([
                'message' => 'Você não tem permissão para excluir este evento.',
            ], 403);
        }

        $filesToDelete = [];

        try {
            DB::transaction(function () use ($event, &$filesToDelete) {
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
            });
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'Não foi possível excluir o evento agora. Tente novamente.',
            ], 500);
        }

        foreach (array_unique($filesToDelete) as $path) {
            if (Storage::disk('public')->exists($path)) {
                Storage::disk('public')->delete($path);
            }
        }

        Cache::forget(LandingController::CACHE_KEY);

        return response()->json([
            'message' => 'Evento excluído com sucesso.',
        ], 200);
    }
}
