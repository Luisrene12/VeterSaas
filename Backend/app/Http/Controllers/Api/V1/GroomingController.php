<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\GroomingAppointment;
use App\Models\Pet;
use Illuminate\Http\Request;

class GroomingController extends Controller
{
    public function index(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        $q = GroomingAppointment::where('tenant_id', $tenantId)
            ->with(['pet:id,name,species_id', 'client:id,first_name,last_name,phone'])
            ->orderByDesc('scheduled_at');

        if ($request->filled('status')) {
            $q->where('status', $request->status);
        }
        if ($request->filled('service_type')) {
            $q->where('service_type', $request->service_type);
        }
        if ($request->filled('search')) {
            $s = $request->search;
            $q->where(function ($sub) use ($s) {
                $sub->where('service_type', 'like', "%{$s}%")
                    ->orWhere('groomer_name', 'like', "%{$s}%")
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
            'appointment_id' => 'nullable|exists:appointments,id',
            'pet_id'         => 'required|exists:pets,id',
            'groomer_name'   => 'nullable|string|max:120',
            'service_type'   => 'required|string|max:120',
            'scheduled_at'   => 'required|date',
            'status'         => 'sometimes|in:scheduled,in_progress,completed,cancelled',
            'price'          => 'nullable|numeric|min:0',
            'payment_method' => 'sometimes|in:cash,qr,card,transfer',
            'notes'          => 'nullable|string|max:1000',
        ]);

        $pet = Pet::where('tenant_id', $tenantId)->findOrFail($data['pet_id']);
        $clientId = $pet->primaryOwner()?->id ?? $pet->owners()->first()?->id;
        if (!$clientId) {
            return response()->json(['message' => 'La mascota seleccionada no tiene un propietario asignado.'], 422);
        }

        $item = GroomingAppointment::create([
            'tenant_id'    => $tenantId,
            'branch_id'    => $request->user()->branches()->first()?->id,
            'pet_id'       => $pet->id,
            'client_id'    => $clientId,
            'groomer_name' => $data['groomer_name'] ?? null,
            'service_type' => $data['service_type'],
            'scheduled_at' => $data['scheduled_at'],
            'status'         => $data['status'] ?? 'scheduled',
            'price'          => $data['price'] ?? 0,
            'payment_method' => $data['payment_method'] ?? 'cash',
            'notes'          => $data['notes'] ?? null,
        ]);

        if (!empty($data['appointment_id'])) {
            \App\Models\Appointment::where('id', $data['appointment_id'])
                ->where('tenant_id', $tenantId)
                ->update(['status' => 'attended']);
        }

        return response()->json($item->load(['pet', 'client']), 201);
    }

    public function show(Request $request, int $id)
    {
        $item = GroomingAppointment::where('tenant_id', $request->user()->tenant_id)
            ->with(['pet', 'client'])
            ->findOrFail($id);
        return response()->json($item);
    }

    public function update(Request $request, int $id)
    {
        $item = GroomingAppointment::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $data = $request->validate([
            'groomer_name' => 'nullable|string|max:120',
            'service_type' => 'sometimes|string|max:120',
            'scheduled_at' => 'sometimes|date',
            'status'       => 'sometimes|in:scheduled,in_progress,completed,cancelled',
            'price'        => 'nullable|numeric|min:0',
            'notes'        => 'nullable|string|max:1000',
        ]);
        $item->update($data);
        return response()->json($item->fresh(['pet', 'client']));
    }

    public function destroy(Request $request, int $id)
    {
        $item = GroomingAppointment::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $item->delete();
        return response()->json(['message' => 'Cita de peluquería eliminada.']);
    }
}
