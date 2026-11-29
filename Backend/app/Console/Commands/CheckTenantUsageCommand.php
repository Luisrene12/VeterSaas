<?php

namespace App\Console\Commands;

use App\Models\Tenant;
use Illuminate\Console\Command;

/**
 * RF-SA-115: Calcula el uso por tenant y alerta al 80 % y 100 %.
 */
class CheckTenantUsageCommand extends Command
{
    protected $signature   = 'saas:usage:check';
    protected $description = 'Calcula uso de cada tenant y envía alertas de límite';

    public function handle(): int
    {
        $this->info('[' . now()->toDateTimeString() . '] Verificando uso de tenants...');

        $tenants = Tenant::whereIn('status', ['active', 'trial', 'past_due'])
            ->with(['plan.limits', 'users', 'branches'])
            ->get();

        foreach ($tenants as $tenant) {
            $this->checkUsage($tenant);
        }

        $this->info('✅ Verificación de uso completada.');
        return self::SUCCESS;
    }

    private function checkUsage(Tenant $tenant): void
    {
        $plan = $tenant->plan;
        if (!$plan) return;

        $usages = [
            'users'    => $tenant->users()->count(),
            'branches' => $tenant->branches()->count(),
            'pets'     => \App\Models\Pet::where('tenant_id', $tenant->id)->count(),
            'clients'  => \App\Models\Client::where('tenant_id', $tenant->id)->count(),
        ];

        foreach ($usages as $key => $usage) {
            $limit = $plan->getLimit($key);
            if (!$limit || $limit < 0) continue; // ilimitado

            $pct = ($usage / $limit) * 100;

            if ($pct >= 100) {
                $this->warn("  ⚠ LÍMITE: {$tenant->name} → {$key}: {$usage}/{$limit} (100%)");
                // TODO: disparar notificación al admin del tenant
            } elseif ($pct >= 80) {
                $this->line("  → Alerta 80%: {$tenant->name} → {$key}: {$usage}/{$limit}");
                // TODO: notificación preventiva
            }
        }
    }
}
