<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote')->hourly();

/*
|--------------------------------------------------------------------------
| Tareas programadas del SaaS (RF-SA-58, RF-SA-115)
|--------------------------------------------------------------------------
*/

// RF-SA-58: Cobranza automática diaria (trials, past_due, suspensiones)
Schedule::command('saas:billing:process')->dailyAt('00:30');

// RF-SA-115: Verificar uso de tenants y alertar al 80/100%
Schedule::command('saas:usage:check')->dailyAt('01:00');

// Limpieza de tokens expirados de Sanctum
Schedule::command('sanctum:prune-expired --hours=24')->daily();

// Recordatorios automáticos diarios de citas y vacunas por WhatsApp
Schedule::command('whatsapp:send-reminders')->dailyAt('08:30');
