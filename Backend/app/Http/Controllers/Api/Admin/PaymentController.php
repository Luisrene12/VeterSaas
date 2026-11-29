<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\SaasPayment;
use App\Models\SaasInvoice;
use App\Models\Subscription;
use App\Models\SubscriptionEvent;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class PaymentController extends Controller
{
    /* GET /api/admin/payments */
    public function index(Request $request): JsonResponse
    {
        $query = SaasPayment::with(['tenant:id,name', 'submitter:id,name', 'approver:id,name'])
            ->when($request->tenant_id, fn($q, $id) => $q->where('tenant_id', $id))
            ->when($request->status,    fn($q, $s)  => $q->where('status', $s))
            ->orderByDesc('created_at');

        return response()->json($query->paginate(30));
    }

    /* POST /api/admin/payments — registro manual de pago */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'tenant_id'       => 'required|exists:tenants,id',
            'subscription_id' => 'nullable|exists:subscriptions,id',
            'amount'          => 'required|numeric|min:0.01',
            'currency'        => 'nullable|string|max:5',
            'method'          => 'required|in:transfer,qr,cash,card,gateway',
            'reference'       => 'nullable|string|max:100',
            'notes'           => 'nullable|string',
            'paid_at'         => 'nullable|date',
        ]);

        $payment = SaasPayment::create([
            ...$data,
            'status'       => 'pending',
            'submitted_by' => $request->user()->id,
            'paid_at'      => $data['paid_at'] ?? now(),
        ]);

        return response()->json($payment->load(['tenant:id,name']), 201);
    }

    /* POST /api/admin/payments/{id}/approve — RF-SA-69 */
    public function approve(Request $request, int $id): JsonResponse
    {
        $payment = SaasPayment::findOrFail($id);

        if ($payment->status !== 'pending') {
            return response()->json(['message' => 'Solo se pueden aprobar pagos pendientes.'], 422);
        }

        DB::transaction(function () use ($payment, $request) {
            $payment->update([
                'status'      => 'approved',
                'approved_by' => $request->user()->id,
                'approved_at' => now(),
            ]);

            $tenant = $payment->tenant;
            $sub    = $payment->subscription ?? $tenant->subscriptions()->latest()->first();

            if ($sub) {
                $periodEnd = match ($sub->billing_cycle) {
                    'yearly'     => now()->addYear(),
                    'quarterly'  => now()->addMonths(3),
                    'semiannual' => now()->addMonths(6),
                    default      => now()->addMonth(),
                };

                $sub->update([
                    'status'               => 'active',
                    'current_period_start' => now(),
                    'current_period_end'   => $periodEnd,
                    'renews_at'            => $periodEnd,
                ]);

                $sub->logEvent('reactivated', ['payment_id' => $payment->id], $request->user()->id);
            }

            // Reactivar tenant
            if (in_array($tenant->status, ['suspended', 'past_due'])) {
                $tenant->transitionTo('active', 'Pago aprobado #' . $payment->id, $request->user()->id);
                // Restaurar dominios que estaban activos antes de la suspensión
                $tenant->domains()->where('status', 'suspended')->update(['status' => 'active']);
            }

            // Generar factura SaaS
            $this->generateInvoice($payment, $sub, $tenant);
        });

        return response()->json(['message' => 'Pago aprobado y suscripción reactivada.', 'payment' => $payment->fresh()]);
    }

    /* POST /api/admin/payments/{id}/reject */
    public function reject(Request $request, int $id): JsonResponse
    {
        $payment = SaasPayment::findOrFail($id);
        $data    = $request->validate(['reason' => 'required|string|max:500']);

        $payment->update([
            'status'           => 'rejected',
            'rejection_reason' => $data['reason'],
            'approved_by'      => $request->user()->id,
            'approved_at'      => now(),
        ]);

        return response()->json(['message' => 'Pago rechazado.', 'payment' => $payment->fresh()]);
    }

    /* GET /api/admin/invoices */
    public function invoices(Request $request): JsonResponse
    {
        $query = SaasInvoice::with(['tenant:id,name'])
            ->when($request->tenant_id, fn($q, $id) => $q->where('tenant_id', $id))
            ->when($request->status,    fn($q, $s)  => $q->where('status', $s))
            ->orderByDesc('issued_at');

        return response()->json($query->paginate(30));
    }

    /* GET /api/admin/invoices/{id}/pdf */
    public function invoicePdf(int $id): \Symfony\Component\HttpFoundation\StreamedResponse
    {
        $invoice = SaasInvoice::with(['tenant', 'subscription.plan'])->findOrFail($id);

        // Si ya tiene PDF generado, servirlo directo
        if ($invoice->pdf_path && Storage::exists($invoice->pdf_path)) {
            return Storage::download($invoice->pdf_path, "factura-{$invoice->number}.pdf");
        }

        // Generar PDF on-demand
        $pdf = \Barryvdh\DomPDF\Facade\Pdf::loadView('pdf.saas_invoice', ['invoice' => $invoice]);
        return $pdf->stream("factura-{$invoice->number}.pdf");
    }

    /* Generar factura interna tras aprobación de pago */
    private function generateInvoice(SaasPayment $payment, ?object $sub, Tenant $tenant): SaasInvoice
    {
        $number = 'INV-' . now()->format('Y') . '-' . str_pad(SaasInvoice::count() + 1, 6, '0', STR_PAD_LEFT);

        return SaasInvoice::create([
            'number'          => $number,
            'tenant_id'       => $tenant->id,
            'subscription_id' => $sub?->id,
            'saas_payment_id' => $payment->id,
            'period_start'    => $sub?->current_period_start?->toDateString() ?? now()->toDateString(),
            'period_end'      => $sub?->current_period_end?->toDateString() ?? now()->addMonth()->toDateString(),
            'subtotal'        => $payment->amount,
            'tax'             => 0,
            'total'           => $payment->amount,
            'currency'        => $payment->currency ?? 'BOB',
            'status'          => 'paid',
            'issued_at'       => now(),
        ]);
    }
}
