<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\Category;
use App\Models\Supplier;
use App\Models\StockMovement;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $query = Product::where('tenant_id', $tenantId)
            ->with(['category', 'supplier']);

        if ($search = $request->get('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('sku', 'like', "%{$search}%")
                  ->orWhere('barcode', 'like', "%{$search}%");
            });
        }
        if ($type = $request->get('type')) {
            $query->where('type', $type);
        }
        if ($catId = $request->get('category_id')) {
            $query->where('category_id', $catId);
        }
        if ($request->boolean('low_stock')) {
            $query->where('manages_stock', true)->whereColumn('stock', '<=', 'min_stock');
        }

        return response()->json($query->orderBy('name')->paginate($request->get('per_page', 30)));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'          => 'required|string|max:150',
            'sku'           => 'nullable|string|max:60',
            'barcode'       => 'nullable|string|max:60',
            'type'          => 'required|in:product,service,medication',
            'category_id'   => 'nullable|exists:categories,id',
            'supplier_id'   => 'nullable|exists:suppliers,id',
            'description'   => 'nullable|string',
            'cost_price'    => 'nullable|numeric|min:0',
            'sale_price'    => 'required|numeric|min:0',
            'unit'          => 'nullable|string|max:30',
            'manages_stock' => 'boolean',
            'stock'         => 'nullable|numeric|min:0',
            'min_stock'     => 'nullable|numeric|min:0',
        ]);

        $data['tenant_id'] = $request->user()->tenant_id;
        if (($data['type'] ?? 'product') === 'service') {
            $data['manages_stock'] = false;
        }

        $product = Product::create($data);

        if ($product->manages_stock && $product->stock > 0) {
            StockMovement::create([
                'tenant_id'  => $data['tenant_id'],
                'product_id' => $product->id,
                'branch_id'  => $request->user()->branches->first()?->id ?? 1,
                'user_id'    => $request->user()->id,
                'type'       => 'in',
                'quantity'   => $product->stock,
                'unit_cost'  => $product->cost_price,
                'notes'      => 'Stock inicial',
            ]);
        }

        return response()->json($product->load(['category', 'supplier']), 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $product = Product::where('tenant_id', $request->user()->tenant_id)
            ->with(['category', 'supplier', 'stockMovements.user'])
            ->findOrFail($id);

        return response()->json($product);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $product = Product::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);

        $data = $request->validate([
            'name'          => 'sometimes|string|max:150',
            'sku'           => 'nullable|string|max:60',
            'barcode'       => 'nullable|string|max:60',
            'type'          => 'sometimes|in:product,service,medication',
            'category_id'   => 'nullable|exists:categories,id',
            'supplier_id'   => 'nullable|exists:suppliers,id',
            'description'   => 'nullable|string',
            'cost_price'    => 'nullable|numeric|min:0',
            'sale_price'    => 'sometimes|numeric|min:0',
            'unit'          => 'nullable|string|max:30',
            'manages_stock' => 'boolean',
            'min_stock'     => 'nullable|numeric|min:0',
            'is_active'     => 'boolean',
        ]);

        $product->update($data);
        return response()->json($product->fresh()->load(['category', 'supplier']));
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $product = Product::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $product->delete();
        return response()->json(['message' => 'Producto eliminado.']);
    }

    public function adjustStock(Request $request, int $id): JsonResponse
    {
        $product = Product::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);

        $data = $request->validate([
            'type'      => 'required|in:in,out,adjustment',
            'quantity'  => 'required|numeric|min:0.01',
            'unit_cost' => 'nullable|numeric|min:0',
            'notes'     => 'nullable|string',
        ]);

        return DB::transaction(function () use ($product, $data, $request) {
            if ($data['type'] === 'in') {
                $product->increment('stock', $data['quantity']);
            } elseif ($data['type'] === 'out') {
                $product->decrement('stock', min($product->stock, $data['quantity']));
            } else {
                $product->update(['stock' => $data['quantity']]);
            }

            $movement = StockMovement::create([
                'tenant_id'  => $request->user()->tenant_id,
                'product_id' => $product->id,
                'branch_id'  => $request->user()->branches->first()?->id ?? 1,
                'user_id'    => $request->user()->id,
                'type'       => $data['type'],
                'quantity'   => $data['quantity'],
                'unit_cost'  => $data['unit_cost'] ?? $product->cost_price,
                'notes'      => $data['notes'] ?? 'Ajuste manual',
            ]);

            return response()->json(['product' => $product->fresh(), 'movement' => $movement]);
        });
    }

    public function categories(Request $request): JsonResponse
    {
        return response()->json(
            Category::where('tenant_id', $request->user()->tenant_id)->orderBy('name')->get()
        );
    }

    public function storeCategory(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'type' => 'nullable|in:product,service',
        ]);
        $data['tenant_id'] = $request->user()->tenant_id;
        return response()->json(Category::create($data), 201);
    }

    public function suppliers(Request $request): JsonResponse
    {
        return response()->json(
            Supplier::where('tenant_id', $request->user()->tenant_id)->orderBy('name')->get()
        );
    }

    public function storeSupplier(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'         => 'required|string|max:150',
            'contact_name' => 'nullable|string|max:100',
            'phone'        => 'nullable|string|max:30',
            'email'        => 'nullable|email',
            'nit'          => 'nullable|string|max:30',
            'address'      => 'nullable|string',
        ]);
        $data['tenant_id'] = $request->user()->tenant_id;
        return response()->json(Supplier::create($data), 201);
    }
}
