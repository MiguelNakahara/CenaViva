<?php

namespace App\Http\Controllers;

use App\Models\Artist;
use App\Models\ArtisticCategory;
use App\Models\Establishment;
use App\Models\EstablishmentCategory;
use App\Models\Event;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class LandingController extends Controller
{
    public const CACHE_KEY = 'landing_payload_v6';

    private const PER_PAGE_DEFAULT = 6;
    private const PER_PAGE_MAX = 24;

    /**
     * Endpoint agregado para o carregamento inicial da LandingPage em 1 única requisição.
     */
    public function index()
    {
        $payload = Cache::remember(self::CACHE_KEY, 15, function () {
            $nowSp = Carbon::now('America/Sao_Paulo');
            $todayStart = $nowSp->copy()->startOfDay()->utc();
            $todayEnd = $nowSp->copy()->endOfDay()->utc();

            // 1) Eventos de hoje (máx. 8)
            $todayEventModels = Event::select(['id', 'establishment_id', 'name', 'description', 'value', 'start_time', 'end_time'])
                ->whereHas('establishment', fn ($q) => $q->where('status', 'active')->whereHas('user', fn ($u) => $u->where('status', 'active')))
                ->with([
                    'images:id,imageable_id,imageable_type,path',
                    'artists' => fn ($q) => $q->whereHas('user', fn ($u) => $u->where('status', 'active')),
                    'artists.images:id,imageable_id,imageable_type,path',
                    'artists.user:id',
                    'artists.user.images:id,imageable_id,imageable_type,path',
                    'establishment:id,name',
                    'establishment.address:postal_code,neighborhood,city',
                ])
                ->where('start_time', '<=', $todayEnd)
                ->where('end_time', '>=', $todayStart)
                ->withAvg('reviews', 'rating')
                ->withCount('reviews')
                ->orderBy('start_time', 'asc')
                ->limit(8)
                ->get();

            $todayEvents = $todayEventModels
                ->map(fn (Event $event) => $this->formatEventCard($event))
                ->values()
                ->all();

            // 2) Primeira página do catálogo (tipo padrão: eventos)
            $catalogQuery = Event::select(['id', 'establishment_id', 'name', 'description', 'value', 'start_time', 'end_time'])
                ->whereHas('establishment', fn ($q) => $q->where('status', 'active')->whereHas('user', fn ($u) => $u->where('status', 'active')))
                ->with([
                    'images:id,imageable_id,imageable_type,path',
                    'artists' => fn ($q) => $q->whereHas('user', fn ($u) => $u->where('status', 'active')),
                    'artists.images:id,imageable_id,imageable_type,path',
                    'artists.user:id',
                    'artists.user.images:id,imageable_id,imageable_type,path',
                    'establishment:id,name',
                    'establishment.address:postal_code,neighborhood,city',
                    'establishment.categories:id,name',
                ])
                ->withAvg('reviews', 'rating')
                ->withCount('reviews')
                ->orderBy('start_time', 'asc');

            $catalogPaginator = $catalogQuery->paginate(self::PER_PAGE_DEFAULT, ['*'], 'page', 1);
            $catalogItems = collect($catalogPaginator->items())
                ->map(fn (Event $event) => $this->formatEventCard($event))
                ->values()
                ->all();

            // 3) Artistas em destaque (máx. 12)
            $featuredArtists = Artist::select(['user_id', 'artistic_name'])
                ->where('is_published', true)
                ->whereHas('user', fn ($q) => $q->where('status', 'active'))
                ->with([
                    'info:id,infoable_id,infoable_type,description',
                    'images:id,imageable_id,imageable_type,path',
                    'user:id',
                    'user.images:id,imageable_id,imageable_type,path',
                    'categories:id,name',
                ])
                ->withAvg('reviews', 'rating')
                ->withCount('reviews')
                ->orderBy('artistic_name', 'asc')
                ->limit(12)
                ->get()
                ->map(fn (Artist $artist) => $this->formatArtistCard($artist))
                ->values()
                ->all();

            // 4) Espaços culturais / estabelecimentos em destaque (máx. 12)
            $venuesRaw = Establishment::select(['id', 'name', 'capacity', 'created_at'])
                ->where('status', 'active')
                ->whereHas('user', fn ($q) => $q->where('status', 'active'))
                ->with([
                    'info:id,infoable_id,infoable_type,description',
                    'images:id,imageable_id,imageable_type,path',
                    'address:postal_code,street,neighborhood,city',
                    'categories:id,name',
                ])
                ->withAvg('reviews', 'rating')
                ->withCount('reviews')
                ->orderByDesc('reviews_avg_rating')
                ->orderByDesc('created_at')
                ->limit(12)
                ->get();

            $featuredVenues = $venuesRaw
                ->map(fn (Establishment $venue) => $this->formatVenueCard($venue))
                ->values()
                ->all();

            // 5) Pins leves para o mapa (espaços culturais + eventos ativos/próximos)
            $mapVenues = Establishment::select(['id', 'name'])
                ->where('status', 'active')
                ->whereHas('user', fn ($q) => $q->where('status', 'active'))
                ->with([
                    'info:id,infoable_id,infoable_type,description',
                    'images:id,imageable_id,imageable_type,path',
                    'address:postal_code,neighborhood,city',
                ])
                ->withAvg('reviews', 'rating')
                ->withCount('reviews')
                ->limit(50)
                ->get();

            $mapEvents = Event::select(['id', 'establishment_id', 'name', 'description', 'start_time'])
                ->whereHas('establishment', fn ($q) => $q->where('status', 'active')->whereHas('user', fn ($u) => $u->where('status', 'active')))
                ->with([
                    'images:id,imageable_id,imageable_type,path',
                    'establishment:id,name',
                    'establishment.address:postal_code,neighborhood,city',
                ])
                ->withAvg('reviews', 'rating')
                ->withCount('reviews')
                ->where('end_time', '>=', Carbon::now()->utc())
                ->orderBy('start_time', 'asc')
                ->limit(50)
                ->get();

            $mapPins = [];
            foreach ($mapVenues as $venue) {
                $addr = $venue->address->first();
                $lat = $addr?->pivot?->lat;
                $lng = $addr?->pivot?->lng;
                if ($lat !== null && $lng !== null && (float) $lat !== 0.0 && (float) $lng !== 0.0) {
                    $mapPins[] = [
                        'id' => "venue-{$venue->id}",
                        'tipo' => 'Espaço',
                        'nome' => $venue->name,
                        'local' => collect([$addr?->neighborhood, $addr?->city])->filter()->implode(' · ') ?: 'Agudos',
                        'imagem' => $venue->images->first()?->path ?? '',
                        'descricao' => $this->formatSnippet($venue->info?->description, 120),
                        'ratingAvg' => $venue->reviews_avg_rating !== null ? round((float) $venue->reviews_avg_rating, 1) : null,
                        'ratingCount' => (int) ($venue->reviews_count ?? 0),
                        'lat' => (float) $lat,
                        'lng' => (float) $lng,
                    ];
                }
            }

            foreach ($mapEvents as $eventModel) {
                $addr = $eventModel->establishment?->address?->first();
                $lat = $addr?->pivot?->lat;
                $lng = $addr?->pivot?->lng;
                if ($lat !== null && $lng !== null && (float) $lat !== 0.0 && (float) $lng !== 0.0) {
                    $mapPins[] = [
                        'id' => "event-{$eventModel->id}",
                        'tipo' => 'Evento',
                        'nome' => $eventModel->name,
                        'local' => $eventModel->establishment?->name ?: ($addr?->neighborhood ?? 'Agudos'),
                        'imagem' => $eventModel->images->first()?->path ?? '',
                        'descricao' => $this->formatSnippet($eventModel->description, 120),
                        'ratingAvg' => $eventModel->reviews_avg_rating !== null ? round((float) $eventModel->reviews_avg_rating, 1) : null,
                        'ratingCount' => (int) ($eventModel->reviews_count ?? 0),
                        'lat' => (float) $lat,
                        'lng' => (float) $lng,
                    ];
                }
            }

            // 6) Categorias mescladas (artísticas + espaços culturais)
            $artistCats = ArtisticCategory::query()->pluck('name')->all();
            $venueCats = EstablishmentCategory::query()->pluck('name')->all();
            $categories = collect(array_merge($artistCats, $venueCats))
                ->map(fn ($name) => trim((string) $name))
                ->filter()
                ->unique(fn ($name) => mb_strtolower($name))
                ->sort(SORT_NATURAL | SORT_FLAG_CASE)
                ->values()
                ->all();

            return [
                'today_events' => $todayEvents,
                'catalog' => [
                    'items' => $catalogItems,
                    'total' => $catalogPaginator->total(),
                    'has_more' => $catalogPaginator->hasMorePages(),
                    'page' => $catalogPaginator->currentPage(),
                ],
                'featured_artists' => $featuredArtists,
                'featured_venues' => $featuredVenues,
                'map_pins' => $mapPins,
                'categories' => $categories,
            ];
        });

        return response()->json($payload, 200);
    }

    /**
     * Endpoint de catálogo com filtros e paginação executados no banco de dados.
     */
    public function catalog(Request $request)
    {
        $rawType = (string) $request->query('type', 'evento');
        $type = in_array($rawType, ['evento', 'artista', 'estabelecimento'], true) ? $rawType : 'evento';

        $search = trim((string) $request->query('search', ''));
        $category = trim((string) $request->query('category', ''));
        $neighborhood = trim((string) $request->query('neighborhood', ''));
        $date = trim((string) $request->query('date', 'qualquer'));
        $price = trim((string) $request->query('price', 'qualquer'));
        $rating = trim((string) $request->query('rating', 'qualquer'));
        $sort = trim((string) $request->query('sort', 'padrao'));
        $page = max(1, (int) $request->query('page', 1));
        $perPage = max(1, min(self::PER_PAGE_MAX, (int) $request->query('per_page', self::PER_PAGE_DEFAULT)));

        if ($type === 'artista') {
            $query = Artist::select(['user_id', 'artistic_name'])
                ->where('is_published', true)
                ->whereHas('user', fn ($q) => $q->where('status', 'active'))
                ->with([
                    'info:id,infoable_id,infoable_type,description',
                    'images:id,imageable_id,imageable_type,path',
                    'user:id',
                    'user.images:id,imageable_id,imageable_type,path',
                    'categories:id,name',
                ])
                ->withAvg('reviews', 'rating')
                ->withCount('reviews');

            if ($search !== '') {
                $pattern = '%' . mb_strtolower($search) . '%';
                $query->whereRaw('LOWER(artistic_name) LIKE ?', [$pattern]);
            }

            if ($category !== '' && $category !== 'todas') {
                $catPattern = '%' . mb_strtolower($category) . '%';
                $query->whereHas('categories', fn ($q) => $q->whereRaw('LOWER(name) LIKE ?', [$catPattern]));
            }

            if ($neighborhood !== '') {
                $addrPattern = '%' . mb_strtolower($neighborhood) . '%';
                $query->whereHas('user.address', function ($q) use ($addrPattern) {
                    $q->whereRaw('LOWER(neighborhood) LIKE ?', [$addrPattern])
                        ->orWhereRaw('LOWER(city) LIKE ?', [$addrPattern]);
                });
            }

            $this->applyRatingFilter($query, Artist::class, 'artists', 'user_id', $rating);
            $this->applySortOrder($query, 'artista', $sort);

            $paginator = $query->paginate($perPage, ['*'], 'page', $page);
            $items = collect($paginator->items())->map(fn (Artist $a) => $this->formatArtistCard($a))->values();
        } elseif ($type === 'estabelecimento') {
            $query = Establishment::select(['id', 'name', 'capacity', 'created_at'])
                ->where('status', 'active')
                ->whereHas('user', fn ($q) => $q->where('status', 'active'))
                ->with([
                    'info:id,infoable_id,infoable_type,description',
                    'images:id,imageable_id,imageable_type,path',
                    'address:postal_code,street,neighborhood,city',
                    'categories:id,name',
                ])
                ->withAvg('reviews', 'rating')
                ->withCount('reviews');

            if ($search !== '') {
                $pattern = '%' . mb_strtolower($search) . '%';
                $query->where(function ($q) use ($pattern) {
                    $q->whereRaw('LOWER(name) LIKE ?', [$pattern])
                        ->orWhereHas('address', function ($aq) use ($pattern) {
                            $aq->whereRaw('LOWER(neighborhood) LIKE ?', [$pattern])
                                ->orWhereRaw('LOWER(city) LIKE ?', [$pattern]);
                        });
                });
            }

            if ($category !== '' && $category !== 'todas') {
                $catPattern = '%' . mb_strtolower($category) . '%';
                $query->whereHas('categories', fn ($q) => $q->whereRaw('LOWER(name) LIKE ?', [$catPattern]));
            }

            if ($neighborhood !== '') {
                $addrPattern = '%' . mb_strtolower($neighborhood) . '%';
                $query->whereHas('address', function ($q) use ($addrPattern) {
                    $q->whereRaw('LOWER(neighborhood) LIKE ?', [$addrPattern])
                        ->orWhereRaw('LOWER(city) LIKE ?', [$addrPattern]);
                });
            }

            $this->applyRatingFilter($query, Establishment::class, 'establishments', 'id', $rating);
            $this->applySortOrder($query, 'estabelecimento', $sort);

            $paginator = $query->paginate($perPage, ['*'], 'page', $page);
            $items = collect($paginator->items())->map(fn (Establishment $e) => $this->formatVenueCard($e))->values();
        } else {
            $query = Event::select(['id', 'establishment_id', 'name', 'description', 'value', 'start_time', 'end_time'])
                ->whereHas('establishment', fn ($q) => $q->where('status', 'active')->whereHas('user', fn ($u) => $u->where('status', 'active')))
                ->with([
                    'images:id,imageable_id,imageable_type,path',
                    'artists' => fn ($q) => $q->whereHas('user', fn ($u) => $u->where('status', 'active')),
                    'artists.images:id,imageable_id,imageable_type,path',
                    'artists.user:id',
                    'artists.user.images:id,imageable_id,imageable_type,path',
                    'establishment:id,name',
                    'establishment.address:postal_code,neighborhood,city',
                    'establishment.categories:id,name',
                ])
                ->withAvg('reviews', 'rating')
                ->withCount('reviews');

            if ($search !== '') {
                $pattern = '%' . mb_strtolower($search) . '%';
                $query->where(function ($q) use ($pattern) {
                    $q->whereRaw('LOWER(name) LIKE ?', [$pattern])
                        ->orWhereHas('establishment', fn ($eq) => $eq->whereRaw('LOWER(name) LIKE ?', [$pattern]))
                        ->orWhereHas('establishment.address', function ($aq) use ($pattern) {
                            $aq->whereRaw('LOWER(neighborhood) LIKE ?', [$pattern])
                                ->orWhereRaw('LOWER(city) LIKE ?', [$pattern]);
                        })
                        ->orWhereHas('artists', fn ($arq) => $arq->whereRaw('LOWER(artistic_name) LIKE ?', [$pattern]));
                });
            }

            if ($category !== '' && $category !== 'todas') {
                $catPattern = '%' . mb_strtolower($category) . '%';
                $query->where(function ($q) use ($catPattern) {
                    $q->whereHas('establishment.categories', fn ($cq) => $cq->whereRaw('LOWER(name) LIKE ?', [$catPattern]))
                        ->orWhereHas('artists.categories', fn ($cq) => $cq->whereRaw('LOWER(name) LIKE ?', [$catPattern]));
                });
            }

            if ($neighborhood !== '') {
                $addrPattern = '%' . mb_strtolower($neighborhood) . '%';
                $query->whereHas('establishment.address', function ($q) use ($addrPattern) {
                    $q->whereRaw('LOWER(neighborhood) LIKE ?', [$addrPattern])
                        ->orWhereRaw('LOWER(city) LIKE ?', [$addrPattern]);
                });
            }

            if ($date !== '' && $date !== 'qualquer') {
                $nowSp = Carbon::now('America/Sao_Paulo');
                if ($date === 'hoje') {
                    $query->where('start_time', '<=', $nowSp->copy()->endOfDay()->utc())
                        ->where('end_time', '>=', $nowSp->copy()->startOfDay()->utc());
                } elseif ($date === 'esta-semana') {
                    $query->where('start_time', '>=', $nowSp->copy()->startOfDay()->utc())
                        ->where('start_time', '<=', $nowSp->copy()->endOfWeek()->utc());
                } elseif ($date === 'este-mes') {
                    $query->where('start_time', '>=', $nowSp->copy()->startOfMonth()->utc())
                        ->where('start_time', '<=', $nowSp->copy()->endOfMonth()->utc());
                }
            }

            if ($price === 'gratuito') {
                $query->where(fn ($q) => $q->whereNull('value')->orWhere('value', '<=', 0));
            } elseif ($price === 'pago') {
                $query->where('value', '>', 0);
            }

            $this->applyRatingFilter($query, Event::class, 'events', 'id', $rating);
            $this->applySortOrder($query, 'evento', $sort);

            $paginator = $query->paginate($perPage, ['*'], 'page', $page);
            if ($page > 1 && $paginator->isEmpty() && $paginator->total() > 0) {
                $paginator = $query->paginate($perPage, ['*'], 'page', $paginator->lastPage());
            }
            $items = collect($paginator->items())->map(fn (Event $ev) => $this->formatEventCard($ev))->values()->all();
        }

        return response()->json([
            'items' => $items,
            'total' => $paginator->total(),
            'has_more' => $paginator->hasMorePages(),
            'page' => $paginator->currentPage(),
        ], 200);
    }

    private function formatEventCard(Event $event): array
    {
        $est = $event->establishment;
        $addr = $est?->address?->first();
        $value = (float) ($event->value ?? 0);
        $isFree = $value <= 0;
        $firstImage = $event->images->first()?->path ?? '';

        $artists = $event->artists->map(function (Artist $artist) {
            return [
                'id' => $artist->user_id,
                'name' => $artist->artistic_name,
                'avatar' => $this->resolveArtistAvatar($artist),
            ];
        })->values()->all();

        return [
            'id' => $event->id,
            'itemKey' => "evento-{$event->id}",
            'tipo' => 'evento',
            'titulo' => $event->name,
            'descricao' => $this->formatSnippet($event->description),
            'imagem' => $firstImage,
            'dataHora' => $event->start_time
                ? Carbon::parse($event->start_time)->utc()->toIso8601ZuluString()
                : '',
            'dataFim' => $event->end_time
                ? Carbon::parse($event->end_time)->utc()->toIso8601ZuluString()
                : '',
            'preco' => $isFree
                ? ['tipo' => 'gratuito', 'type' => 'free', 'valor' => 0]
                : ['tipo' => 'pago', 'type' => 'paid', 'valor' => $value],
            'establishmentId' => $event->establishment_id,
            'ratingAvg' => $event->reviews_avg_rating !== null ? round((float) $event->reviews_avg_rating, 1) : null,
            'ratingCount' => (int) ($event->reviews_count ?? 0),
            'local' => [
                'nome' => (string) ($est?->name ?? ''),
                'bairro' => (string) ($addr?->neighborhood ?? ''),
                'cidade' => (string) ($addr?->city ?? ''),
            ],
            'artists' => $artists,
        ];
    }

    private function formatArtistCard(Artist $artist): array
    {
        $categories = $artist->categories->pluck('name')->filter()->values()->all();

        return [
            'id' => $artist->user_id,
            'itemKey' => "artista-{$artist->user_id}",
            'tipo' => 'artista',
            'nome' => $artist->artistic_name,
            'titulo' => $artist->artistic_name,
            'descricao' => $this->formatSnippet($artist->info?->description),
            'imagem' => $this->resolveArtistAvatar($artist),
            'categoria' => implode(' / ', array_slice($categories, 0, 5)) ?: 'Artista',
            'categoriaLabel' => implode(' / ', array_slice($categories, 0, 5)) ?: 'Artista',
            'categories' => $categories,
            'ratingAvg' => $artist->reviews_avg_rating !== null ? round((float) $artist->reviews_avg_rating, 1) : null,
            'ratingCount' => (int) ($artist->reviews_count ?? 0),
        ];
    }

    private function formatVenueCard(Establishment $venue): array
    {
        $addr = $venue->address->first();
        $categories = $venue->categories->pluck('name')->filter()->values()->all();
        $streetLine = collect([$addr?->street, $addr?->pivot?->number])->filter()->implode(', ');
        $cityLine = collect([$addr?->neighborhood, $addr?->city])->filter()->implode(' · ');

        return [
            'id' => $venue->id,
            'itemKey' => "estabelecimento-{$venue->id}",
            'tipo' => 'estabelecimento',
            'nome' => $venue->name,
            'titulo' => $venue->name,
            'descricao' => $this->formatSnippet($venue->info?->description),
            'imagem' => $venue->images->first()?->path ?? '',
            'endereco' => collect([$streetLine, $cityLine])->filter()->implode(' — ') ?: 'Endereço não informado',
            'capacidade' => (int) ($venue->capacity ?? 0),
            'categoriaLabel' => implode(' / ', array_slice($categories, 0, 5)) ?: 'Espaço cultural',
            'categories' => $categories,
            'ratingAvg' => $venue->reviews_avg_rating !== null ? round((float) $venue->reviews_avg_rating, 1) : null,
            'ratingCount' => (int) ($venue->reviews_count ?? 0),
            'local' => [
                'nome' => $venue->name,
                'bairro' => (string) ($addr?->neighborhood ?? ''),
                'cidade' => (string) ($addr?->city ?? ''),
            ],
        ];
    }

    private function applySortOrder($query, string $type, string $sort): void
    {
        $nameCol = $type === 'artista' ? 'artistic_name' : 'name';

        switch ($sort) {
            case 'nome-asc':
                $query->orderByRaw("LOWER({$nameCol}) ASC");
                return;
            case 'nome-desc':
                $query->orderByRaw("LOWER({$nameCol}) DESC");
                return;
            case 'avaliacao-desc':
                $query->orderByRaw('reviews_avg_rating DESC NULLS LAST')
                    ->orderByDesc('reviews_count')
                    ->orderByRaw("LOWER({$nameCol}) ASC");
                return;
            case 'avaliacao-asc':
                $query->orderByRaw('reviews_avg_rating ASC NULLS LAST')
                    ->orderByDesc('reviews_count')
                    ->orderByRaw("LOWER({$nameCol}) ASC");
                return;
            case 'mais-avaliados':
                $query->orderByDesc('reviews_count')
                    ->orderByRaw('reviews_avg_rating DESC NULLS LAST')
                    ->orderByRaw("LOWER({$nameCol}) ASC");
                return;
            case 'recentes':
                $query->orderByDesc('created_at');
                return;
            case 'data-asc':
                if ($type === 'evento') {
                    $query->orderBy('start_time', 'asc');
                    return;
                }
                break;
            case 'data-desc':
                if ($type === 'evento') {
                    $query->orderBy('start_time', 'desc');
                    return;
                }
                break;
            case 'preco-asc':
                if ($type === 'evento') {
                    $query->orderByRaw('COALESCE(value, 0) ASC')->orderBy('start_time', 'asc');
                    return;
                }
                break;
            case 'preco-desc':
                if ($type === 'evento') {
                    $query->orderByRaw('COALESCE(value, 0) DESC')->orderBy('start_time', 'asc');
                    return;
                }
                break;
            case 'capacidade-desc':
                if ($type === 'estabelecimento') {
                    $query->orderByDesc('capacity')->orderByRaw("LOWER({$nameCol}) ASC");
                    return;
                }
                break;
            case 'capacidade-asc':
                if ($type === 'estabelecimento') {
                    $query->orderBy('capacity', 'asc')->orderByRaw("LOWER({$nameCol}) ASC");
                    return;
                }
                break;
        }

        // Ordenação padrão por tipo
        if ($type === 'artista') {
            $query->orderByRaw('LOWER(artistic_name) ASC');
        } elseif ($type === 'estabelecimento') {
            $query->orderByRaw('reviews_avg_rating DESC NULLS LAST')
                ->orderByDesc('created_at');
        } else {
            $query->orderBy('start_time', 'asc');
        }
    }

    private function applyRatingFilter($query, string $modelClass, string $table, string $localKey, string $rating): void
    {
        if ($rating === '' || $rating === 'qualquer') {
            return;
        }

        if ($rating === 'com-avaliacao') {
            $query->has('reviews');
            return;
        }

        if ($rating === 'sem-avaliacao') {
            $query->doesntHave('reviews');
            return;
        }

        if (is_numeric($rating)) {
            $min = (float) $rating;
            if ($min >= 1 && $min <= 5) {
                $query->whereRaw(
                    "(SELECT AVG(r.rating) FROM reviewables r WHERE r.reviewable_type = ? AND r.reviewable_id = {$table}.{$localKey}) >= ?",
                    [$modelClass, $min]
                );
            }
        }
    }

    private function formatSnippet(?string $text, int $maxLength = 160): string
    {
        $normalized = preg_replace('/\s+/', ' ', trim((string) $text));
        if ($normalized === null || $normalized === '') {
            return '';
        }

        return Str::limit($normalized, $maxLength, '...');
    }

    private function resolveArtistAvatar(Artist $artist): string
    {
        $userImages = $artist->user?->images ?? collect();
        $artistImages = $artist->images ?? collect();

        $avatar = $artistImages->first() ?? $userImages->first();
        return (string) ($avatar?->path ?? '');
    }
}
