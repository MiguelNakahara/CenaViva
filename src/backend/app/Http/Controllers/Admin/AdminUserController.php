<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\Rule;

class AdminUserController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $query = User::query()->with('images:id,imageable_id,imageable_type,path');

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('user_type')) {
            $query->where('user_type', $request->query('user_type'));
        }

        if ($request->filled('search')) {
            $search = $request->query('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'LIKE', "%{$search}%")
                ->orWhere('email', 'LIKE', "%{$search}%");
            });
        }

        $users = $query->latest()->paginate(15);

        $counts = [
            'total' => User::count(),
            'active' => User::where('status', 'active')->count(),
            'review' => User::where('status', 'review')->count(),
            'suspended' => User::where('status', 'suspended')->count(),
            'artists' => User::where('user_type', 'artist')->count(),
            'venues' => User::where('user_type', 'venue')->count(),
            'customers' => User::where('user_type', 'customer')->count(),
        ];

        $recent = User::query()
            ->select(['id', 'name', 'user_type', 'status', 'created_at'])
            ->with('images:id,imageable_id,imageable_type,path')
            ->latest()
            ->limit(4)
            ->get()
            ->map(fn (User $item) => [
                'id' => $item->id,
                'name' => $item->name,
                'user_type' => $item->user_type instanceof \BackedEnum ? $item->user_type->value : (string) $item->user_type,
                'status' => $item->status instanceof \BackedEnum ? $item->status->value : (string) ($item->status ?? 'active'),
                'avatar' => $item->images->first()?->path,
            ])
            ->values();

        return response()->json(array_merge($users->toArray(), [
            'counts' => $counts,
            'highlights' => $recent,
        ]));
    }

    public function updateStatus(Request $request, User $user){
        if ($user->id === $request->user()->id) {
            return response()->json([
                'message' => 'Você não pode alterar o status da própria conta.',
            ], 422);
        }

        $validated = $request->validate([
            'status' => ['required', Rule::enum(UserStatus::class)],
        ]);

        $user->status = UserStatus::from($validated['status']);
        $user->save();

        if ($user->status !== UserStatus::ACTIVE) {
            $user->tokens()->delete();
        }
        Cache::forget(\App\Http\Controllers\LandingController::CACHE_KEY);

        return response()->json([
            'message' => 'Status do usuário atualizado.',
            'data' => $user,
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
    public function show(string $id)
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
