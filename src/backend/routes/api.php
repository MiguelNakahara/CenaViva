<?php

use App\Http\Controllers\Admin\AdminCatalogController;
use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\AdminEstablishmentController;
use App\Http\Controllers\Admin\AdminUserController;
use App\Http\Controllers\Admin\SiteSettingController;
use App\Http\Controllers\Admin\TeamMemberController;
use App\Http\Controllers\ArtistController;
use App\Http\Controllers\ArtisticCategoryController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\ContactController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\EstablishmentController;
use App\Http\Controllers\EstablishmentCategoryController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\InfrastructureController;
use App\Http\Controllers\LandingController;
use App\Http\Controllers\NewsController;
use App\Http\Controllers\PasswordResetController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\SocialMediaController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

// Auth pública (com rate limiting contra força bruta e enumeração)
Route::post('register', [AuthController::class, 'register'])
    ->middleware('throttle:10,1')
    ->name('auth.register');
Route::post('login', [AuthController::class, 'login'])
    ->middleware('throttle:5,1')
    ->name('auth.login');
Route::post('auth/google', [AuthController::class, 'googleLogin'])
    ->middleware('throttle:5,1')
    ->name('auth.google-login');
Route::post('forgot-password', [PasswordResetController::class, 'forgot'])
    ->middleware('throttle:5,1')
    ->name('password.email');
Route::post('reset-password', [PasswordResetController::class, 'reset'])
    ->middleware('throttle:5,1')
    ->name('password.update');

// Leitura pública de catálogos e listas de apoio
Route::get('categories/artist', [ArtisticCategoryController::class, 'index']);
Route::get('categories/venue', [EstablishmentCategoryController::class, 'index']);
Route::get('infrastructures', [InfrastructureController::class, 'index']);
Route::get('social-medias', [SocialMediaController::class, 'index']);

// Landing (agregado + catálogo filtrado/paginado no backend)
Route::get('landing', [LandingController::class, 'index']);
Route::get('landing/catalog', [LandingController::class, 'catalog'])
    ->middleware('throttle:60,1');

// News & Contato
Route::get('news', [NewsController::class, 'index']);
Route::post('contact', [ContactController::class, 'send'])
    ->middleware('throttle:5,1');

// Leitura pública de perfis (controller filtra campos privados quando não é o próprio titular)
Route::get('/user/{id}', [UserController::class, 'show']);
Route::get('/users/{id}', [UserController::class, 'show']);

// Leitura pública de estabelecimentos
Route::get('establishments', [EstablishmentController::class, 'index']);
Route::get('establishments/{establishment}', [EstablishmentController::class, 'show']);

// Leitura pública de eventos
Route::get('events/inactives/{establishmentId}', [EventController::class, 'showInactiveEvents']);
Route::get('events/actives/{establishmentId}', [EventController::class, 'showActiveEvents']);
Route::get('events', [EventController::class, 'index']);
Route::get('events/{event}', [EventController::class, 'show']);

// Leitura pública de avaliações
Route::get('reviews', [ReviewController::class, 'index']);

// Leitura pública de artistas e documentos publicados no portfólio (currículos/clippings)
Route::get('artists/search', [ArtistController::class, 'searchArtist'])
    ->middleware('throttle:60,1');
Route::get('artists', [ArtistController::class, 'index']);
Route::get('artist/{id}', [ArtistController::class, 'show']);
Route::get('/documents/{id}', [DocumentController::class, 'show'])
    ->middleware('throttle:30,1')
    ->name('documents.show');
    
Route::get('/settings', [SiteSettingController::class, 'index']);
Route::get('/team-members', [TeamMemberController::class, 'index']);
// =========================================================================
// ROTAS PROTEGIDAS (exigem token Bearer válido via Laravel Sanctum)
// =========================================================================
Route::middleware('auth:sanctum')->group(function () {
    // Logout real (revoga token atual ou todos os dispositivos)
    Route::post('/logout', [AuthController::class, 'logout'])->name('auth.logout');
    Route::post('/logout-all', [AuthController::class, 'logoutAll'])->name('auth.logout-all');

    // Usuário autenticado & gestão da própria conta
    Route::get('/user', [UserController::class, 'me']);
    Route::get('/me', [UserController::class, 'me']);
    Route::get('/me/export', [UserController::class, 'export'])->middleware('throttle:10,1');
    Route::get('/users', [UserController::class, 'index']);
    Route::post('/users/{id}', [UserController::class, 'update']);
    Route::put('/users/{id}', [UserController::class, 'update']);
    Route::patch('/users/{id}', [UserController::class, 'update']);
    Route::delete('/users/{id}', [UserController::class, 'destroy']);

    // Consentimentos LGPD do próprio usuário
    Route::get('/consents', [UserController::class, 'consents']);
    Route::post('/consents', [UserController::class, 'storeConsent']);

    // Artista (somente o próprio titular ou admin)
    Route::put('artist/{id}', [ArtistController::class, 'update']);
    Route::patch('artist/{id}/publish', [ArtistController::class, 'updatePublish']);

    // Estabelecimentos (somente dono autenticado)
    Route::get('my-establishments/{id}', [EstablishmentController::class, 'myEstablishments']);
    Route::post('establishments', [EstablishmentController::class, 'store']);
    Route::put('establishments/{establishment}', [EstablishmentController::class, 'update']);
    Route::patch('establishments/{establishment}', [EstablishmentController::class, 'update']);
    Route::delete('establishments/{establishment}', [EstablishmentController::class, 'destroy']);

    // Eventos (somente dono do estabelecimento)
    Route::post('events', [EventController::class, 'store']);
    Route::put('events/{event}', [EventController::class, 'update']);
    Route::patch('events/{event}', [EventController::class, 'update']);
    Route::delete('events/{event}', [EventController::class, 'destroy']);

    // Avaliações
    Route::post('reviews', [ReviewController::class, 'store'])->middleware('throttle:30,1');
    Route::delete('reviews/{review}', [ReviewController::class, 'destroy']);
});

Route::prefix('admin')
    ->middleware(['auth:sanctum', 'admin'])
    ->group(function () {
        Route::get('/dashboard', [AdminDashboardController::class, 'index' ]);

        Route::get('/establishments', [AdminEstablishmentController::class, 'index']);
        Route::patch('/establishments/{establishment}/status', [AdminEstablishmentController::class, 'updateStatus']);

        Route::patch('/users/{user}/status', [AdminUserController::class, 'updateStatus']);
        Route::get('/users', [AdminUserController::class, 'index']);


        Route::post('/settings', [SiteSettingController::class, 'update']);

        Route::post('/team-members', [TeamMemberController::class, 'store']);
        Route::post('/team-members/{teamMember}', [TeamMemberController::class, 'update']);
        Route::put('/team-members/{teamMember}', [TeamMemberController::class, 'update']);
        Route::delete('/team-members/{teamMember}', [TeamMemberController::class, 'destroy']);

        Route::get('/catalogs', [AdminCatalogController::class, 'index']);
        Route::post('/catalogs/{type}', [AdminCatalogController::class, 'store']);
        Route::put('/catalogs/{type}/{id}', [AdminCatalogController::class, 'update']);
        Route::delete('/catalogs/{type}/{id}', [AdminCatalogController::class, 'destroy']);
    });
