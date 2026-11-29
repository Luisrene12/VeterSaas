<?php

namespace App\Console\Commands;

use App\Models\AuditLog;
use App\Models\Subscription;
use App\Models\SubscriptionEvent;
use App\Models\Tenant;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * RF-SA-58: Tarea diaria de cobranza automática.
 * Vence trials, marca past_due, suspende tras la gracia.
 */
class ProcessBillingCommand extends Command
{
    protected $signature   = 'saas:billing:process';
    protected $description = 'Procesa vencimientos de trial, past_due y suspensiones automáticas';

    public function handle(): int
    {
        $this->info('[' . now()->toDateTimeString() . '] Iniciando proceso de cobranza...');

        DB::transaction(function () {
            $this->expireTrials();
            $this->markPastDue();
            $this->suspendAfterGrace();
        });

        $this->info('✅ Proceso de cobranza completado.');
        return self::SUCCESS;
    }

    /** Vencer trials: estado trial y trial_ends_at <= hoy */
    private function expireTrials(): void
    {
        $tenants = Tenant::where('status', 'trial')
            ->where('trial_ends_at', '<=', now())
            ->get();

        foreach ($tenants as $tenant) {
            $this->line("  → Trial vencido: {$tenant->name} ({$tenant->subdomain})");
            $tenant->transitionTo('past_due', 'Trial vencido automáticamente');

            // Registrar evento en suscripción si existe
            $sub = $tenant->subscriptions()->latest()->first();
            $sub?->logEvent('trial_expired', ['tenant_id' => $tenant->id]);

            AuditLog::create([
                'tenant_id' => $tenant->id,
                'action'    => 'trial_expired',
                'model'     => 'Tenant',
                'model_id'  => $tenant->id,
                'old_values'=> ['status' => 'trial'],
                'new_values'=> ['status' => 'past_due'],
            ]);
        }

        $this->info("  Trials vencidos: {$tenants->count()}");
    }

    /** Marcar past_due suscripciones cuyo período terminó */
    private function markPastDue(): void
    {
        $subs = Subscription::with('tenant')
            ->where('status', 'active')
            ->where('current_period_end', '<=', now())
            ->get();

        foreach ($subs as $sub) {
            $this->line("  → Past_due: {$sub->tenant->name}");
            $sub->update(['status' => 'past_due']);
            $sub->logEvent('past_due', ['period_end' => $sub->current_period_end]);
            $sub->tenant->transitionTo('past_due', 'Suscripción vencida');
        }

        $this->info("  Suscripciones past_due: {$subs->count()}");
    }

    /** Suspender tenants que superaron el período de gracia */
    private function suspendAfterGrace(): void
    {
        $defaultGrace = (int) \App\Models\PlatformSetting::get('grace_days', 5);

        $tenants = Tenant::where('status', 'past_due')
            ->get()
            ->filter(function (Tenant $tenant) use ($defaultGrace) {
                $graceDays = $tenant->grace_days ?? $defaultGrace;
                // Buscar la fecha en que pasó a past_due
                $pastDueSince = $tenant->statusHistory()
                    ->where('to_status', 'past_due')
                    ->latest('created_at')
                    ->value('created_at');

                if (!$pastDueSince) return false;
                return Carbon::parse($pastDueSince)->addDays($graceDays)->isPast();
            });

        foreach ($tenants as $tenant) {
            $this->line("  → Suspendiendo: {$tenant->name}");
            $tenant->transitionTo('suspended', 'Período de gracia agotado');

            // Marcar dominios como suspendidos (RF-SA-43)
            $tenant->domains()->where('status', 'active')->update(['status' => 'suspended']);

            $sub = $tenant->subscriptions()->latest()->first();
            $sub?->update(['status' => 'suspended']);
            $sub?->logEvent('suspended', ['reason' => 'grace_period_exceeded']);
        }

        $this->info("  Tenants suspendidos: {$tenants->count()}");
    }
}
