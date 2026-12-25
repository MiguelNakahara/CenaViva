<?php

namespace App\Http\Controllers;

use App\Models\Artist;
use App\Models\Establishment;
use App\Models\Event;
use App\Models\Review;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ReviewController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $reviews = Review::with(['user:id,name,user_type', 'images'])
            ->orderByDesc('created_at')
            ->limit(4)
            ->get();

        return response()->json([
            'reviews' => $reviews,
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
                'message' => 'Sua sessão expirou. Faça login novamente para enviar uma avaliação.',
            ], 401);
        }

        $dataReview = $request->validate([
            'target_id' => 'required|integer',
            'target_type' => 'required|string|in:establishment,artist,event',
            'comment' => 'required|string|min:10|max:255',
            'rating' => 'required|integer|min:1|max:5',
            'images' => 'nullable|array|max:5',
            'images.*' => 'image|mimes:jpg,jpeg,png,webp|max:2048',
        ], [
            'target_id.required' => 'O item avaliado é obrigatório.',
            'target_type.required' => 'O tipo da avaliação é obrigatório.',
            'target_type.in' => 'Tipo de avaliação inválido.',
            'comment.required' => 'Escreva um comentário sobre sua experiência.',
            'comment.min' => 'O comentário deve ter pelo menos 10 caracteres.',
            'comment.max' => 'O comentário deve ter no máximo 255 caracteres.',
            'rating.required' => 'Selecione uma nota de 1 a 5 estrelas.',
            'rating.integer' => 'A nota deve ser um número inteiro de 1 a 5.',
            'rating.min' => 'A nota mínima é 1 estrela.',
            'rating.max' => 'A nota máxima é 5 estrelas.',
            'images.max' => 'Você pode anexar no máximo 5 fotos.',
            'images.*.image' => 'Cada arquivo enviado deve ser uma imagem válida.',
            'images.*.mimes' => 'As imagens devem estar nos formatos JPG, PNG ou WebP.',
            'images.*.max' => 'Cada imagem deve ter no máximo 2 MB.',
        ]);

        $modelClass = match ($dataReview['target_type']) {
            'establishment' => Establishment::class,
            'artist' => Artist::class,
            'event' => Event::class,
        };

        $target = $modelClass::find($dataReview['target_id']);
        if (!$target) {
            return response()->json([
                'message' => 'Item não encontrado para avaliação.',
            ], 404);
        }

        // Impede autoavaliação
        $ownerId = match ($dataReview['target_type']) {
            'artist', 'establishment' => $target->user_id,
            'event' => $target->establishment?->user_id,
        };

        if ($ownerId !== null && (int) $ownerId === (int) $authUser->id) {
            return response()->json([
                'message' => 'Você não pode avaliar o seu próprio perfil, estabelecimento ou evento.',
            ], 403);
        }

        $storedPaths = [];
        $alreadyReviewed = false;

        try {
            $review = DB::transaction(function () use ($request, $modelClass, $target, $authUser, $dataReview, &$storedPaths, &$alreadyReviewed) {
                $lockedTarget = $modelClass::query()->whereKey($target->getKey())->lockForUpdate()->first();

                if ($lockedTarget && $lockedTarget->reviews()->where('reviewer_id', $authUser->id)->exists()) {
                    $alreadyReviewed = true;
                    return null;
                }

                $created = $target->reviews()->create([
                    'reviewer_id' => $authUser->id,
                    'comment' => $dataReview['comment'],
                    'rating' => $dataReview['rating'],
                ]);

                if ($request->hasFile('images')) {
                    foreach ($request->file('images') as $file) {
                        $path = $file->store('reviews/images', 'public');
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
                'message' => 'Erro ao enviar a avaliação. Tente novamente.',
            ], 500);
        }

        if ($alreadyReviewed || !$review) {
            return response()->json([
                'message' => 'Você já enviou uma avaliação para este item.',
            ], 409);
        }

        $review->load(['user:id,name,user_type', 'images']);

        return response()->json([
            'message' => 'Avaliação feita com sucesso!',
            'data' => $review,
        ], 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(Review $review)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Review $review)
    {
        //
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

        $review = Review::with('images')->find($id);
        if (!$review) {
            return response()->json([
                'message' => 'Avaliação não encontrada.',
            ], 404);
        }

        if ((int) $review->reviewer_id !== (int) $authUser->id) {
            return response()->json([
                'message' => 'Você não tem permissão para excluir esta avaliação.',
            ], 403);
        }

        $filesToDelete = [];

        try {
            DB::transaction(function () use ($review, &$filesToDelete) {
                foreach ($review->images as $image) {
                    if ($image->path) {
                        $filesToDelete[] = $image->path;
                    }
                    $image->delete();
                }

                $review->delete();
            });
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'Não foi possível excluir a avaliação agora. Tente novamente.',
            ], 500);
        }

        foreach (array_unique($filesToDelete) as $path) {
            if (Storage::disk('public')->exists($path)) {
                Storage::disk('public')->delete($path);
            }
        }

        return response()->json([
            'message' => 'Avaliação excluída com sucesso.',
        ], 200);
    }
}
