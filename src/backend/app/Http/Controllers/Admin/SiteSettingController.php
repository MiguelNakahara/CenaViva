<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

class SiteSettingController extends Controller
{
    public const TEXT_KEYS = [
        'hero_title',
        'hero_subtitle',
        'contact_email',
        'contact_phone',
        'about_title',
        'about_us',
    ];

    public const IMAGE_KEYS = [
        'site_logo',
        'hero_image',
        'about_image_1',
        'about_image_2',
        'about_image_3',
    ];

    public function index()
    {
        $settings = Cache::remember('site_settings', now()->addHours(24), function () {
            return SiteSetting::pluck('value', 'key')->toArray();
        });

        // Garante resposta em array mesmo caso exista cache antigo serializado como objeto
        if (!is_array($settings)) {
            Cache::forget('site_settings');
            $settings = SiteSetting::pluck('value', 'key')->toArray();
            Cache::put('site_settings', $settings, now()->addHours(24));
        }

        return response()->json([
            'data' => $settings,
        ]);
    }

    // Rota ADMIN: atualiza textos e imagens permitidos enviados pelo painel
    public function update(Request $request)
    {
        // Validação das imagens enviadas antes de gravar qualquer mudança
        $rules = [];
        foreach (self::IMAGE_KEYS as $key) {
            if ($request->hasFile($key)) {
                $rules[$key] = 'image|mimes:jpg,jpeg,png,webp|max:4096';
            }
        }
        foreach (self::TEXT_KEYS as $key) {
            if ($request->has($key)) {
                $rules[$key] = $key === 'about_us'
                    ? 'nullable|string|max:5000'
                    : ($key === 'contact_email' ? 'nullable|email|max:160' : 'nullable|string|max:255');
            }
        }
        if (!empty($rules)) {
            $request->validate($rules);
        }

        // 1. Atualiza os textos enviados (whitelist)
        foreach (self::TEXT_KEYS as $key) {
            if ($request->has($key)) {
                SiteSetting::updateOrCreate(
                    ['key' => $key],
                    ['value' => (string) ($request->input($key) ?? ''), 'type' => 'text']
                );
            }
        }

        // 2. Atualiza ou remove as imagens enviadas (whitelist)
        foreach (self::IMAGE_KEYS as $key) {
            if ($request->boolean("remove_{$key}")) {
                $current = SiteSetting::where('key', $key)->first();
                if ($current && $current->value) {
                    Storage::disk('public')->delete($current->value);
                }
                if ($current) {
                    $current->update(['value' => '']);
                }
            }

            if ($request->hasFile($key)) {
                $current = SiteSetting::where('key', $key)->first();
                if ($current && $current->value) {
                    Storage::disk('public')->delete($current->value);
                }

                $path = $request->file($key)->store('settings', 'public');

                SiteSetting::updateOrCreate(
                    ['key' => $key],
                    ['value' => $path, 'type' => 'image']
                );
            }
        }

        // Limpa o cache para refletir imediatamente em todo o site
        Cache::forget('site_settings');

        return response()->json([
            'message' => 'Configurações atualizadas com sucesso.',
            'data' => SiteSetting::pluck('value', 'key')->toArray(),
        ]);
    }
}
