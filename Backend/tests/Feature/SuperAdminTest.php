<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Plan;
use App\Models\SaasPayment;
use App\Models\Subscription;
use App\Models\Tenant;
use App\Models\TenantDomain;
use App\Models\TenantModule;
use App\Models\User;
use App\Services\TotpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class SuperAdminTest extends TestCase
{
    use RefreshDatabase;

    private User $superAdmin;
    private Plan $plan;

    protected function setUp(): void
    {
        parent::setUp();

        Role::firstOrCreate(['name' => 'super-admin', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'tenant-admin', 'guard_name' => 'web']);

        $this->plan = Plan::create([
            'name'          => 'Pro',
            'slug'          => 'pro',
            'price_monthly' => 99,
            'price_yearly'  => 990,
            'features'      => ['clients', 'pets', 'sales'],
            'is_active'     => true,
        ]);

        $this->superAdmin = User::create([
            'name'        => 'Super Admin',
            'email'       => 'super@vetsaas.com',
            'password'    => Hash::make('Secret123!'),
            'system_role' => 'super_admin',
            'is_active'   => true,
        ]);
        $this->superAdmin->assignRole('super-admin');
    }

    public function test_tenant_user_cannot_access_admin_routes(): void
    {
        $tenant = Tenant::create([
            'uuid'      => Str::uuid(),
            'name'      => 'Vet Uno',
            'email'     => 'uno@vet.com',
            'slug'      => 'vet-uno',
            'subdomain' => 'vet-uno',
            'status'    => 'active',
        ]);

        $user = User::create([
            'name'        => 'Admin Vet',
            'email'       => 'admin@vetuno.com',
            'password'    => Hash::make('Secret123!'),
            'tenant_id'   => $tenant->id,
            'system_role' => 'tenant_user',
            'is_active'   => true,
        ]);

        $this->actingAs($user)
            ->getJson('/api/admin/dashboard')
            ->assertStatus(403);

        $this->actingAs($this->superAdmin)
            ->getJson('/api/admin/dashboard')
            ->assertStatus(200)
            ->assertJsonStructure(['total_tenants', 'mrr', 'arr', 'alerts']);
    }

    public function test_create_tenant_and_toggle_domain(): void
    {
        $res = $this->actingAs($this->superAdmin)
            ->postJson('/api/admin/tenants', [
                'name'           => 'Clínica San Roque',
                'email'          => 'contacto@sanroque.com',
                'slug'           => 'san-roque',
                'subdomain'      => 'san-roque',
                'plan_id'        => $this->plan->id,
                'admin_name'     => 'Dr. Roque',
                'admin_email'    => 'roque@sanroque.com',
                'admin_password' => 'Password123!',
            ]);

        $res->assertStatus(201);
        $tenantId = $res->json('tenant.id');

        $domain = TenantDomain::where('tenant_id', $tenantId)->first();
        $this->assertNotNull($domain);
        $this->assertEquals('san-roque.vetsaas.com', $domain->host);

        // Deshabilitar URL con motivo obligatorio
        $this->actingAs($this->superAdmin)
            ->patchJson("/api/admin/domains/{$domain->id}/toggle", [
                'enabled' => false,
                'reason'  => 'Mantenimiento programado',
            ])
            ->assertStatus(200)
            ->assertJsonFragment(['status' => 'disabled', 'disabled_reason' => 'Mantenimiento programado']);
    }

    public function test_disabled_module_returns_403_module_disabled(): void
    {
        $tenant = Tenant::create([
            'uuid'      => Str::uuid(),
            'name'      => 'Vet Mod',
            'email'     => 'mod@vet.com',
            'slug'      => 'vet-mod',
            'subdomain' => 'vet-mod',
            'status'    => 'active',
        ]);

        $user = User::create([
            'name'        => 'Vet User',
            'email'       => 'user@vetmod.com',
            'password'    => Hash::make('Secret123!'),
            'tenant_id'   => $tenant->id,
            'system_role' => 'tenant_user',
            'is_active'   => true,
        ]);

        // Sin módulo sales activo -> 403 MODULE_DISABLED
        $this->actingAs($user)
            ->getJson('/api/v1/sales')
            ->assertStatus(403)
            ->assertJsonFragment(['code' => 'MODULE_DISABLED', 'module' => 'sales']);

        // Activar módulo sales -> 200
        TenantModule::create(['tenant_id' => $tenant->id, 'module' => 'sales', 'is_active' => true, 'source' => 'plan']);

        $this->actingAs($user)
            ->getJson('/api/v1/sales')
            ->assertStatus(200);
    }

    public function test_billing_scheduler_and_payment_approval_reactivation(): void
    {
        $tenant = Tenant::create([
            'uuid'          => Str::uuid(),
            'name'          => 'Vet Mora',
            'email'         => 'mora@vet.com',
            'slug'          => 'vet-mora',
            'subdomain'     => 'vet-mora',
            'status'        => 'trial',
            'trial_ends_at' => now()->subDay(),
            'grace_days'    => 0,
        ]);

        TenantDomain::create([
            'tenant_id' => $tenant->id,
            'host'      => 'vet-mora.vetsaas.com',
            'type'      => 'subdomain',
            'status'    => 'active',
        ]);

        $sub = Subscription::create([
            'tenant_id'            => $tenant->id,
            'plan_id'              => $this->plan->id,
            'billing_cycle'        => 'monthly',
            'amount'               => 99,
            'status'               => 'trialing',
            'current_period_start' => now()->subMonth(),
            'current_period_end'   => now()->subDay(),
        ]);

        // 1. Ejecutar scheduler: vence trial -> past_due y como grace_days=0 lo suspende
        $this->artisan('saas:billing:process')->assertExitCode(0);
        $this->assertEquals('past_due', $tenant->fresh()->status);

        // Segunda corrida con grace_days=0 suspende
        $this->artisan('saas:billing:process')->assertExitCode(0);
        $this->assertEquals('suspended', $tenant->fresh()->status);

        // 2. Registrar y aprobar pago -> reactiva tenant y genera factura
        $payment = SaasPayment::create([
            'tenant_id'       => $tenant->id,
            'subscription_id' => $sub->id,
            'amount'          => 99,
            'currency'        => 'BOB',
            'method'          => 'qr',
            'status'          => 'pending',
        ]);

        $this->actingAs($this->superAdmin)
            ->postJson("/api/admin/payments/{$payment->id}/approve")
            ->assertStatus(200);

        $this->assertEquals('active', $tenant->fresh()->status);
        $this->assertEquals('active', $tenant->domains()->first()->status);
        $this->assertDatabaseHas('saas_invoices', ['tenant_id' => $tenant->id, 'saas_payment_id' => $payment->id]);
    }

    public function test_totp_2fa_and_audit_masking(): void
    {
        $totp = new TotpService();
        $secret = $totp->generateSecret();
        $code = $totp->getCode($secret);

        $this->assertTrue($totp->verifyCode($secret, $code));
        $this->assertFalse($totp->verifyCode($secret, '000000'));

        $masked = AuditLog::maskSensitive([
            'name'              => 'Test',
            'password'          => 'secret123',
            'two_factor_secret' => 'ABCDEF',
            'pin'               => '1234',
        ]);

        $this->assertEquals('Test', $masked['name']);
        $this->assertEquals('***', $masked['password']);
        $this->assertEquals('***', $masked['two_factor_secret']);
        $this->assertEquals('***', $masked['pin']);
    }
}
