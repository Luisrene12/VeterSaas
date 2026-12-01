<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ImpersonationSession;
use App\Models\Module;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\Tenant;
use App\Models\TenantModule;
use App\Models\TenantNote;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class TenantController extends Controller
{
    /* ─── Listado ─────────────────────────────────────── */
    public function index(Request $request): JsonResponse
    {
        $query = Tenant::with(['plan'])->withCount(['users', 'branches']);

        if ($search = $request->get('search')) {
            $query->where(fn($q) => $q
                ->where('name',      'like', "%{$search}%")
                ->orWhere('email',   'like', "%{$search}%")
                ->orWhere('subdomain','like',"%{$search}%")
            );
        }
        if ($status = $request->get('status')) $query->where('status', $status);
        if ($planId = $request->get('plan_id')) $query->where('plan_id', $planId);

        return response()->json($query->orderByDesc('created_at')->paginate(20));
    }

    /* ─── Dashboard global ────────────────────────────── */
    public function dashboard(Request $request): JsonResponse
    {
        $activeSubs = Subscription::with('plan')
            ->where('status', 'active')
            ->get();

        $mrr = $activeSubs->sum(fn($s) => $s->monthlyAmount());

        // Distribución por plan (para Donut + Ranking)
        $plans = Plan::withCount(['tenants' => fn($q) => $q->whereIn('status', ['active', 'trial', 'past_due'])])
            ->orderBy('sort_order')
            ->get();

        $totalPlanTenants = max(1, $plans->sum('tenants_count'));
        $planDistribution = $plans->map(function ($plan) use ($totalPlanTenants, $activeSubs) {
            $planMrr = $activeSubs->where('plan_id', $plan->id)->sum(fn($s) => $s->monthlyAmount());
            return [
                'id'         => $plan->id,
                'name'       => $plan->name,
                'color'      => $plan->color ?: '#2563eb',
                'count'      => $plan->tenants_count,
                'mrr'        => round($planMrr, 2),
                'percentage' => round(($plan->tenants_count / $totalPlanTenants) * 100, 1),
            ];
        })->values();

        // Serie de ingresos (últimos 7 días o 6 meses según ?range=day|week|month)
        $range = $request->get('range', 'month');
        $revenueSeries = [];
        if ($range === 'month') {
            for ($i = 5; $i >= 0; $i--) {
                $dt = now()->subMonths($i);
                $paid = (float) \App\Models\SaasPayment::where('status', 'approved')
                    ->whereYear('created_at', $dt->year)
                    ->whereMonth('created_at', $dt->month)
                    ->sum('amount');
                $qrPaid = (float) \App\Models\SaasPayment::where('status', 'approved')
                    ->where('method', 'qr')
                    ->whereYear('created_at', $dt->year)
                    ->whereMonth('created_at', $dt->month)
                    ->sum('amount');
                $revenueSeries[] = [
                    'label' => $dt->translatedFormat('M Y'),
                    'total' => round($paid > 0 ? $paid : ($i === 0 ? $mrr : 0), 2),
                    'qr'    => round($qrPaid, 2),
                ];
            }
        } else {
            $days = $range === 'day' ? 7 : 14;
            for ($i = $days - 1; $i >= 0; $i--) {
                $dt = now()->subDays($i);
                $paid = (float) \App\Models\SaasPayment::where('status', 'approved')
                    ->whereDate('created_at', $dt->toDateString())
                    ->sum('amount');
                $qrPaid = (float) \App\Models\SaasPayment::where('status', 'approved')
                    ->where('method', 'qr')
                    ->whereDate('created_at', $dt->toDateString())
                    ->sum('amount');
                $revenueSeries[] = [
                    'label' => $dt->format('d/m'),
                    'total' => round($paid, 2),
                    'qr'    => round($qrPaid, 2),
                ];
            }
        }

        return response()->json([
            'total_tenants'     => Tenant::count(),
            'active_tenants'    => Tenant::where('status', 'active')->count(),
            'trial_tenants'     => Tenant::where('status', 'trial')->count(),
            'past_due_tenants'  => Tenant::where('status', 'past_due')->count(),
            'suspended'         => Tenant::where('status', 'suspended')->count(),
            'cancelled'         => Tenant::where('status', 'cancelled')->count(),
            'total_users'       => User::whereNotNull('tenant_id')->count(),
            'mrr'               => round($mrr, 2),
            'arr'               => round($mrr * 12, 2),
            'plan_distribution' => $planDistribution,
            'revenue_series'    => $revenueSeries,
            'recent_tenants'    => Tenant::with('plan')->withCount('users')->orderByDesc('created_at')->take(5)->get(),
            'recent_payments'   => \App\Models\SaasPayment::with('tenant:id,name,subdomain')
                ->orderByDesc('created_at')->take(5)->get(),
            'alerts' => [
                'trials_expiring_7d' => Tenant::where('status', 'trial')
                    ->whereBetween('trial_ends_at', [now(), now()->addDays(7)])->count(),
                'payments_pending'   => \App\Models\SaasPayment::where('status', 'pending')->count(),
                'past_due_grace'     => Tenant::where('status', 'past_due')->count(),
            ],
        ]);
    }

    /* ─── Crear tenant ────────────────────────────────── */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'           => 'required|string|max:150',
            'business_name'  => 'nullable|string|max:200',
            'email'          => 'required|email|unique:tenants,email',
            'slug'           => 'required|string|unique:tenants,slug|alpha_dash|min:3|max:40',
            'subdomain'      => 'required|string|unique:tenants,subdomain|alpha_dash',
            'plan_id'        => 'nullable|exists:plans,id',
            'country'        => 'nullable|string|max:2',
            'currency'       => 'nullable|string|max:3',
            'timezone'       => 'nullable|string',
            'trial_days'     => 'nullable|integer|min:1|max:365',
            'admin_name'     => 'required|string',
            'admin_email'    => 'required|email|unique:users,email',
            'admin_password' => 'required|min:8',
        ]);

        $trialDays = $data['trial_days'] ?? 30;

        return DB::transaction(function () use ($data, $trialDays, $request) {
            $tenant = Tenant::create([
                'uuid'          => Str::uuid(),
                'name'          => $data['name'],
                'business_name' => $data['business_name'] ?? null,
                'email'         => $data['email'],
                'slug'          => strtolower($data['slug']),
                'subdomain'     => strtolower($data['subdomain']),
                'plan_id'       => $data['plan_id'] ?? null,
                'country'       => $data['country'] ?? 'BO',
                'currency'      => $data['currency'] ?? 'BOB',
                'timezone'      => $data['timezone'] ?? 'America/La_Paz',
                'status'        => 'trial',
                'trial_ends_at' => now()->addDays($trialDays),
            ]);

            // Registrar historial de estado
            $tenant->statusHistory()->create([
                'from_status' => null,
                'to_status'   => 'trial',
                'reason'      => 'Tenant creado',
                'user_id'     => $request->user()->id,
                'created_at'  => now(),
            ]);

            // Crear dominio principal
            $tenant->domains()->create([
                'host'       => $tenant->subdomain . '.vetsaas.com',
                'type'       => 'subdomain',
                'is_primary' => true,
                'status'     => 'active',
                'ssl_status' => 'active',
            ]);

            // Sucursal principal
            $branch = $tenant->branches()->create([
                'name'      => $tenant->name,
                'is_main'   => true,
                'is_active' => true,
            ]);

            // Usuario admin inicial (RF-SA-19: nunca enviar contraseña en texto)
            $admin = User::create([
                'name'        => $data['admin_name'],
                'email'       => $data['admin_email'],
                'password'    => Hash::make($data['admin_password']),
                'tenant_id'   => $tenant->id,
                'system_role' => 'tenant_user',
                'is_active'   => true,
            ]);
            $admin->branches()->attach($branch->id);
            $admin->assignRole('tenant-admin');

            // Sincronizar módulos del plan si existe
            if ($tenant->plan_id) {
                $this->syncPlanModules($tenant);
            }

            AuditLog::create([
                'user_id'    => $request->user()->id,
                'action'     => 'tenant_created',
                'model'      => 'Tenant',
                'model_id'   => $tenant->id,
                'ip_address' => $request->ip(),
                'new_values' => ['name' => $tenant->name, 'subdomain' => $tenant->subdomain],
            ]);

            return response()->json(['tenant' => $tenant->load('plan'), 'admin' => $admin], 201);
        });
    }

    /* ─── Ver detalle tenant (ficha 360°) ────────────── */
    public function show(int $id): JsonResponse
    {
        $tenant = Tenant::with([
            'plan', 'branches', 'users.roles',
            'subscriptions.plan', 'subscriptions.events',
            'modules', 'domains', 'statusHistory.user',
            'notes.user', 'overrides', 'saasPayments',
        ])->withCount(['users', 'branches'])->findOrFail($id);

        return response()->json($tenant);
    }

    /* ─── Editar tenant ───────────────────────────────── */
    public function update(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $old    = $tenant->only(['name', 'email', 'subdomain', 'custom_domain', 'plan_id', 'status', 'primary_color']);

        $data = $request->validate([
            'name'            => 'sometimes|string|max:150',
            'business_name'   => 'nullable|string|max:200',
            'trade_name'      => 'nullable|string|max:200',
            'email'           => 'sometimes|email',
            'subdomain'       => 'sometimes|string|alpha_dash|unique:tenants,subdomain,' . $tenant->id,
            'custom_domain'   => 'nullable|string|max:150|unique:tenants,custom_domain,' . $tenant->id,
            'plan_id'         => 'nullable|exists:plans,id',
            'status'          => 'sometimes|in:trial,active,past_due,suspended,inactive,cancelled',
            'primary_color'   => 'nullable|string|max:20',
            'maintenance_mode'=> 'boolean',
            'maintenance_message' => 'nullable|string|max:500',
            'read_only_mode'  => 'boolean',
            'tags'            => 'nullable|array',
        ]);

        $tenant->update($data);

        AuditLog::create([
            'user_id'    => $request->user()->id,
            'tenant_id'  => $tenant->id,
            'action'     => 'tenant_updated',
            'model'      => 'Tenant',
            'model_id'   => $tenant->id,
            'ip_address' => $request->ip(),
            'old_values' => $old,
            'new_values' => $data,
        ]);

        return response()->json($tenant->fresh(['plan', 'modules', 'subscriptions.plan']));
    }

    /* ─── Cambio de estado con motivo ────────────────── */
    public function changeStatus(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $data   = $request->validate([
            'status' => 'required|in:trial,active,past_due,suspended,inactive,cancelled',
            'reason' => 'required|string|max:500',
        ]);

        $tenant->transitionTo($data['status'], $data['reason'], $request->user()->id);

        AuditLog::create([
            'user_id'    => $request->user()->id,
            'tenant_id'  => $tenant->id,
            'action'     => 'status_changed',
            'model'      => 'Tenant',
            'model_id'   => $tenant->id,
            'ip_address' => $request->ip(),
            'old_values' => ['status' => $tenant->getOriginal('status')],
            'new_values' => ['status' => $data['status'], 'reason' => $data['reason']],
        ]);

        return response()->json(['message' => "Estado cambiado a {$data['status']}", 'tenant' => $tenant->fresh()]);
    }

    /* ─── Suspender ───────────────────────────────────── */
    public function suspend(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $data   = $request->validate(['reason' => 'nullable|string|max:500']);

        $tenant->transitionTo('suspended', $data['reason'] ?? 'Suspensión manual', $request->user()->id);
        // Marcar dominios como suspendidos (RF-SA-43)
        $tenant->domains()->where('status', 'active')->update(['status' => 'suspended']);

        return response()->json(['message' => "Veterinaria {$tenant->name} suspendida."]);
    }

    /* ─── Reactivar ───────────────────────────────────── */
    public function reactivate(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $tenant->transitionTo('active', 'Reactivación manual', $request->user()->id);
        // Restaurar dominios suspendidos (RF-SA-43)
        $tenant->domains()->where('status', 'suspended')->update(['status' => 'active']);

        return response()->json(['message' => "Veterinaria {$tenant->name} reactivada."]);
    }

    /* ─── Notas internas ──────────────────────────────── */
    public function storeNote(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $data   = $request->validate(['note' => 'required|string|max:2000']);

        $note = TenantNote::create([
            'tenant_id' => $tenant->id,
            'user_id'   => $request->user()->id,
            'note'      => $data['note'],
        ]);

        return response()->json($note->load('user'), 201);
    }

    /* ─── Crear admin adicional ───────────────────────── */
    public function storeAdmin(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $data   = $request->validate([
            'name'     => 'required|string',
            'email'    => 'required|email|unique:users,email',
            'password' => 'required|min:8',
        ]);

        $admin = User::create([
            'name'        => $data['name'],
            'email'       => $data['email'],
            'password'    => Hash::make($data['password']),
            'tenant_id'   => $tenant->id,
            'system_role' => 'tenant_user',
            'is_active'   => true,
        ]);
        $admin->assignRole('tenant-admin');

        return response()->json($admin, 201);
    }

    /* ─── Módulos ─────────────────────────────────────── */
    public function updateModules(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $data   = $request->validate([
            'modules'             => 'required|array',
            'modules.*.module'    => 'required|string|max:50',
            'modules.*.is_active' => 'required|boolean',
        ]);

        foreach ($data['modules'] as $m) {
            TenantModule::updateOrCreate(
                ['tenant_id' => $tenant->id, 'module' => $m['module']],
                ['is_active' => $m['is_active'], 'source' => 'override']
            );
        }

        return response()->json($tenant->modules()->get());
    }

    public function resetModules(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $tenant->modules()->delete();
        $this->syncPlanModules($tenant);
        return response()->json(['message' => 'Módulos restaurados al plan.', 'modules' => $tenant->modules()->get()]);
    }

    /* ─── Suscripción ─────────────────────────────────── */
    public function subscription(int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $sub    = $tenant->subscriptions()->with(['plan', 'events', 'payments'])->latest()->first();
        return response()->json($sub);
    }

    public function upsertSubscription(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $data   = $request->validate([
            'plan_id'       => 'required|exists:plans,id',
            'billing_cycle' => 'required|in:monthly,quarterly,semiannual,yearly',
            'status'        => 'required|in:active,past_due,cancelled,trialing,paused',
            'amount'        => 'nullable|numeric|min:0',
            'grace_days'    => 'nullable|integer|min:0',
        ]);

        $plan      = Plan::findOrFail($data['plan_id']);
        $oldPlanId = $tenant->plan_id;
        $defaultAmount = match ($data['billing_cycle']) {
            'yearly'     => $plan->price_yearly ?? ($plan->price_monthly * 12),
            'quarterly'  => $plan->price_monthly * 3,
            'semiannual' => $plan->price_monthly * 6,
            default      => $plan->price_monthly,
        };
        $amount    = (isset($data['amount']) && $data['amount'] !== null && $data['amount'] !== '')
            ? $data['amount']
            : $defaultAmount;
        $periodEnd = match ($data['billing_cycle']) {
            'yearly'     => now()->addYear(),
            'quarterly'  => now()->addMonths(3),
            'semiannual' => now()->addMonths(6),
            default      => now()->addMonth(),
        };

        $sub = Subscription::updateOrCreate(
            ['tenant_id' => $tenant->id],
            [
                'plan_id'              => $plan->id,
                'billing_cycle'        => $data['billing_cycle'],
                'amount'               => $amount,
                'currency'             => 'BOB',
                'status'               => $data['status'],
                'current_period_start' => now(),
                'current_period_end'   => $periodEnd,
                'renews_at'            => $periodEnd,
                'grace_days'           => $data['grace_days'] ?? 5,
            ]
        );

        // Sincronizar estado del tenant con suscripción
        $tenantStatus = match ($data['status']) {
            'past_due'  => 'past_due',
            'cancelled' => 'cancelled',
            'trialing'  => 'trial',
            'paused'    => 'inactive',
            default     => 'active',
        };
        $tenant->transitionTo($tenantStatus, 'Suscripción actualizada manualmente', $request->user()->id);
        $tenant->update(['plan_id' => $plan->id]);

        // Sincronizar módulos del plan si cambió el plan o no tiene módulos
        if ($oldPlanId !== $plan->id || $tenant->modules()->count() === 0) {
            $tenant->modules()->where('source', 'plan')->delete();
            $this->syncPlanModules($tenant->fresh('plan'));
        }

        $sub->logEvent('updated', ['by' => $request->user()->id], $request->user()->id);

        return response()->json(['subscription' => $sub->load('plan'), 'tenant' => $tenant->fresh(['plan', 'modules'])]);
    }

    public function markPastDue(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $tenant->transitionTo('past_due', 'Marcado como moroso manualmente', $request->user()->id);
        $sub = $tenant->subscriptions()->latest()->first();
        $sub?->update(['status' => 'past_due']);
        $sub?->logEvent('past_due', ['manual' => true], $request->user()->id);
        return response()->json(['message' => "Tenant {$tenant->subdomain} marcado como moroso."]);
    }

    public function markPaid(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $tenant->transitionTo('active', 'Pago registrado manualmente', $request->user()->id);
        $tenant->domains()->where('status', 'suspended')->update(['status' => 'active']);

        $sub = $tenant->subscriptions()->latest()->first();
        if ($sub) {
            $end = match ($sub->billing_cycle) {
                'yearly' => now()->addYear(), default => now()->addMonth(),
            };
            $sub->update(['status' => 'active', 'current_period_start' => now(), 'current_period_end' => $end]);
            $sub->logEvent('reactivated', ['manual' => true], $request->user()->id);
        }

        return response()->json(['message' => "Pago registrado. Tenant {$tenant->subdomain} reactivado."]);
    }

    public function cancelSubscription(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $data   = $request->validate([
            'reason'            => 'required|string|max:500',
            'cancel_immediately'=> 'boolean',
        ]);

        $sub = $tenant->subscriptions()->latest()->first();
        if ($sub) {
            if ($data['cancel_immediately'] ?? false) {
                $sub->update(['status' => 'cancelled', 'cancel_reason' => $data['reason']]);
                $tenant->transitionTo('cancelled', $data['reason'], $request->user()->id);
            } else {
                $sub->update(['cancel_at_period_end' => true, 'cancel_reason' => $data['reason']]);
            }
            $sub->logEvent('cancelled', $data, $request->user()->id);
        }

        return response()->json(['message' => 'Suscripción cancelada.']);
    }

    public function pauseSubscription(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $sub    = $tenant->subscriptions()->latest()->first();
        $sub?->update(['status' => 'paused', 'paused_at' => now()]);
        $sub?->logEvent('paused', [], $request->user()->id);
        $tenant->transitionTo('inactive', 'Suscripción pausada', $request->user()->id);
        return response()->json(['message' => 'Suscripción pausada.']);
    }

    public function resumeSubscription(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $sub    = $tenant->subscriptions()->latest()->first();
        $sub?->update(['status' => 'active', 'paused_at' => null]);
        $sub?->logEvent('resumed', [], $request->user()->id);
        $tenant->transitionTo('active', 'Suscripción reanudada', $request->user()->id);
        return response()->json(['message' => 'Suscripción reanudada.']);
    }

    /* ─── Impersonación ───────────────────────────────── */
    public function impersonate(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);
        $data   = $request->validate([
            'reason'    => 'required|string|max:500',
            'read_only' => 'boolean',
        ]);

        $admin = User::where('tenant_id', $tenant->id)->first();

        if (!$admin) {
            return response()->json(['message' => 'No hay ningún administrador activo para este tenant.'], 404);
        }

        // RF-SA-06: token de impersonación de 2 horas
        $token  = $admin->createToken('impersonate', ['*'], now()->addHours(2))->plainTextToken;
        $tokenId= $admin->tokens()->latest()->first()?->id;

        // Registrar sesión de impersonación (RF-SA-89)
        $session = ImpersonationSession::create([
            'admin_id'       => $request->user()->id,
            'tenant_id'      => $tenant->id,
            'target_user_id' => $admin->id,
            'token_id'       => $tokenId,
            'reason'         => $data['reason'],
            'read_only'      => $data['read_only'] ?? false,
            'ip_address'     => $request->ip(),
            'started_at'     => now(),
        ]);

        AuditLog::create([
            'user_id'    => $request->user()->id,
            'action'     => 'impersonated',
            'model'      => 'Tenant',
            'model_id'   => $tenant->id,
            'ip_address' => $request->ip(),
            'new_values' => ['reason' => $data['reason'], 'session_id' => $session->id],
        ]);

        return response()->json([
            'token'      => $token,
            'user'       => $admin,
            'session_id' => $session->id,
            'expires_at' => now()->addHours(2)->toISOString(),
            'read_only'  => $data['read_only'] ?? false,
        ]);
    }

    /* ─── Auditoría global ────────────────────────────── */
    public function auditLogs(Request $request): JsonResponse
    {
        $logs = AuditLog::with(['user:id,name,email', 'tenant:id,name'])
            ->when($request->tenant_id, fn($q, $v) => $q->where('tenant_id', $v))
            ->when($request->user_id,   fn($q, $v) => $q->where('user_id', $v))
            ->when($request->action,    fn($q, $v) => $q->where('action', $v))
            ->when($request->security,  fn($q)     => $q->where('is_security_event', true))
            ->orderByDesc('created_at')
            ->paginate(30);

        return response()->json($logs);
    }

    /* ─── Planes disponibles ──────────────────────────── */
    public function plans(): JsonResponse
    {
        return response()->json(Plan::where('is_active', true)->orderBy('sort_order')->get());
    }

    /* ─── Helper: sync módulos desde plan ─────────────── */
    private function syncPlanModules(Tenant $tenant): void
    {
        $plan = $tenant->plan;
        if (!$plan) return;

        $features = $plan->features ?? [];
        foreach ($features as $feature) {
            TenantModule::updateOrCreate(
                ['tenant_id' => $tenant->id, 'module' => $feature],
                ['is_active' => true, 'source' => 'plan']
            );
        }
    }
}
