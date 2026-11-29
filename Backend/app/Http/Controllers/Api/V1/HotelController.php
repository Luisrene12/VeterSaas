<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\HotelReservation;
use App\Models\Pet;
use Illuminate\Http\Request;

class HotelController extends Controller
{
    public function index(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        $q = HotelReservation::where('tenant_id', $tenantId)
            ->with(['pet:id,name', 'client:id,first_name,last_name,phone'])
            ->orderByDesc('check_in_at');

        if ($request->filled('status')) {
            $q->where('status', $request->status);
        }
        if ($request->filled('search')) {
            $s = $request->search;
            $q->where(function ($sub) use ($s) {
                $sub->where('room_number', 'like', "%{$s}%")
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
            'pet_id'        => 'required|exists:pets,id',
            'room_number'   => 'nullable|string|max:50',
            'check_in_at'   => 'required|date',
            'check_out_at'  => 'required|date|after_or_equal:check_in_at',
            'status'        => 'sometimes|in:reserved,checked_in,checked_out,cancelled',
            'daily_rate'    => 'nullable|numeric|min:0',
            'feeding_notes' => 'nullable|string|max:1000',
            'special_care'  => 'nullable|string|max:1000',
        ]);

        $pet = Pet::where('tenant_id', $tenantId)->findOrFail($data['pet_id']);
        $clientId = $pet->primaryOwner()?->id ?? $pet->owners()->first()?->id;
        if (!$clientId) {
            return response()->json(['message' => 'La mascota seleccionada no tiene un propietario asignado.'], 422);
        }

        $item = HotelReservation::create([
            'tenant_id'     => $tenantId,
            'branch_id'     => $request->user()->branches()->first()?->id,
            'pet_id'        => $pet->id,
            'client_id'     => $clientId,
            'room_number'   => $data['room_number'] ?? null,
            'check_in_at'   => $data['check_in_at'],
            'check_out_at'  => $data['check_out_at'],
            'status'        => $data['status'] ?? 'reserved',
            'daily_rate'    => $data['daily_rate'] ?? 0,
            'feeding_notes' => $data['feeding_notes'] ?? null,
            'special_care'  => $data['special_care'] ?? null,
        ]);

        return response()->json($item->load(['pet', 'client']), 201);
    }

    public function show(Request $request, int $id)
    {
        $item = HotelReservation::where('tenant_id', $request->user()->tenant_id)
            ->with(['pet', 'client'])
            ->findOrFail($id);
        return response()->json($item);
    }

    public function update(Request $request, int $id)
    {
        $item = HotelReservation::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $data = $request->validate([
            'room_number'   => 'nullable|string|max:50',
            'check_in_at'   => 'sometimes|date',
            'check_out_at'  => 'sometimes|date',
            'status'        => 'sometimes|in:reserved,checked_in,checked_out,cancelled',
            'daily_rate'    => 'nullable|numeric|min:0',
            'feeding_notes' => 'nullable|string|max:1000',
            'special_care'  => 'nullable|string|max:1000',
        ]);
        $item->update($data);
        return response()->json($item->fresh(['pet', 'client']));
    }

    public function destroy(Request $request, int $id)
    {
        $item = HotelReservation::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $item->delete();
        return response()->json(['message' => 'Reserva de hotel eliminada.']);
    }
}
