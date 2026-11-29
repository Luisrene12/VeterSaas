<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\CashRegister;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class CashRegisterController extends Controller
{
    public function current(Request $request): JsonResponse
    {
        $register = CashRegister::where('tenant_id', $request->user()->tenant_id)
            ->whereNull('closed_at')
            ->with(['user', 'branch', 'payments'])
            ->latest('opened_at')
            ->first();

        if ($register) {
            $cashIn = $register->payments()->where('method', 'cash')->sum('amount');
            $register->current_cash = $register->opening_balance + $cashIn;
            $register->total_sales_collected = $register->payments()->sum('amount');
        }

        return response()->json($register);
    }

    public function index(Request $request): JsonResponse
    {
        $registers = CashRegister::where('tenant_id', $request->user()->tenant_id)
            ->with(['user', 'branch'])
            ->orderByDesc('opened_at')
            ->paginate(20);

        return response()->json($registers);
    }

    public function open(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $existing = CashRegister::where('tenant_id', $tenantId)
            ->whereNull('closed_at')
            ->first();

        if ($existing) {
            return response()->json(['message' => 'Ya existe una caja abierta en este turno.'], 422);
        }

        $data = $request->validate([
            'opening_balance' => 'required|numeric|min:0',
            'branch_id'       => 'nullable|exists:branches,id',
            'notes'           => 'nullable|string',
        ]);

        $register = CashRegister::create([
            'tenant_id'       => $tenantId,
            'branch_id'       => $data['branch_id'] ?? $request->user()->branches->first()?->id ?? 1,
            'user_id'         => $request->user()->id,
            'opening_balance' => $data['opening_balance'],
            'opened_at'       => now(),
            'notes'           => $data['notes'] ?? null,
        ]);

        return response()->json($register->load(['user', 'branch']), 201);
    }

    public function close(Request $request, int $id): JsonResponse
    {
        $register = CashRegister::where('tenant_id', $request->user()->tenant_id)
            ->whereNull('closed_at')
            ->findOrFail($id);

        $data = $request->validate([
            'closing_balance' => 'required|numeric|min:0',
            'notes'           => 'nullable|string',
        ]);

        $cashPayments = $register->payments()->where('method', 'cash')->sum('amount');
        $expected     = $register->opening_balance + $cashPayments;

        $register->update([
            'closing_balance'  => $data['closing_balance'],
            'expected_balance' => $expected,
            'difference'       => $data['closing_balance'] - $expected,
            'closed_at'        => now(),
            'notes'            => $data['notes'] ?? $register->notes,
        ]);

        return response()->json($register->fresh()->load(['user', 'branch']));
    }
}
