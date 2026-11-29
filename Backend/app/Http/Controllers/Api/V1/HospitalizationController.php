<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Hospitalization;
use App\Models\Pet;
use Illuminate\Http\Request;

class HospitalizationController extends Controller
{
    public function index(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        $q = Hospitalization::where('tenant_id', $tenantId)
            ->with(['pet:id,name', 'client:id,first_name,last_name,phone', 'veterinarian:id,name'])
            ->orderByDesc('admitted_at');

        if ($request->filled('status')) {
            $q->where('status', $request->status);
        }
        if ($request->filled('search')) {
            $s = $request->search;
            $q->where(function ($sub) use ($s) {
                $sub->where('reason', 'like', "%{$s}%")
                    ->orWhereHas('pet', fn($p) => $p->where('name', 'like', "%{$s}%"))
                    ->orWhereHas('client', fn($c) => $c->where('first_name', 'like', "%{$s}%")->orWhere('last_name', 'like', "%{$s}%"));
            });
        }

        return response()->json($q->paginate(20));
    }

    public function store(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        $data = $request->validate([
            'pet_id'          => 'required|exists:pets,id',
            'veterinarian_id' => 'nullable|exists:users,id',
            'admitted_at'     => 'nullable|date',
            'status'          => 'sometimes|in:active,discharged',
            'reason'          => 'required|string|max:255',
            'admission_notes' => 'nullable|string|max:2000',
        ]);

        $pet = Pet::where('tenant_id', $tenantId)->findOrFail($data['pet_id']);
        $clientId = $pet->primaryOwner()?->id ?? $pet->owners()->first()?->id;
        if (!$clientId) {
            return response()->json(['message' => 'La mascota seleccionada no tiene un propietario asignado.'], 422);
        }
        $branchId = $request->user()->branches()->first()?->id
            ?? Branch::where('tenant_id', $tenantId)->value('id');

        $item = Hospitalization::create([
            'tenant_id'       => $tenantId,
            'branch_id'       => $branchId,
            'pet_id'          => $pet->id,
            'client_id'       => $clientId,
            'veterinarian_id' => $data['veterinarian_id'] ?? $request->user()->id,
            'admitted_at'     => $data['admitted_at'] ?? now(),
            'status'          => $data['status'] ?? 'active',
            'reason'          => $data['reason'],
            'admission_notes' => $data['admission_notes'] ?? null,
        ]);

        return response()->json($item->load(['pet', 'client', 'veterinarian']), 201);
    }

    public function show(Request $request, int $id)
    {
        $item = Hospitalization::where('tenant_id', $request->user()->tenant_id)
            ->with(['pet', 'client', 'veterinarian'])
            ->findOrFail($id);
        return response()->json($item);
    }

    public function update(Request $request, int $id)
    {
        $item = Hospitalization::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $data = $request->validate([
            'status'          => 'sometimes|in:active,discharged',
            'reason'          => 'sometimes|string|max:255',
            'admission_notes' => 'nullable|string|max:2000',
            'discharge_notes' => 'nullable|string|max:2000',
            'discharged_at'   => 'nullable|date',
        ]);
        if (($data['status'] ?? null) === 'discharged' && empty($data['discharged_at']) && !$item->discharged_at) {
            $data['discharged_at'] = now();
        }
        $item->update($data);
        return response()->json($item->fresh(['pet', 'client', 'veterinarian']));
    }

    public function destroy(Request $request, int $id)
    {
        $item = Hospitalization::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $item->delete();
        return response()->json(['message' => 'Registro de hospitalización eliminado.']);
    }
}
