<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\TeamMember;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class TeamMemberController extends Controller
{
    public function index()
    {
        $members = TeamMember::query()
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        return response()->json([
            'data' => $members,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'role' => 'required|string|max:120',
            'image' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:4096',
            'sort_order' => 'nullable|integer|min:0|max:9999',
        ]);

        $imagePath = null;
        if ($request->hasFile('image')) {
            $imagePath = $request->file('image')->store('team', 'public');
        }

        $member = TeamMember::create([
            'name' => trim($validated['name']),
            'role' => trim($validated['role']),
            'image' => $imagePath,
            'sort_order' => $validated['sort_order'] ?? ((TeamMember::max('sort_order') ?? 0) + 1),
        ]);

        return response()->json([
            'message' => 'Membro da equipe adicionado.',
            'data' => $member,
        ], 201);
    }

    public function update(Request $request, TeamMember $teamMember)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'role' => 'required|string|max:120',
            'image' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:4096',
            'remove_image' => 'nullable|boolean',
            'sort_order' => 'nullable|integer|min:0|max:9999',
        ]);

        $teamMember->name = trim($validated['name']);
        $teamMember->role = trim($validated['role']);
        if (array_key_exists('sort_order', $validated) && $validated['sort_order'] !== null) {
            $teamMember->sort_order = (int) $validated['sort_order'];
        }

        if ($request->boolean('remove_image') && $teamMember->image) {
            Storage::disk('public')->delete($teamMember->image);
            $teamMember->image = null;
        }

        if ($request->hasFile('image')) {
            if ($teamMember->image) {
                Storage::disk('public')->delete($teamMember->image);
            }
            $teamMember->image = $request->file('image')->store('team', 'public');
        }

        $teamMember->save();

        return response()->json([
            'message' => 'Membro da equipe atualizado.',
            'data' => $teamMember,
        ]);
    }

    public function destroy(TeamMember $teamMember)
    {
        if ($teamMember->image) {
            Storage::disk('public')->delete($teamMember->image);
        }

        $teamMember->delete();

        return response()->json([
            'message' => 'Membro da equipe removido.',
        ]);
    }
}
