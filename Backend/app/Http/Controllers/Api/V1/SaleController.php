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
        if ($search = $request->get('search')) {
            $query->where(function ($sub) use ($search) {
                $sub->where('invoice_number', 'like', "%{$search}%")
                    ->orWhereHas('client', fn($c) => $c->where('first_name', 'like', "%{$search}%")->orWhere('last_name', 'like', "%{$search}%"));
            });
        }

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

            // Validate stock availability before creating the sale
            $requestedByProduct = [];
            foreach ($data['items'] as $item) {
                if (!empty($item['product_id'])) {
                    $pid = (int) $item['product_id'];
                    $requestedByProduct[$pid] = ($requestedByProduct[$pid] ?? 0) + (float) $item['quantity'];
                }
            }

            foreach ($requestedByProduct as $pid => $qtyNeeded) {
                $product = Product::where('tenant_id', $tenantId)->lockForUpdate()->find($pid);
                if ($product && $product->manages_stock) {
                    if ((float) $product->stock <= 0) {
                        abort(response()->json([
                            'message' => "El producto \"{$product->name}\" está agotado (sin stock disponible).",
                        ], 422));
                    }
                    if ((float) $product->stock < $qtyNeeded) {
                        abort(response()->json([
                            'message' => "Stock insuficiente para \"{$product->name}\". Disponible: {$product->stock}.",
                        ], 422));
                    }
                }
            }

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
                $openReg = \App\Models\CashRegister::where('tenant_id', $tenantId)
                    ->whereNull('closed_at')->latest('opened_at')->first();
                Payment::create([
                    'tenant_id'        => $tenantId,
                    'sale_id'          => $sale->id,
                    'cash_register_id' => $openReg?->id,
                    'amount'           => $paid,
                    'method'           => $data['payment']['method'] ?? 'cash',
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

    private function ensureAdmin(Request $request): void
    {
        $user = $request->user();
        if ($user->system_role !== 'super_admin' && !$user->hasRole('tenant-admin')) {
            abort(response()->json(['message' => 'Solo el administrador puede editar o eliminar ventas.'], 403));
        }
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $this->ensureAdmin($request);
        $tenantId = $request->user()->tenant_id;

        $sale = Sale::where('tenant_id', $tenantId)->with(['items', 'payments'])->findOrFail($id);

        $data = $request->validate([
            'client_id'      => 'nullable|exists:clients,id',
            'discount'       => 'nullable|numeric|min:0',
            'notes'          => 'nullable|string',
            'payment_method' => 'sometimes|in:cash,card,qr,transfer,mixed',
            'paid'           => 'nullable|numeric|min:0',
            'items'          => 'sometimes|array|min:1',
            'items.*.id'         => 'nullable|integer',
            'items.*.product_id' => 'nullable|exists:products,id',
            'items.*.name'       => 'required_with:items|string',
            'items.*.type'       => 'nullable|in:product,service,medication',
            'items.*.quantity'   => 'required_with:items|numeric|min:0.01',
            'items.*.unit_price' => 'required_with:items|numeric|min:0',
        ]);

        return DB::transaction(function () use ($sale, $data, $tenantId, $request) {
            if (isset($data['items'])) {
                // 1. Devolver stock anterior
                foreach ($sale->items as $oldItem) {
                    if ($oldItem->product_id) {
                        $prod = Product::where('tenant_id', $tenantId)->lockForUpdate()->find($oldItem->product_id);
                        if ($prod && $prod->manages_stock) {
                            $prod->increment('stock', $oldItem->quantity);
                        }
                    }
                }

                // 2. Validar stock nuevo
                $reqByProd = [];
                foreach ($data['items'] as $newItem) {
                    if (!empty($newItem['product_id'])) {
                        $pid = (int) $newItem['product_id'];
                        $reqByProd[$pid] = ($reqByProd[$pid] ?? 0) + (float) $newItem['quantity'];
                    }
                }
                foreach ($reqByProd as $pid => $qtyNeeded) {
                    $prod = Product::where('tenant_id', $tenantId)->lockForUpdate()->find($pid);
                    if ($prod && $prod->manages_stock && (float) $prod->stock < $qtyNeeded) {
                        abort(response()->json([
                            'message' => "Stock insuficiente para \"{$prod->name}\". Disponible: {$prod->stock}.",
                        ], 422));
                    }
                }

                // 3. Reemplazar ítems y descontar nuevo stock
                $sale->items()->delete();
                $subtotal = 0;
                foreach ($data['items'] as $newItem) {
                    $lineTotal = (float) $newItem['quantity'] * (float) $newItem['unit_price'];
                    $subtotal += $lineTotal;
                    SaleItem::create([
                        'sale_id'    => $sale->id,
                        'product_id' => $newItem['product_id'] ?? null,
                        'name'       => $newItem['name'],
                        'type'       => $newItem['type'] ?? 'product',
                        'quantity'   => $newItem['quantity'],
                        'unit_price' => $newItem['unit_price'],
                        'discount'   => 0,
                        'total'      => $lineTotal,
                    ]);
                    if (!empty($newItem['product_id'])) {
                        $prod = Product::find($newItem['product_id']);
                        if ($prod && $prod->manages_stock) {
                            $prod->decrement('stock', $newItem['quantity']);
                        }
                    }
                }
            } else {
                $subtotal = (float) $sale->subtotal;
            }

            $discount = array_key_exists('discount', $data) ? (float) ($data['discount'] ?? 0) : (float) $sale->discount;
            $total    = max(0, $subtotal - $discount + (float) $sale->tax);
            $paid     = array_key_exists('paid', $data) && $data['paid'] !== null ? (float) $data['paid'] : (float) $sale->paid;
            $method   = $data['payment_method'] ?? ($sale->payments->first()?->method ?? 'cash');

            $firstPay = $sale->payments()->first();
            if ($firstPay) {
                $firstPay->update(['amount' => $paid, 'method' => $method]);
            } elseif ($paid > 0) {
                Payment::create([
                    'tenant_id' => $tenantId,
                    'sale_id'   => $sale->id,
                    'amount'    => $paid,
                    'method'    => $method,
                ]);
            }

            $paymentStatus = $paid >= $total ? 'paid' : ($paid > 0 ? 'partial' : 'pending');

            $sale->update([
                'client_id'      => array_key_exists('client_id', $data) ? $data['client_id'] : $sale->client_id,
                'notes'          => array_key_exists('notes', $data) ? $data['notes'] : $sale->notes,
                'subtotal'       => $subtotal,
                'discount'       => $discount,
                'total'          => $total,
                'paid'           => $paid,
                'change'         => max(0, $paid - $total),
                'payment_status' => $paymentStatus,
            ]);

            return response()->json($sale->fresh(['client', 'items', 'payments']));
        });
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        if ($user->system_role !== 'super_admin' && !$user->can('sales.delete')) {
            abort(response()->json(['message' => 'No tienes permiso para eliminar ventas.'], 403));
        }
        $tenantId = $user->tenant_id;

        $sale = Sale::where('tenant_id', $tenantId)->with('items')->findOrFail($id);

        return DB::transaction(function () use ($sale, $tenantId, $request) {
            if ($sale->status !== 'cancelled') {
                foreach ($sale->items as $item) {
                    if ($item->product_id) {
                        $product = Product::where('tenant_id', $tenantId)->lockForUpdate()->find($item->product_id);
                        if ($product && $product->manages_stock) {
                            $product->increment('stock', $item->quantity);
                            \App\Models\StockMovement::create([
                                'tenant_id'      => $tenantId,
                                'product_id'     => $product->id,
                                'branch_id'      => $sale->branch_id,
                                'user_id'        => $request->user()->id,
                                'type'           => 'in',
                                'quantity'       => $item->quantity,
                                'reference_type' => 'sale_cancel',
                                'reference_id'   => $sale->id,
                            ]);
                        }
                    }
                }
                $sale->update(['status' => 'cancelled']);
            }
            $invoice = $sale->invoice_number;
            $sale->delete();

            return response()->json(['message' => "Venta {$invoice} eliminada y stock restaurado."]);
        });
    }
}
