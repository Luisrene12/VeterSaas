<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Pet;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class SearchController extends Controller
{
    public function global(Request $request): JsonResponse
    {
        $q = trim((string) $request->get('q', ''));
        if (strlen($q) < 2) {
            return response()->json(['clients' => [], 'pets' => [], 'products' => []]);
        }

        $tenantId = $request->user()->tenant_id;

        $clients = Client::where('tenant_id', $tenantId)
            ->where(function ($w) use ($q) {
                $w->where('first_name', 'like', "%{$q}%")
                  ->orWhere('last_name', 'like', "%{$q}%")
                  ->orWhere('document_number', 'like', "%{$q}%")
                  ->orWhere('phone', 'like', "%{$q}%");
            })
            ->take(5)->get(['id', 'first_name', 'last_name', 'phone', 'document_number']);

        $pets = Pet::where('tenant_id', $tenantId)
            ->with(['species', 'owners'])
            ->where(function ($w) use ($q) {
                $w->where('name', 'like', "%{$q}%")
                  ->orWhere('microchip', 'like', "%{$q}%");
            })
            ->take(5)->get();

        $products = Product::where('tenant_id', $tenantId)
            ->where(function ($w) use ($q) {
                $w->where('name', 'like', "%{$q}%")
                  ->orWhere('sku', 'like', "%{$q}%")
                  ->orWhere('barcode', 'like', "%{$q}%");
            })
            ->take(5)->get(['id', 'name', 'type', 'sale_price', 'stock']);

        return response()->json([
            'clients'  => $clients,
            'pets'     => $pets,
            'products' => $products,
        ]);
    }
}
