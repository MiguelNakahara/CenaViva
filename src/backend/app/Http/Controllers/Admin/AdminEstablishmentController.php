<?php

namespace App\Http\Controllers\Admin;

use App\Enums\EstablishmentStatus;
use App\Http\Controllers\Controller;
use App\Models\Establishment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\Rule;

class AdminEstablishmentController extends Controller
{
    public function index(Request $request)
    {
        $query = Establishment::query()->with([
            'user:id,name',
            'images:id,imageable_id,imageable_type,path',
        ]);

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('search')) {
            $search = $request->query('search');
            $query->where('name', 'LIKE', "%{$search}%");
        }

        $establishments = $query->latest()->paginate(15);

        $counts = [
            'total' => Establishment::count(),
            'active' => Establishment::where('status', 'active')->count(),
            'review' => Establishment::where('status', 'review')->count(),
            'suspended' => Establishment::where('status', 'suspended')->count(),
        ];

        $recent = Establishment::query()
            ->select(['id', 'name', 'status', 'created_at'])
            ->with('images:id,imageable_id,imageable_type,path')
            ->orderByRaw("CASE WHEN status = 'review' THEN 0 ELSE 1 END")
            ->latest()
            ->limit(3)
            ->get()
            ->map(fn (Establishment $item) => [
                'id' => $item->id,
                'name' => $item->name,
                'status' => $item->status instanceof \BackedEnum ? $item->status->value : (string) ($item->status ?? 'active'),
                'cover' => $item->images->first()?->path,
            ])
            ->values();

        return response()->json(array_merge($establishments->toArray(), [
            'counts' => $counts,
            'highlights' => $recent,
        ]));
    }

    public function updateStatus(Request $request, Establishment $establishment)
    {
        $validated = $request->validate([
            'status' => ['required', Rule::enum(EstablishmentStatus::class)],
        ]);

        $establishment->status = $validated['status'];
        $establishment->save();
        Cache::forget(\App\Http\Controllers\LandingController::CACHE_KEY);

        return response()->json([
            'message' => 'Status do estabelecimento atualizado.',
            'data' => $establishment,
        ]);
    }
}
