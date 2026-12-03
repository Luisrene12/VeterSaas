<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Payment;
use App\Models\Consultation;
use App\Models\Product;
use App\Models\Client;
use App\Models\Vaccination;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $from = $request->get('from', now()->startOfMonth()->toDateString());
        $to   = $request->get('to', now()->toDateString());

        $salesQuery = Sale::where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->whereDate('created_at', '>=', $from)
            ->whereDate('created_at', '<=', $to);

        $totalRevenue = (float) $salesQuery->sum('total');
        $totalPaid    = (float) $salesQuery->sum('paid');
        $salesCount   = $salesQuery->count();

        // Revenue by day (with real QR payments per day)
        $qrByDay = Payment::where('tenant_id', $tenantId)
            ->whereHas('sale', fn($q) => $q->where('tenant_id', $tenantId)->where('status', 'active'))
            ->where('method', 'qr')
            ->whereDate('created_at', '>=', $from)
            ->whereDate('created_at', '<=', $to)
            ->selectRaw('DATE(created_at) as date, SUM(amount) as qr_total')
            ->groupBy('date')
            ->pluck('qr_total', 'date');

        $revenueByDay = Sale::where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->whereDate('created_at', '>=', $from)
            ->whereDate('created_at', '<=', $to)
            ->selectRaw('DATE(created_at) as date, SUM(total) as total, COUNT(*) as count')
            ->groupBy('date')
            ->orderBy('date')
            ->get()
            ->map(fn($row) => [
                'date'  => $row->date,
                'total' => (float) $row->total,
                'count' => (int) $row->count,
                'qr'    => (float) ($qrByDay[$row->date] ?? 0),
            ]);

        // Payments by method (only active sales)
        $paymentsByMethod = Payment::where('tenant_id', $tenantId)
            ->whereHas('sale', fn($q) => $q->where('tenant_id', $tenantId)->where('status', 'active'))
            ->whereDate('created_at', '>=', $from)
            ->whereDate('created_at', '<=', $to)
            ->selectRaw('method, SUM(amount) as total, COUNT(*) as count')
            ->groupBy('method')
            ->get();

        // Top products / services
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

        // Consultations count & top diagnoses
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
            ->take(6)
            ->get();

        // Inventory valuation & low stock
        $inventoryValue = (float) Product::where('tenant_id', $tenantId)
            ->where('manages_stock', true)
            ->selectRaw('COALESCE(SUM(stock * cost_price), 0) as val')
            ->value('val');

        $lowStockCount = Product::where('tenant_id', $tenantId)
            ->where('manages_stock', true)
            ->whereColumn('stock', '<=', 'min_stock')
            ->count();

        // Accounts receivable
        $accountsReceivable = (float) Sale::where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->whereIn('payment_status', ['pending', 'partial', 'overdue'])
            ->selectRaw('COALESCE(SUM(total - paid), 0) as due')
            ->value('due');

        // Upcoming vaccines (next 14 days)
        $upcomingVaccines = Vaccination::where('tenant_id', $tenantId)
            ->with(['pet.owners'])
            ->whereNotNull('next_dose_date')
            ->whereDate('next_dose_date', '>=', now()->toDateString())
            ->whereDate('next_dose_date', '<=', now()->addDays(14)->toDateString())
            ->orderBy('next_dose_date')
            ->take(10)
            ->get();

        // Peluquería (Grooming) ingresos y método de pago
        $groomingBase = \App\Models\GroomingAppointment::where('tenant_id', $tenantId)
            ->where('status', '!=', 'cancelled')
            ->whereDate('scheduled_at', '>=', $from)
            ->whereDate('scheduled_at', '<=', $to);

        $groomingRevenue = (float) (clone $groomingBase)->sum('price');
        $groomingCount   = (clone $groomingBase)->count();
        $groomingByMethod = (clone $groomingBase)
            ->selectRaw("COALESCE(payment_method, 'cash') as method, SUM(price) as total, COUNT(*) as count")
            ->groupBy('method')
            ->get();

        return response()->json([
            'period'              => ['from' => $from, 'to' => $to],
            'total_revenue'       => $totalRevenue,
            'total_paid'          => $totalPaid,
            'sales_count'         => $salesCount,
            'consultations_count' => $consultationsCount,
            'inventory_value'     => $inventoryValue,
            'low_stock_count'     => $lowStockCount,
            'accounts_receivable' => $accountsReceivable,
            'revenue_by_day'      => $revenueByDay,
            'payments_by_method'  => $paymentsByMethod,
            'top_items'           => $topItems,
            'top_diagnoses'       => $topDiagnoses,
            'upcoming_vaccines'   => $upcomingVaccines,
            'grooming_summary'    => [
                'revenue'   => $groomingRevenue,
                'count'     => $groomingCount,
                'by_method' => $groomingByMethod,
            ],
        ]);
    }
}
