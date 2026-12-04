<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Controllers – Auth
use App\Http\Controllers\Api\AuthController;

// Controllers – V1 (tenants)
use App\Http\Controllers\Api\V1\ClientController;
use App\Http\Controllers\Api\V1\PetController;
use App\Http\Controllers\Api\V1\ConsultationController;
use App\Http\Controllers\Api\V1\AppointmentController;
use App\Http\Controllers\Api\V1\SaleController;
use App\Http\Controllers\Api\V1\ProductController;
use App\Http\Controllers\Api\V1\CashRegisterController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\SettingController;
use App\Http\Controllers\Api\V1\PdfController;
use App\Http\Controllers\Api\V1\SearchController;
use App\Http\Controllers\Api\V1\GroomingController;
use App\Http\Controllers\Api\V1\HotelController;
use App\Http\Controllers\Api\V1\HospitalizationController;
use App\Http\Controllers\Api\V1\WhatsappController;
use App\Http\Controllers\Api\V1\TelemedicineController;

// Controllers – Admin (Super Admin)
use App\Http\Controllers\Api\Admin\TenantController;
use App\Http\Controllers\Api\Admin\PlanController;
use App\Http\Controllers\Api\Admin\DomainController;
use App\Http\Controllers\Api\Admin\PaymentController;

/*
|--------------------------------------------------------------------------
| Rutas públicas
|--------------------------------------------------------------------------
*/
Route::prefix('auth')->group(function () {
    Route::post('login', [AuthController::class, 'login']);
});

