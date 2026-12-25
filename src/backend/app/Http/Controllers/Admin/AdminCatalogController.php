<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ArtisticCategory;
use App\Models\EstablishmentCategory;
use App\Models\Infrastructure;
use App\Models\SocialMedia;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class AdminCatalogController extends Controller
{
    /**
     * Whitelist de tipos suportados pelo CRUD administrativo de catálogos.
     *
     * @var array<string, array{model: class-string<Model>, label: string, table: string}>
     */
    private const CATALOG_MAP = [
        'artistic' => [
            'model' => ArtisticCategory::class,
            'label' => 'Categoria artística',
            'table' => 'artistic_categories',
        ],
        'establishment' => [
            'model' => EstablishmentCategory::class,
            'label' => 'Categoria de estabelecimento',
            'table' => 'establishment_categories',
        ],
        'infrastructure' => [
            'model' => Infrastructure::class,
            'label' => 'Infraestrutura',
            'table' => 'infrastructures',
        ],
        'social_media' => [
            'model' => SocialMedia::class,
            'label' => 'Rede social',
            'table' => 'social_medias',
        ],
    ];

    public function index()
    {
        $artistic = ArtisticCategory::query()
            ->withCount('artists')
            ->orderByRaw('LOWER(name) ASC')
            ->get()
            ->map(fn (ArtisticCategory $item) => [
                'id' => $item->id,
                'name' => $item->name,
                'type' => 'artistic',
                'usage_count' => (int) ($item->artists_count ?? 0),
            ])
            ->values();

        $establishment = EstablishmentCategory::query()
            ->withCount('establishments')
            ->orderByRaw('LOWER(name) ASC')
            ->get()
            ->map(fn (EstablishmentCategory $item) => [
                'id' => $item->id,
                'name' => $item->name,
                'type' => 'establishment',
                'usage_count' => (int) ($item->establishments_count ?? 0),
            ])
            ->values();

        $infrastructure = Infrastructure::query()
            ->withCount('establishments')
            ->orderByRaw('LOWER(name) ASC')
            ->get()
            ->map(fn (Infrastructure $item) => [
                'id' => $item->id,
                'name' => $item->name,
                'type' => 'infrastructure',
                'usage_count' => (int) ($item->establishments_count ?? 0),
            ])
            ->values();

        $socialMedia = SocialMedia::query()
            ->orderByRaw('LOWER(name) ASC')
            ->get()
            ->map(function (SocialMedia $item) {
                $usage = DB::table('mediables')
                    ->where('social_media_id', $item->id)
                    ->count();

                return [
                    'id' => $item->id,
                    'name' => $item->name,
                    'type' => 'social_media',
                    'usage_count' => (int) $usage,
                ];
            })
            ->values();

        return response()->json([
            'data' => [
                'artistic' => $artistic,
                'establishment' => $establishment,
                'infrastructure' => $infrastructure,
                'social_media' => $socialMedia,
            ],
            'counts' => [
                'artistic' => $artistic->count(),
                'establishment' => $establishment->count(),
                'infrastructure' => $infrastructure->count(),
                'social_media' => $socialMedia->count(),
                'total_categories' => $artistic->count() + $establishment->count() + $infrastructure->count(),
            ],
        ]);
    }

    public function store(Request $request, string $type)
    {
        $config = $this->resolveType($type);
        if (!$config) {
            return response()->json(['message' => 'Tipo de catálogo inválido.'], 404);
        }

        $validated = $request->validate([
            'name' => 'required|string|min:2|max:120',
        ]);

        $name = trim($validated['name']);

        $exists = ($config['model'])::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->exists();

        if ($exists) {
            return response()->json([
                'message' => "{$config['label']} já cadastrada com esse nome.",
            ], 422);
        }

        $item = ($config['model'])::create(['name' => $name]);
        $this->clearRelatedCaches();

        return response()->json([
            'message' => "{$config['label']} criada com sucesso.",
            'data' => [
                'id' => $item->id,
                'name' => $item->name,
                'type' => $type,
                'usage_count' => 0,
            ],
        ], 201);
    }

    public function update(Request $request, string $type, int $id)
    {
        $config = $this->resolveType($type);
        if (!$config) {
            return response()->json(['message' => 'Tipo de catálogo inválido.'], 404);
        }

        $item = ($config['model'])::find($id);
        if (!$item) {
            return response()->json(['message' => "{$config['label']} não encontrada."], 404);
        }

        $validated = $request->validate([
            'name' => 'required|string|min:2|max:120',
        ]);

        $name = trim($validated['name']);

        $exists = ($config['model'])::query()
            ->where('id', '!=', $item->id)
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->exists();

        if ($exists) {
            return response()->json([
                'message' => "Já existe outra {$config['label']} com esse nome.",
            ], 422);
        }

        $item->name = $name;
        $item->save();
        $this->clearRelatedCaches();

        return response()->json([
            'message' => "{$config['label']} atualizada com sucesso.",
            'data' => [
                'id' => $item->id,
                'name' => $item->name,
                'type' => $type,
                'usage_count' => $this->countUsage($type, $item),
            ],
        ]);
    }

    public function destroy(string $type, int $id)
    {
        $config = $this->resolveType($type);
        if (!$config) {
            return response()->json(['message' => 'Tipo de catálogo inválido.'], 404);
        }

        $item = ($config['model'])::find($id);
        if (!$item) {
            return response()->json(['message' => "{$config['label']} não encontrada."], 404);
        }

        $usage = $this->countUsage($type, $item);
        if ($usage > 0) {
            return response()->json([
                'message' => "Não é possível remover: este item está vinculado a {$usage} registro(s).",
            ], 409);
        }

        $item->delete();
        $this->clearRelatedCaches();

        return response()->json([
            'message' => "{$config['label']} removida com sucesso.",
        ]);
    }

    private function resolveType(string $type): ?array
    {
        return self::CATALOG_MAP[$type] ?? null;
    }

    private function countUsage(string $type, Model $item): int
    {
        return match ($type) {
            'artistic' => (int) $item->artists()->count(),
            'establishment' => (int) $item->establishments()->count(),
            'infrastructure' => (int) $item->establishments()->count(),
            'social_media' => (int) DB::table('mediables')->where('social_media_id', $item->id)->count(),
            default => 0,
        };
    }

    private function clearRelatedCaches(): void
    {
        Cache::forget(\App\Http\Controllers\LandingController::CACHE_KEY);
        Cache::forget(\App\Http\Controllers\ArtisticCategoryController::CACHE_KEY);
        Cache::forget(\App\Http\Controllers\EstablishmentCategoryController::CACHE_KEY);
    }
}
