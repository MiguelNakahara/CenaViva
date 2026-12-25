<?php

namespace App\Http\Controllers;

use App\Models\ArtisticCategory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class ArtisticCategoryController extends Controller
{
    public const CACHE_KEY = 'catalog_artistic_categories_v1';

    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $categories = Cache::remember(self::CACHE_KEY, 600, function () {
            return ArtisticCategory::orderBy('name')->get()->toArray();
        });

        if (!is_array($categories)) {
            $categories = ArtisticCategory::orderBy('name')->get()->toArray();
            Cache::put(self::CACHE_KEY, $categories, 600);
        }

        return response()->json($categories);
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
    public function show(ArtisticCategory $artisticCategory)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, ArtisticCategory $artisticCategory)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(ArtisticCategory $artisticCategory)
    {
        //
    }
}