/*
|--------------------------------------------------------------------------
| Rutas autenticadas
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {

    /* ── Auth ──────────────────────────────────────────── */
    Route::prefix('auth')->group(function () {
        Route::post('logout',          [AuthController::class, 'logout']);
        Route::get('me',               [AuthController::class, 'me']);
        Route::post('change-password', [AuthController::class, 'changePassword']);

        // 2FA (RF-SA-05)
        Route::post('2fa/verify',  [AuthController::class, 'verify2fa']);
        Route::post('2fa/setup',   [AuthController::class, 'setup2fa']);
        Route::post('2fa/confirm', [AuthController::class, 'confirm2fa']);
        Route::post('2fa/disable', [AuthController::class, 'disable2fa']);
    });

    /* ── Super Admin API (/api/admin/*) ─────────────────── */
    Route::prefix('admin')->middleware('super_admin')->group(function () {

        // Dashboard global (RF-SA-10..15)
        Route::get('dashboard', [TenantController::class, 'dashboard']);

        // Planes y límites (RF-SA-46..54)
        Route::get('modules',               [PlanController::class, 'modules']);
        Route::get('plans',                 [PlanController::class, 'index']);
        Route::post('plans',                [PlanController::class, 'store']);
        Route::get('plans/{id}',            [PlanController::class, 'show']);
        Route::put('plans/{id}',            [PlanController::class, 'update']);
        Route::put('plans/{id}/limits',     [PlanController::class, 'updateLimits']);
        Route::put('plans/{id}/modules',    [PlanController::class, 'updateModules']);
        Route::post('plans/{id}/duplicate', [PlanController::class, 'duplicate']);

        // Gestión de tenants (RF-SA-17..30)
        Route::get('tenants',                      [TenantController::class, 'index']);
        Route::post('tenants',                     [TenantController::class, 'store']);
        Route::get('tenants/{id}',                 [TenantController::class, 'show']);
        Route::put('tenants/{id}',                 [TenantController::class, 'update']);
        Route::post('tenants/{id}/suspend',        [TenantController::class, 'suspend']);
        Route::post('tenants/{id}/reactivate',     [TenantController::class, 'reactivate']);
        Route::post('tenants/{id}/status',         [TenantController::class, 'changeStatus']);
        Route::post('tenants/{id}/impersonate',    [TenantController::class, 'impersonate']);
        Route::post('tenants/{id}/admins',         [TenantController::class, 'storeAdmin']);
        Route::post('tenants/{id}/notes',          [TenantController::class, 'storeNote']);

        // Módulos por tenant (RF-SA-76..81)
        Route::put('tenants/{id}/modules',         [TenantController::class, 'updateModules']);
        Route::post('tenants/{id}/modules/reset',  [TenantController::class, 'resetModules']);

        // Suscripciones (RF-SA-56..67)
        Route::get('tenants/{id}/subscription',           [TenantController::class, 'subscription']);
        Route::put('tenants/{id}/subscription',           [TenantController::class, 'upsertSubscription']);
        Route::post('tenants/{id}/subscription/mark-past-due', [TenantController::class, 'markPastDue']);
        Route::post('tenants/{id}/subscription/mark-paid',     [TenantController::class, 'markPaid']);
        Route::post('tenants/{id}/subscription/cancel',        [TenantController::class, 'cancelSubscription']);
        Route::post('tenants/{id}/subscription/pause',         [TenantController::class, 'pauseSubscription']);
        Route::post('tenants/{id}/subscription/resume',        [TenantController::class, 'resumeSubscription']);

        // URLs y dominios (RF-SA-31..44)
        Route::get('tenants/{id}/domains',    [DomainController::class, 'index']);
        Route::post('tenants/{id}/domains',   [DomainController::class, 'store']);
        Route::put('tenants/{id}/slug',       [DomainController::class, 'changeSlug']);
        Route::patch('domains/{id}/toggle',   [DomainController::class, 'toggle']);
        Route::post('domains/{id}/verify',    [DomainController::class, 'verify']);
        Route::get('domains',                 [DomainController::class, 'globalList']);

        // Pagos y facturación (RF-SA-68..74)
        Route::get('payments',                   [PaymentController::class, 'index']);
        Route::post('payments',                  [PaymentController::class, 'store']);
        Route::post('payments/{id}/approve',     [PaymentController::class, 'approve']);
        Route::post('payments/{id}/reject',      [PaymentController::class, 'reject']);
        Route::get('invoices',                   [PaymentController::class, 'invoices']);
        Route::get('invoices/{id}/pdf',          [PaymentController::class, 'invoicePdf']);

        // Auditoría y sistema (RF-SA-107..117)
        Route::get('audit-logs', [TenantController::class, 'auditLogs']);
        Route::get('plans-list', [TenantController::class, 'plans']);
    });

    /* ── Tenant API (/api/v1/*) ─────────────────────────── */
    Route::middleware('tenant')->prefix('v1')->group(function () {

        // Búsqueda global
        Route::get('search', [SearchController::class, 'global']);

        // Clientes (RF-05/06) — módulo 'clients'
        Route::middleware('module:clients')->group(function () {
            Route::get('clients',                                 [ClientController::class, 'index'])->middleware('permission:clients.view|pets.view|appointments.view|consultations.view|sales.view|grooming.view|hotel.view|hospitalization.view|telemedicine.view|whatsapp.view');
            Route::get('clients/{client}',                        [ClientController::class, 'show'])->middleware('permission:clients.view');
            Route::post('clients',                                [ClientController::class, 'store'])->middleware('permission:clients.create');
            Route::put('clients/{client}',                        [ClientController::class, 'update'])->middleware('permission:clients.edit');
            Route::patch('clients/{client}',                      [ClientController::class, 'update'])->middleware('permission:clients.edit');
            Route::delete('clients/{client}',                     [ClientController::class, 'destroy'])->middleware('permission:clients.delete');
            Route::get('clients/{id}/pets',                       [ClientController::class, 'pets'])->middleware('permission:clients.view|pets.view');
            Route::post('clients/{id}/contacts',                  [ClientController::class, 'storeContact'])->middleware('permission:clients.edit');
            Route::delete('clients/{id}/contacts/{contactId}',    [ClientController::class, 'deleteContact'])->middleware('permission:clients.edit');
        });

        // Mascotas (RF-07..09) — módulo 'pets'
        Route::middleware('module:pets')->group(function () {
            Route::get('pets',                       [PetController::class, 'index'])->middleware('permission:pets.view|clients.view|appointments.view|consultations.view|grooming.view|hotel.view|hospitalization.view|telemedicine.view|whatsapp.view');
            Route::get('pets/{pet}',                 [PetController::class, 'show'])->middleware('permission:pets.view');
            Route::post('pets',                      [PetController::class, 'store'])->middleware('permission:pets.create');
            Route::put('pets/{pet}',                 [PetController::class, 'update'])->middleware('permission:pets.edit');
            Route::patch('pets/{pet}',               [PetController::class, 'update'])->middleware('permission:pets.edit');
            Route::delete('pets/{pet}',              [PetController::class, 'destroy'])->middleware('permission:pets.delete');
            Route::get('pets/{id}/medical-history',  [PetController::class, 'medicalHistory'])->middleware('permission:pets.view|consultations.view');
            Route::get('pets/{id}/weight-history',   [PetController::class, 'weightHistory'])->middleware('permission:pets.view|consultations.view');
            Route::get('pets/{id}/vaccinations',     [PetController::class, 'vaccinations'])->middleware('permission:pets.view|consultations.view');
            Route::post('pets/{id}/vaccinations',    [PetController::class, 'storeVaccination'])->middleware('permission:pets.edit|consultations.create');
        });

        // Consultas (RF-12) — no se eliminan — módulo 'consultations'
        Route::middleware('module:consultations')->group(function () {
            Route::get('consultations',                 [ConsultationController::class, 'index'])->middleware('permission:consultations.view');
            Route::get('consultations/{consultation}',  [ConsultationController::class, 'show'])->middleware('permission:consultations.view');
            Route::post('consultations',                [ConsultationController::class, 'store'])->middleware('permission:consultations.create');
            Route::put('consultations/{consultation}',  [ConsultationController::class, 'update'])->middleware('permission:consultations.edit');
            Route::patch('consultations/{consultation}',[ConsultationController::class, 'update'])->middleware('permission:consultations.edit');
        });

        // Citas (RF-10/11) — módulo 'appointments'
        Route::middleware('module:appointments')->group(function () {
            Route::get('appointments',               [AppointmentController::class, 'index'])->middleware('permission:appointments.view');
            Route::get('appointments/{appointment}', [AppointmentController::class, 'show'])->middleware('permission:appointments.view');
            Route::post('appointments',              [AppointmentController::class, 'store'])->middleware('permission:appointments.create');
            Route::put('appointments/{appointment}', [AppointmentController::class, 'update'])->middleware('permission:appointments.edit');
            Route::patch('appointments/{appointment}',[AppointmentController::class, 'update'])->middleware('permission:appointments.edit');
            Route::delete('appointments/{appointment}',[AppointmentController::class, 'destroy'])->middleware('permission:appointments.delete');
            Route::get('appointments/today/list',    [AppointmentController::class, 'today'])->middleware('permission:appointments.view');
        });

        // Ventas y POS (RF-13) — módulo 'sales'
        Route::middleware('module:sales')->group(function () {
            Route::get('sales',               [SaleController::class, 'index'])->middleware('permission:sales.view');
            Route::get('sales/{sale}',        [SaleController::class, 'show'])->middleware('permission:sales.view');
            Route::post('sales',              [SaleController::class, 'store'])->middleware('permission:sales.create');
            Route::put('sales/{sale}',        [SaleController::class, 'update'])->middleware('permission:sales.edit');
            Route::delete('sales/{sale}',     [SaleController::class, 'destroy'])->middleware('permission:sales.delete');
            Route::post('sales/{id}/payments',[SaleController::class, 'addPayment'])->middleware('permission:sales.edit|sales.create');
        });

        // Caja registradora (RF-14)
        Route::get('cash-registers/current',      [CashRegisterController::class, 'current'])->middleware('permission:sales.view');
        Route::get('cash-registers',              [CashRegisterController::class, 'index'])->middleware('permission:sales.view');
        Route::post('cash-registers/open',        [CashRegisterController::class, 'open'])->middleware('permission:sales.create');
        Route::post('cash-registers/{id}/close',  [CashRegisterController::class, 'close'])->middleware('permission:sales.create|sales.edit');

        // Inventario (RF-15/16) — módulo 'inventory'
        Route::middleware('module:inventory')->group(function () {
            Route::get('products/categories',      [ProductController::class, 'categories'])->middleware('permission:inventory.view|sales.view');
            Route::post('products/categories',     [ProductController::class, 'storeCategory'])->middleware('permission:inventory.create');
            Route::get('products/suppliers',       [ProductController::class, 'suppliers'])->middleware('permission:inventory.view');
            Route::post('products/suppliers',      [ProductController::class, 'storeSupplier'])->middleware('permission:inventory.create');
            Route::post('products/{id}/adjust-stock', [ProductController::class, 'adjustStock'])->middleware('permission:inventory.edit');
            Route::get('products',                 [ProductController::class, 'index'])->middleware('permission:inventory.view|sales.view|sales.create');
            Route::get('products/{product}',       [ProductController::class, 'show'])->middleware('permission:inventory.view|sales.view');
            Route::post('products',                [ProductController::class, 'store'])->middleware('permission:inventory.create');
            Route::put('products/{product}',       [ProductController::class, 'update'])->middleware('permission:inventory.edit');
            Route::patch('products/{product}',     [ProductController::class, 'update'])->middleware('permission:inventory.edit');
            Route::delete('products/{product}',    [ProductController::class, 'destroy'])->middleware('permission:inventory.delete');
        });

        // Reportes (RF-17) — módulo 'reports'
        Route::middleware('module:reports')->group(function () {
            Route::get('reports/summary', [ReportController::class, 'summary'])->middleware('permission:reports.view');
        });

        // Peluquería / Grooming — módulo 'grooming'
        Route::middleware('module:grooming')->group(function () {
            Route::get('grooming',             [GroomingController::class, 'index'])->middleware('permission:grooming.view');
            Route::get('grooming/{grooming}',  [GroomingController::class, 'show'])->middleware('permission:grooming.view');
            Route::post('grooming',            [GroomingController::class, 'store'])->middleware('permission:grooming.create');
            Route::put('grooming/{grooming}',  [GroomingController::class, 'update'])->middleware('permission:grooming.edit');
            Route::patch('grooming/{grooming}',[GroomingController::class, 'update'])->middleware('permission:grooming.edit');
            Route::delete('grooming/{grooming}',[GroomingController::class, 'destroy'])->middleware('permission:grooming.delete');
        });

        // Hotel / Guardería — módulo 'hotel'
        Route::middleware('module:hotel')->group(function () {
            Route::get('hotel',          [HotelController::class, 'index'])->middleware('permission:hotel.view');
            Route::get('hotel/{hotel}',  [HotelController::class, 'show'])->middleware('permission:hotel.view');
            Route::post('hotel',         [HotelController::class, 'store'])->middleware('permission:hotel.create');
            Route::put('hotel/{hotel}',  [HotelController::class, 'update'])->middleware('permission:hotel.edit');
            Route::patch('hotel/{hotel}',[HotelController::class, 'update'])->middleware('permission:hotel.edit');
            Route::delete('hotel/{hotel}',[HotelController::class, 'destroy'])->middleware('permission:hotel.delete');
        });

        // Hospitalización — módulo 'hospitalization'
        Route::middleware('module:hospitalization')->group(function () {
            Route::get('hospitalization',                    [HospitalizationController::class, 'index'])->middleware('permission:hospitalization.view');
            Route::get('hospitalization/{hospitalization}',  [HospitalizationController::class, 'show'])->middleware('permission:hospitalization.view');
            Route::post('hospitalization',                   [HospitalizationController::class, 'store'])->middleware('permission:hospitalization.create');
            Route::put('hospitalization/{hospitalization}',  [HospitalizationController::class, 'update'])->middleware('permission:hospitalization.edit');
            Route::patch('hospitalization/{hospitalization}',[HospitalizationController::class, 'update'])->middleware('permission:hospitalization.edit');
            Route::delete('hospitalization/{hospitalization}',[HospitalizationController::class, 'destroy'])->middleware('permission:hospitalization.delete');
        });

        // Recordatorios WhatsApp — módulo 'whatsapp'
        Route::middleware('module:whatsapp')->group(function () {
            Route::get('whatsapp/session',            [WhatsappController::class, 'sessionStatus'])->middleware('permission:whatsapp.view');
            Route::post('whatsapp/session/connect',   [WhatsappController::class, 'connectSession'])->middleware('permission:whatsapp.create');
            Route::post('whatsapp/session/disconnect',[WhatsappController::class, 'disconnectSession'])->middleware('permission:whatsapp.create');
            Route::get('whatsapp',            [WhatsappController::class, 'index'])->middleware('permission:whatsapp.view');
            Route::post('whatsapp',           [WhatsappController::class, 'store'])->middleware('permission:whatsapp.create');
            Route::post('whatsapp/{id}/send', [WhatsappController::class, 'send'])->middleware('permission:whatsapp.create');
            Route::delete('whatsapp/{id}',    [WhatsappController::class, 'destroy'])->middleware('permission:whatsapp.delete');
        });

        // Telemedicina — módulo 'telemedicina'
        Route::middleware('module:telemedicina')->group(function () {
            Route::get('telemedicine',               [TelemedicineController::class, 'index'])->middleware('permission:telemedicine.view');
            Route::get('telemedicine/{telemedicine}',[TelemedicineController::class, 'show'])->middleware('permission:telemedicine.view');
            Route::post('telemedicine',              [TelemedicineController::class, 'store'])->middleware('permission:telemedicine.create');
            Route::put('telemedicine/{telemedicine}',[TelemedicineController::class, 'update'])->middleware('permission:telemedicine.edit');
            Route::patch('telemedicine/{telemedicine}',[TelemedicineController::class, 'update'])->middleware('permission:telemedicine.edit');
            Route::delete('telemedicine/{telemedicine}',[TelemedicineController::class, 'destroy'])->middleware('permission:telemedicine.delete');
        });

        // PDF (RF-18)
        Route::get('pdf/consultations/{id}/prescription', [PdfController::class, 'prescription']);
        Route::get('pdf/pets/{id}/medical-history',       [PdfController::class, 'medicalHistory']);
        Route::get('pdf/sales/{id}/receipt',              [PdfController::class, 'receipt']);

        // Configuración (RF-19/20)
        Route::get('settings/clinic',              [SettingController::class, 'clinic'])->middleware('permission:settings.view');
        Route::put('settings/clinic',              [SettingController::class, 'updateClinic'])->middleware('permission:settings.edit');
        Route::get('settings/branches',            [SettingController::class, 'branches'])->middleware('permission:branches.view|users.view');
        Route::post('settings/branches',           [SettingController::class, 'storeBranch'])->middleware('permission:branches.create');
        Route::put('settings/branches/{id}',       [SettingController::class, 'updateBranch'])->middleware('permission:branches.edit');
        Route::get('settings/users',               [SettingController::class, 'users'])->middleware('permission:users.view');
        Route::get('settings/plan-info',           [SettingController::class, 'planInfo'])->middleware('permission:users.view|branches.view');
        Route::post('settings/users',              [SettingController::class, 'storeUser'])->middleware('permission:users.create');
        Route::put('settings/users/{id}',          [SettingController::class, 'updateUser'])->middleware('permission:users.edit');
        Route::get('settings/veterinarians',       [SettingController::class, 'veterinarians']);
        Route::get('settings/roles',               [SettingController::class, 'roles'])->middleware('permission:settings.view|users.view');
        Route::post('settings/roles',              [SettingController::class, 'storeRole'])->middleware('permission:settings.edit');
        Route::put('settings/roles/{id}',          [SettingController::class, 'updateRole'])->middleware('permission:settings.edit');
        Route::get('settings/appointment-types',   [SettingController::class, 'appointmentTypes']);
        Route::post('settings/appointment-types',  [SettingController::class, 'storeAppointmentType']);

        // Dashboard (RF-03)
        Route::get('dashboard', function (Request $request) {
            $tenantId = $request->user()->tenant_id;
            $today    = now()->toDateString();
            $range    = $request->get('range', 'today'); // today, week, month

            $salesToday = (float) \App\Models\Sale::where('tenant_id', $tenantId)
                ->where('status', 'active')->whereDate('created_at', $today)->sum('total');

            $lowStock = \App\Models\Product::where('tenant_id', $tenantId)
                ->where('manages_stock', true)->whereColumn('stock', '<=', 'min_stock')->count();

            // Serie de ventas (Resumen de Ventas: Ventas Totales vs Ventas por QR)
            $days = match ($range) {
                'month' => 30,
                'week'  => 7,
                default => 4,
            };
            $salesSeries = [];
            for ($i = $days - 1; $i >= 0; $i--) {
                $dt = now()->subDays($i);
                $dStr = $dt->toDateString();
                $totalDay = (float) \App\Models\Sale::where('tenant_id', $tenantId)
                    ->where('status', 'active')->whereDate('created_at', $dStr)->sum('total');
                $qrDay = (float) \App\Models\Payment::where('tenant_id', $tenantId)
                    ->whereHas('sale', fn($q) => $q->where('tenant_id', $tenantId)->where('status', 'active'))
                    ->where('method', 'qr')->whereDate('created_at', $dStr)->sum('amount');

                $salesSeries[] = [
                    'label'     => $dt->format('d/m'),
                    'full_date' => $dt->format('d/m/Y'),
                    'total'     => round($totalDay, 2),
                    'qr'        => round($qrDay, 2),
                ];
            }

            // Ventas por método de pago (Efectivo, Tarjeta, QR, Transferencia)
            $periodStart = match ($range) {
                'month' => now()->subDays(29)->startOfDay(),
                'week'  => now()->subDays(6)->startOfDay(),
                default => now()->startOfDay(),
            };
            $paymentsByMethod = \App\Models\Payment::where('tenant_id', $tenantId)
                ->whereHas('sale', fn($q) => $q->where('tenant_id', $tenantId)->where('status', 'active'))
                ->where('created_at', '>=', $periodStart)
                ->selectRaw('method, SUM(amount) as total')
                ->groupBy('method')
                ->pluck('total', 'method');

            $cashTotal     = (float) ($paymentsByMethod['cash'] ?? 0);
            $cardTotal     = (float) ($paymentsByMethod['card'] ?? 0);
            $qrTotal       = (float) ($paymentsByMethod['qr'] ?? 0);
            $transferTotal = (float) ($paymentsByMethod['transfer'] ?? 0);
            $methodsGrandTotal = $cashTotal + $cardTotal + $qrTotal + $transferTotal;
            $denom = $methodsGrandTotal > 0 ? $methodsGrandTotal : 1;

            $paymentMethods = [
                ['method' => 'cash',     'label' => 'Efectivo',      'total' => round($cashTotal, 2),     'percentage' => round(($cashTotal / $denom) * 100, 1),     'color' => '#3b82f6'],
                ['method' => 'card',     'label' => 'Tarjeta',       'total' => round($cardTotal, 2),     'percentage' => round(($cardTotal / $denom) * 100, 1),     'color' => '#22c55e'],
                ['method' => 'qr',       'label' => 'QR',            'total' => round($qrTotal, 2),       'percentage' => round(($qrTotal / $denom) * 100, 1),       'color' => '#a855f7'],
                ['method' => 'transfer', 'label' => 'Transferencia', 'total' => round($transferTotal, 2), 'percentage' => round(($transferTotal / $denom) * 100, 1), 'color' => '#6366f1'],
            ];

            // Productos más vendidos (por cantidad real vendida e ingresos)
            $topProducts = \App\Models\SaleItem::whereHas('sale', fn($q) => $q->where('tenant_id', $tenantId)->where('status', 'active'))
                ->selectRaw('name, SUM(quantity) as units_sold, COUNT(DISTINCT sale_id) as sales_count, SUM(total) as total_revenue')
                ->groupBy('name')
                ->orderByDesc('total_revenue')
                ->take(5)
                ->get()
                ->map(fn($item) => [
                    'name'          => $item->name,
                    'units_sold'    => (float) $item->units_sold,
                    'sales_count'   => (int) $item->sales_count,
                    'total_revenue' => round((float) $item->total_revenue, 2),
                ]);

            // Últimas ventas
            $recentSales = \App\Models\Sale::where('tenant_id', $tenantId)
                ->where('status', 'active')
                ->with(['items', 'payments'])
                ->orderByDesc('created_at')
                ->take(5)
                ->get()
                ->map(function ($s) {
                    $firstItem = $s->items->first()?->name ?? "Venta #{$s->invoice_number}";
                    $extraCount = max(0, $s->items->count() - 1);
                    return [
                        'id'         => $s->id,
                        'created_at' => $s->created_at,
                        'item_name'  => $extraCount > 0 ? "{$firstItem} (+{$extraCount} más)" : $firstItem,
                        'method'     => $s->payments->first()?->method ?? 'cash',
                        'total'      => round((float) $s->total, 2),
                    ];
                });

            $todayAppointments = \App\Models\Appointment::where('tenant_id', $tenantId)
                ->whereDate('scheduled_at', $today)
                ->whereNotIn('status', ['cancelled', 'no_show'])
                ->count();

            $upcomingAppointments = \App\Models\Appointment::where('tenant_id', $tenantId)
                ->where('scheduled_at', '>', now()->endOfDay())
                ->where('scheduled_at', '<=', now()->addDays(7)->endOfDay())
                ->whereNotIn('status', ['cancelled', 'no_show', 'completed'])
                ->count();

            $waitingRoom = \App\Models\Appointment::where('tenant_id', $tenantId)
                ->where('status', 'waiting')
                ->count();

            $consultationsToday = \App\Models\Consultation::where('tenant_id', $tenantId)
                ->whereDate('consultation_date', $today)
                ->count();

            $consultationsTotal = \App\Models\Consultation::where('tenant_id', $tenantId)
                ->where('created_at', '>=', now()->startOfMonth())
                ->count();

            return response()->json([
                'today_appointments'    => $todayAppointments,
                'upcoming_appointments' => $upcomingAppointments,
                'waiting_room'          => $waitingRoom,
                'total_clients'         => \App\Models\Client::where('tenant_id', $tenantId)->count(),
                'total_pets'            => \App\Models\Pet::where('tenant_id', $tenantId)->count(),
                'consultations_today'   => $consultationsToday,
                'consultations_month'   => $consultationsTotal,
                'pending_vaccinations'  => \App\Models\Vaccination::where('tenant_id', $tenantId)->whereDate('next_dose_date', '<=', now()->addDays(7))->where('reminder_sent', false)->count(),
                'sales_today'           => $salesToday,
                'low_stock_products'    => $lowStock,
                'sales_series'          => $salesSeries,
                'payment_methods'       => $paymentMethods,
                'methods_total'         => round($methodsGrandTotal, 2),
                'top_products'          => $topProducts,
                'recent_sales'          => $recentSales,
                'recent_appointments'   => \App\Models\Appointment::where('tenant_id', $tenantId)
                    ->whereDate('scheduled_at', $today)
                    ->with(['client', 'pet', 'veterinarian', 'appointmentType'])
                    ->orderBy('scheduled_at')->take(10)->get(),
                'extra_modules' => [
                    'grooming_today'         => \App\Models\GroomingAppointment::where('tenant_id', $tenantId)->whereDate('scheduled_at', $today)->whereNotIn('status', ['cancelled'])->count(),
                    'hotel_active'           => \App\Models\HotelReservation::where('tenant_id', $tenantId)->whereIn('status', ['reserved', 'checked_in'])->count(),
                    'hospitalization_active' => \App\Models\Hospitalization::where('tenant_id', $tenantId)->where('status', 'active')->count(),
                    'whatsapp_sent'          => \App\Models\WhatsappMessage::where('tenant_id', $tenantId)->where('status', 'sent')->count(),
                    'telemedicine_scheduled' => \App\Models\TelemedicineSession::where('tenant_id', $tenantId)->whereIn('status', ['scheduled', 'in_progress'])->count(),
                ],
            ]);
        });

        // Catálogos globales
        Route::get('species', fn() => response()->json(\App\Models\Species::with('breeds')->get()));
        Route::get('breeds',  fn(Request $r) => response()->json(
            \App\Models\Breed::when($r->species_id, fn($q, $s) => $q->where('species_id', $s))->get()
        ));
    });
});
