<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $artisticCategories = [
            'Teatro',
            'Música',
            'Dança',
            'Artes Visuais',
            'Fotografia',
            'Literatura',
            'Cinema',
            'Artesanato',
            'Circo',
        ];

        foreach ($artisticCategories as $categoryName) {
            DB::table('artistic_categories')->updateOrInsert(
                ['name' => $categoryName],
                ['name' => $categoryName]
            );
        }

        DB::table('social_medias')->updateOrInsert(
            ['name' => 'Instagram'],
            ['name' => 'Instagram']
        );
        DB::table('establishment_categories')->updateOrInsert(
            ['name' => 'Teatro'],
            ['name' => 'Teatro']
        );
        DB::table('infrastructures')->updateOrInsert(
            ['name' => 'Ar-Condicionado'],
            ['name' => 'Ar-Condicionado']
        );

        $this->call(MediaSeeder::class);
    }
}
