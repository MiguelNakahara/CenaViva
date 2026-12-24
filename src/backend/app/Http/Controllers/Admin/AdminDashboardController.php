<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Establishment;
use App\Models\Event;
use App\Models\Review;
use App\Models\User;
use Illuminate\Http\Request;

class AdminDashboardController extends Controller
{
    /**
     * Retorna os indicadores e listas recentes para o painel administrativo unificado.
     * Mantém minimização de dados (LGPD): não expõe CPF, e-mail ou data de nascimento.
     */
    public function index()
    {
        $now = now();
        $weekStart = $now->copy()->subDays(7)->startOfDay();
        $weekEnd = $now->copy()->addDays(45)->endOfDay();

        $totalUsers = User::count();
        $totalArtists = User::where('user_type', 'artist')->count();
        $totalVenues = User::where('user_type', 'venue')->count();
        $totalEstablishments = Establishment::count();
        $pendingEstablishments = Establishment::where('status', 'review')->count();
        $totalActiveEvents = Event::where('end_time', '>=', $now)->count();
        $totalReviews = Review::count();

        $recentUsers = User::query()
            ->select(['id', 'name', 'user_type', 'status', 'created_at'])
            ->with('images:id,imageable_id,imageable_type,path')
            ->latest()
            ->limit(10)
            ->get()
            ->map(function (User $user) {
                $userType = $user->user_type instanceof \BackedEnum
                    ? $user->user_type->value
                    : (string) $user->user_type;
                $status = $user->status instanceof \BackedEnum
                    ? $user->status->value
                    : (string) ($user->status ?? 'active');
                $avatar = $user->images->first();

                return [
                    'id' => $user->id,
                    'name' => $user->name,
                    'user_type' => $userType,
                    'status' => $status,
                    'avatar' => $avatar?->path,
                    'created_at' => $user->created_at?->toIso8601String(),
                ];
            })
            ->values();

        $recentEstablishments = Establishment::query()
            ->select(['id', 'user_id', 'name', 'capacity', 'status', 'created_at'])
            ->with([
                'user:id,name',
                'images:id,imageable_id,imageable_type,path',
            ])
            ->latest()
            ->limit(12)
            ->get()
            ->map(function (Establishment $establishment) {
                $status = $establishment->status instanceof \BackedEnum
                    ? $establishment->status->value
                    : (string) ($establishment->status ?? 'active');
                $cover = $establishment->images->first();

                return [
                    'id' => $establishment->id,
                    'user_id' => $establishment->user_id,
                    'owner_name' => $establishment->user?->name ?? '—',
                    'name' => $establishment->name,
                    'capacity' => $establishment->capacity,
                    'status' => $status,
                    'cover' => $cover?->path,
                    'created_at' => $establishment->created_at?->toIso8601String(),
                ];
            })
            ->values();

        $pendingReviewList = Establishment::query()
            ->select(['id', 'user_id', 'name', 'capacity', 'status', 'created_at'])
            ->with([
                'user:id,name',
                'images:id,imageable_id,imageable_type,path',
            ])
            ->where('status', 'review')
            ->latest()
            ->limit(3)
            ->get()
            ->map(function (Establishment $establishment) {
                return [
                    'id' => $establishment->id,
                    'name' => $establishment->name,
                    'owner_name' => $establishment->user?->name ?? '—',
                    'status' => 'review',
                    'cover' => $establishment->images->first()?->path,
                    'created_at' => $establishment->created_at?->toIso8601String(),
                ];
            })
            ->values();

        $upcomingEvents = Event::query()
            ->select(['id', 'establishment_id', 'name', 'value', 'start_time', 'end_time'])
            ->with([
                'establishment:id,name',
                'images:id,imageable_id,imageable_type,path',
            ])
            ->whereBetween('start_time', [$weekStart, $weekEnd])
            ->orderBy('start_time', 'asc')
            ->limit(24)
            ->get()
            ->map(function (Event $event) {
                return [
                    'id' => $event->id,
                    'establishment_id' => $event->establishment_id,
                    'establishment_name' => $event->establishment?->name ?? '—',
                    'name' => $event->name,
                    'value' => $event->value,
                    'start_time' => $event->start_time,
                    'end_time' => $event->end_time,
                    'cover' => $event->images->first()?->path,
                ];
            })
            ->values();

        return response()->json([
            'data' => [
                'total_users' => $totalUsers,
                'total_artists' => $totalArtists,
                'total_venues' => $totalVenues,
                'total_active_events' => $totalActiveEvents,
                'total_establishments' => $totalEstablishments,
                'pending_establishments' => $pendingEstablishments,
                'total_reviews' => $totalReviews,
                'recent_users' => $recentUsers,
                'recent_establishments' => $recentEstablishments,
                'pending_review_list' => $pendingReviewList,
                'upcoming_events' => $upcomingEvents,
            ],
        ]);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        //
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
    public function show(string $id)
    {
        //
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(string $id)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        //
    }
}
