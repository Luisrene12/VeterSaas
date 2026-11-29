<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Payment;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class SaleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Sale::where('tenant_id', $request->user()->tenant_id)
            ->with(['client','items','payments']);

        if ($from = $request->get('from')) $query->whereDate('created_at', '>=', $from);
        if ($to   = $request->get('to'))   $query->whereDate('created_at', '<=', $to);
        if ($status = $request->get('payment_status')) $query->where('payment_status', $status);

        return response()->json($query->orderByDesc('created_at')->paginate(20));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'client_id'      => 'nullable|exists:clients,id',
            'pet_id'         => 'nullable|exists:pets,id',
            'consultation_id'=> 'nullable|exists:consultations,id',
            'branch_id'      => 'required|exists:branches,id',
            'type'           => 'nullable|in:quote,order,invoice,receipt',
            'discount'       => 'nullable|numeric|min:0',
            'notes'          => 'nullable|string',
            'items'          => 'required|array|min:1',
            'items.*.product_id'  => 'nullable|exists:products,id',
            'items.*.name'        => 'required|string',
            'items.*.type'        => 'nullable|in:product,service,medication',
            'items.*.quantity'    => 'required|numeric|min:0.01',
            'items.*.unit_price'  => 'required|numeric|min:0',
            'items.*.discount'    => 'nullable|numeric|min:0',
            'items.*.veterinarian_id' => 'nullable|exists:users,id',
            // Payment
            'payment'        => 'nullable|array',
            'payment.amount' => 'nullable|numeric|min:0',
            'payment.method' => 'nullable|in:cash,card,qr,transfer,mixed',
        ]);

        return DB::transaction(function () use ($data, $request) {
            $tenantId = $request->user()->tenant_id;

            // Calculate totals
            $subtotal = 0;
            foreach ($data['items'] as $item) {
                $lineTotal = ($item['quantity'] * $item['unit_price']) - ($item['discount'] ?? 0);
                $subtotal += $lineTotal;
            }

            $discount = $data['discount'] ?? 0;
            $tax      = 0; // TODO: apply tenant tax rate
            $total    = $subtotal - $discount + $tax;

            $sale = Sale::create([
                'tenant_id'    => $tenantId,
                'branch_id'    => $data['branch_id'],
                'client_id'    => $data['client_id'] ?? null,
                'pet_id'       => $data['pet_id'] ?? null,
                'consultation_id' => $data['consultation_id'] ?? null,
                'user_id'      => $request->user()->id,
                'type'         => $data['type'] ?? 'invoice',
                'subtotal'     => $subtotal,
                'discount'     => $discount,
                'tax'          => $tax,
                'total'        => $total,
                'notes'        => $data['notes'] ?? null,
                'invoice_number' => 'INV-' . now()->format('Ymd') . '-' . str_pad(Sale::where('tenant_id',$tenantId)->count()+1, 4, '0', STR_PAD_LEFT),
            ]);

            // Create items & update stock
            foreach ($data['items'] as $item) {
                $lineTotal = ($item['quantity'] * $item['unit_price']) - ($item['discount'] ?? 0);
                SaleItem::create([
                    'sale_id'          => $sale->id,
                    'product_id'       => $item['product_id'] ?? null,
                    'name'             => $item['name'],
                    'type'             => $item['type'] ?? 'product',
                    'quantity'         => $item['quantity'],
                    'unit_price'       => $item['unit_price'],
                    'discount'         => $item['discount'] ?? 0,
                    'total'            => $lineTotal,
                    'veterinarian_id'  => $item['veterinarian_id'] ?? null,
                ]);

                // Deduct stock
                if (!empty($item['product_id'])) {
                    $product = Product::find($item['product_id']);
                    if ($product && $product->manages_stock) {
                        $product->decrement('stock', $item['quantity']);
                        \App\Models\StockMovement::create([
                            'tenant_id'      => $tenantId,
                            'product_id'     => $product->id,
                            'branch_id'      => $data['branch_id'],
                            'user_id'        => $request->user()->id,
                            'type'           => 'out',
                            'quantity'       => $item['quantity'],
                            'reference_type' => 'sale',
                            'reference_id'   => $sale->id,
                        ]);
                    }
                }
            }

            // Record payment if provided
            $paid = 0;
            if (!empty($data['payment']['amount'])) {
                $paid = $data['payment']['amount'];
                Payment::create([
                    'tenant_id' => $tenantId,
                    'sale_id'   => $sale->id,
                    'amount'    => $paid,
                    'method'    => $data['payment']['method'] ?? 'cash',
                ]);
            }

            $paymentStatus = $paid >= $total ? 'paid' : ($paid > 0 ? 'partial' : 'pending');
            $sale->update([
                'paid'           => $paid,
                'change'         => max(0, $paid - $total),
                'payment_status' => $paymentStatus,
            ]);

            return response()->json($sale->load(['items','payments','client']), 201);
        });
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $sale = Sale::where('tenant_id', $request->user()->tenant_id)
            ->with(['client','pet','items.product','payments','consultation'])
            ->findOrFail($id);
        return response()->json($sale);
    }

    public function addPayment(Request $request, int $id): JsonResponse
    {
        $sale = Sale::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $data = $request->validate([
            'amount'    => 'required|numeric|min:0.01',
            'method'    => 'required|in:cash,card,qr,transfer,mixed',
            'reference' => 'nullable|string|max:100',
            'notes'     => 'nullable|string',
        ]);

        $openReg = \App\Models\CashRegister::where('tenant_id', $request->user()->tenant_id)
            ->whereNull('closed_at')->latest('opened_at')->first();

        $payment = Payment::create([
            'tenant_id'        => $request->user()->tenant_id,
            'sale_id'          => $sale->id,
            'cash_register_id' => $openReg?->id,
            'amount'           => $data['amount'],
            'method'           => $data['method'],
            'reference'        => $data['reference'] ?? null,
            'notes'            => $data['notes'] ?? null,
        ]);

        $totalPaid = $sale->payments()->sum('amount');
        $status    = $totalPaid >= $sale->total ? 'paid' : ($totalPaid > 0 ? 'partial' : 'pending');

        $sale->update([
            'paid'           => $totalPaid,
            'change'         => max(0, $totalPaid - $sale->total),
            'payment_status' => $status,
        ]);

        return response()->json(['sale' => $sale->fresh(['client','items','payments']), 'payment' => $payment]);
    }
}
