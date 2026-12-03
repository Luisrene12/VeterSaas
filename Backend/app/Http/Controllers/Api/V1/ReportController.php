<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Consultation;
use App\Models\GroomingAppointment;
use App\Models\Hospitalization;
use App\Models\HotelReservation;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Vaccination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $from     = $request->get('from', now()->subDays(29)->toDateString());
        $to       = $request->get('to', now()->toDateString());
        $groupBy  = $request->get('group_by', 'daily'); // daily, weekly, monthly

        // 1. Ventas POS
        $salesQuery = Sale::where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->whereDate('created_at', '>=', $from)
            ->whereDate('created_at', '<=', $to);

        $posRevenue = (float) $salesQuery->sum('total');
        $posPaid    = (float) $salesQuery->sum('paid');
        $salesCount = $salesQuery->count();

        // 2. Peluquería (Grooming)
        $groomingBase = GroomingAppointment::where('tenant_id', $tenantId)
            ->where('status', '!=', 'cancelled')
            ->whereDate('scheduled_at', '>=', $from)
            ->whereDate('scheduled_at', '<=', $to);

        $groomingRevenue  = (float) (clone $groomingBase)->sum('price');
        $groomingCount    = (clone $groomingBase)->count();
        $groomingByMethod = (clone $groomingBase)
            ->selectRaw("COALESCE(payment_method, 'cash') as method, SUM(price) as total, COUNT(*) as count")
            ->groupBy('method')
            ->get();

        // 3. Hotel / Guardería
        $hotelBase = HotelReservation::where('tenant_id', $tenantId)
            ->where('status', '!=', 'cancelled')
            ->whereDate('check_in_at', '>=', $from)
            ->whereDate('check_in_at', '<=', $to);

        $hotelCount = (clone $hotelBase)->count();
        $hotelRevenue = (float) (clone $hotelBase)
            ->selectRaw('COALESCE(SUM(GREATEST(1, DATEDIFF(check_out_at, check_in_at)) * daily_rate), 0) as total')
            ->value('total');

        // 4. Serie temporal agrupada (Diario / Semanal / Mensual)
        $bucketExpr = fn(string $col) => match ($groupBy) {
            'monthly' => "DATE_FORMAT({$col}, '%Y-%m')",
            'weekly'  => "DATE_FORMAT(DATE_SUB({$col}, INTERVAL WEEKDAY({$col}) DAY), '%Y-%m-%d')",
            default   => "DATE({$col})",
        };

        $posBucketExpr   = $bucketExpr('created_at');
        $groomBucketExpr = $bucketExpr('scheduled_at');
        $hotelBucketExpr = $bucketExpr('check_in_at');

        $posByBucket = Sale::where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->whereDate('created_at', '>=', $from)
            ->whereDate('created_at', '<=', $to)
            ->selectRaw("{$posBucketExpr} as bucket, SUM(total) as total, COUNT(*) as count")
            ->groupBy('bucket')
            ->get()
            ->keyBy('bucket');

        $posQrByBucket = Payment::where('tenant_id', $tenantId)
            ->whereHas('sale', fn($q) => $q->where('tenant_id', $tenantId)->where('status', 'active'))
            ->where('method', 'qr')
            ->whereDate('created_at', '>=', $from)
            ->whereDate('created_at', '<=', $to)
            ->selectRaw("{$posBucketExpr} as bucket, SUM(amount) as qr_total")
            ->groupBy('bucket')
            ->pluck('qr_total', 'bucket');

        $groomByBucket = (clone $groomingBase)
            ->selectRaw("{$groomBucketExpr} as bucket, SUM(price) as total, COUNT(*) as count")
            ->groupBy('bucket')
            ->get()
            ->keyBy('bucket');

        $groomQrByBucket = (clone $groomingBase)
            ->where('payment_method', 'qr')
            ->selectRaw("{$groomBucketExpr} as bucket, SUM(price) as qr_total")
            ->groupBy('bucket')
            ->pluck('qr_total', 'bucket');

        $hotelByBucket = (clone $hotelBase)
            ->selectRaw("{$hotelBucketExpr} as bucket, COALESCE(SUM(GREATEST(1, DATEDIFF(check_out_at, check_in_at)) * daily_rate), 0) as total, COUNT(*) as count")
            ->groupBy('bucket')
            ->get()
            ->keyBy('bucket');

        $allBuckets = $posByBucket->keys()
            ->merge($groomByBucket->keys())
            ->merge($hotelByBucket->keys())
            ->unique()
            ->sort()
            ->values();

        $revenueByDay = $allBuckets->map(fn($b) => [
            'date'  => $b,
            'total' => round((float) ($posByBucket[$b]->total ?? 0) + (float) ($groomByBucket[$b]->total ?? 0) + (float) ($hotelByBucket[$b]->total ?? 0), 2),
            'count' => (int) ($posByBucket[$b]->count ?? 0) + (int) ($groomByBucket[$b]->count ?? 0) + (int) ($hotelByBucket[$b]->count ?? 0),
            'qr'    => round((float) ($posQrByBucket[$b] ?? 0) + (float) ($groomQrByBucket[$b] ?? 0), 2),
        ]);

        // 5. Métodos de pago combinados (POS + Peluquería)
        $posMethods = Payment::where('tenant_id', $tenantId)
            ->whereHas('sale', fn($q) => $q->where('tenant_id', $tenantId)->where('status', 'active'))
            ->whereDate('created_at', '>=', $from)
            ->whereDate('created_at', '<=', $to)
            ->selectRaw('method, SUM(amount) as total, COUNT(*) as count')
            ->groupBy('method')
            ->get()
            ->keyBy('method');

        $groomMethods = $groomingByMethod->keyBy('method');
        $allMethodKeys = $posMethods->keys()->merge($groomMethods->keys())->unique()->values();
        $paymentsByMethod = $allMethodKeys->map(fn($m) => [
            'method' => $m,
            'total'  => (float) ($posMethods[$m]->total ?? 0) + (float) ($groomMethods[$m]->total ?? 0),
            'count'  => (int) ($posMethods[$m]->count ?? 0) + (int) ($groomMethods[$m]->count ?? 0),
        ]);

        // 6. Top productos / servicios POS
        $topItems = SaleItem::whereHas('sale', function ($q) use ($tenantId, $from, $to) {
                $q->where('tenant_id', $tenantId)
                  ->where('status', 'active')
                  ->whereDate('created_at', '>=', $from)
                  ->whereDate('created_at', '<=', $to);
            })
            ->selectRaw('name, type, SUM(quantity) as qty, SUM(total) as revenue')
            ->groupBy('name', 'type')
            ->orderByDesc('revenue')
            ->take(8)
            ->get();

        // 7. Bloque Clínico: Consultas, Diagnósticos, Hospitalización, Vacunas
        $consultationsCount = Consultation::where('tenant_id', $tenantId)
            ->whereDate('consultation_date', '>=', $from)
            ->whereDate('consultation_date', '<=', $to)
            ->count();

        $topDiagnoses = Consultation::where('tenant_id', $tenantId)
            ->whereDate('consultation_date', '>=', $from)
            ->whereDate('consultation_date', '<=', $to)
            ->whereNotNull('definitive_diagnosis')
            ->where('definitive_diagnosis', '!=', '')
            ->selectRaw('definitive_diagnosis as diagnosis, COUNT(*) as count')
            ->groupBy('definitive_diagnosis')
            ->orderByDesc('count')
            ->take(5)
            ->get();

        $hospitalizationActive = Hospitalization::where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->count();

        $hospitalizationPeriod = Hospitalization::where('tenant_id', $tenantId)
            ->whereDate('admitted_at', '>=', $from)
            ->whereDate('admitted_at', '<=', $to)
            ->count();

        $upcomingVaccines = Vaccination::where('tenant_id', $tenantId)
            ->with(['pet.owners'])
            ->whereNotNull('next_dose_date')
            ->whereDate('next_dose_date', '>=', now()->toDateString())
            ->whereDate('next_dose_date', '<=', now()->addDays(14)->toDateString())
            ->orderBy('next_dose_date')
            ->take(10)
            ->get()
            ->map(function ($v) {
                $owner = $v->pet?->primaryOwner() ?? $v->pet?->owners?->first();
                return [
                    'id'             => $v->id,
                    'vaccine_name'   => $v->vaccine_name,
                    'next_dose_date' => $v->next_dose_date?->toDateString(),
                    'pet_name'       => $v->pet?->name ?? 'Mascota',
                    'owner_name'     => $owner ? trim("{$owner->first_name} {$owner->last_name}") : '—',
                    'owner_phone'    => $owner?->whatsapp ?: $owner?->phone,
                ];
            });

        // 8. Cuentas por cobrar e inventario
        $lowStockCount = Product::where('tenant_id', $tenantId)
            ->where('manages_stock', true)
            ->whereColumn('stock', '<=', 'min_stock')
            ->count();

        $accountsReceivable = (float) Sale::where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->whereIn('payment_status', ['pending', 'partial', 'overdue'])
            ->selectRaw('COALESCE(SUM(total - paid), 0) as due')
            ->value('due');

        // 9. Últimos cobros unificados (POS + Peluquería)
        $recentPos = Sale::where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->whereDate('created_at', '>=', $from)
            ->whereDate('created_at', '<=', $to)
            ->with(['client:id,first_name,last_name', 'payments'])
            ->orderByDesc('created_at')
            ->take(6)
            ->get()
            ->map(fn($s) => [
                'id'      => "sale-{$s->id}",
                'date'    => $s->created_at?->toIso8601String(),
                'source'  => 'POS',
                'concept' => $s->client ? trim("{$s->client->first_name} {$s->client->last_name}") : $s->invoice_number,
                'method'  => $s->payments->first()?->method ?? 'cash',
                'amount'  => (float) $s->total,
            ]);

        $recentGroom = (clone $groomingBase)
            ->with(['client:id,first_name,last_name', 'pet:id,name'])
            ->orderByDesc('scheduled_at')
            ->take(6)
            ->get()
            ->map(fn($g) => [
                'id'      => "groom-{$g->id}",
                'date'    => $g->scheduled_at?->toIso8601String(),
                'source'  => 'Peluquería',
                'concept' => ($g->pet?->name ? "{$g->pet->name} · " : '') . $g->service_type,
                'method'  => $g->payment_method ?? 'cash',
                'amount'  => (float) $g->price,
            ]);

        $recentMovements = $recentPos->concat($recentGroom)
            ->sortByDesc('date')
            ->take(8)
            ->values();

        $clinicTotalRevenue = $posRevenue + $groomingRevenue + $hotelRevenue;

        return response()->json([
            'period'              => ['from' => $from, 'to' => $to, 'group_by' => $groupBy],
            'total_revenue'       => $clinicTotalRevenue,
            'pos_revenue'         => $posRevenue,
            'pos_by_method'       => $posMethods->values(),
            'total_paid'          => $posPaid + $groomingRevenue + $hotelRevenue,
            'sales_count'         => $salesCount,
            'consultations_count' => $consultationsCount,
            'low_stock_count'     => $lowStockCount,
            'accounts_receivable' => $accountsReceivable,
            'revenue_by_day'      => $revenueByDay,
            'payments_by_method'  => $paymentsByMethod,
            'top_items'           => $topItems,
            'top_diagnoses'       => $topDiagnoses,
            'upcoming_vaccines'   => $upcomingVaccines,
            'recent_movements'    => $recentMovements,
            'grooming_summary'    => [
                'revenue'   => $groomingRevenue,
                'count'     => $groomingCount,
                'by_method' => $groomingByMethod,
            ],
            'hotel_summary' => [
                'revenue' => $hotelRevenue,
                'count'   => $hotelCount,
            ],
            'hospitalization_summary' => [
                'active' => $hospitalizationActive,
                'period' => $hospitalizationPeriod,
            ],
        ]);
    }
}
