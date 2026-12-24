<?php

namespace App\Http\Controllers;

use App\Models\EstablishmentCategory;
use Illuminate\Http\Request;

class EstablishmentCategoryController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $categories = EstablishmentCategory::all();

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
    public function show(EstablishmentCategory $establishmentCategory)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, EstablishmentCategory $establishmentCategory)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(EstablishmentCategory $establishmentCategory)
    {
        //
    }
}
