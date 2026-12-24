<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Comando manual/agendado para limpeza de sessões expiradas (LGPD Art. 15/16)
Artisan::command('privacy:prune-sessions', function () {
    $lifetimeMinutes = max(60, (int) config('session.lifetime', 120));
    $cutoff = now()->subMinutes($lifetimeMinutes)->getTimestamp();
    $deleted = DB::table('sessions')->where('last_activity', '<', $cutoff)->delete();
    $this->info("Sessões expiradas removidas: {$deleted}");
})->purpose('Remove sessões expiradas da tabela sessions');

// Agendamento diário de retenção e descarte de credenciais temporárias
Schedule::command('sanctum:prune-expired --hours=24')->daily();
Schedule::command('auth:clear-resets')->daily();
Schedule::command('privacy:prune-sessions')->daily();
