<?php

namespace App\Http\Controllers;

use App\Models\ArtisticCategory;
use Illuminate\Http\Request;

class ArtisticCategoryController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $categories = ArtisticCategory::all();

        return $categories;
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
