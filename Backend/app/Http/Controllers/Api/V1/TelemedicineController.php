<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Pet;
use App\Models\TelemedicineSession;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class TelemedicineController extends Controller
{
    public function index(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        $q = TelemedicineSession::where('tenant_id', $tenantId)
            ->with(['pet:id,name', 'client:id,first_name,last_name,phone', 'veterinarian:id,name'])
            ->orderByDesc('scheduled_at');

        if ($request->filled('status')) {
            $q->where('status', $request->status);
        }
        if ($request->filled('search')) {
            $s = $request->search;
            $q->where(function ($sub) use ($s) {
                $sub->where('title', 'like', "%{$s}%")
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
            'title'           => 'required|string|max:180',
            'scheduled_at'    => 'required|date',
            'meeting_url'     => 'nullable|string|max:500',
            'status'          => 'sometimes|in:scheduled,in_progress,completed,cancelled',
            'notes'           => 'nullable|string|max:2000',
        ]);

        $pet = Pet::where('tenant_id', $tenantId)->findOrFail($data['pet_id']);
        $clientId = $pet->primaryOwner()?->id ?? $pet->owners()->first()?->id;
        if (!$clientId) {
            return response()->json(['message' => 'La mascota seleccionada no tiene un propietario asignado.'], 422);
        }
        $roomCode = 'vetsaas-' . Str::lower(Str::random(10));

        $item = TelemedicineSession::create([
            'tenant_id'       => $tenantId,
            'pet_id'          => $pet->id,
            'client_id'       => $clientId,
            'veterinarian_id' => $data['veterinarian_id'] ?? $request->user()->id,
            'title'           => $data['title'],
            'scheduled_at'    => $data['scheduled_at'],
            'meeting_url'     => !empty($data['meeting_url']) ? $data['meeting_url'] : "https://meet.jit.si/{$roomCode}",
            'status'          => $data['status'] ?? 'scheduled',
            'notes'           => $data['notes'] ?? null,
        ]);

        return response()->json($item->load(['pet', 'client', 'veterinarian']), 201);
    }

    public function show(Request $request, int $id)
    {
        $item = TelemedicineSession::where('tenant_id', $request->user()->tenant_id)
            ->with(['pet', 'client', 'veterinarian'])
            ->findOrFail($id);
        return response()->json($item);
    }

    public function update(Request $request, int $id)
    {
        $item = TelemedicineSession::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $data = $request->validate([
            'title'        => 'sometimes|string|max:180',
            'scheduled_at' => 'sometimes|date',
            'meeting_url'  => 'nullable|string|max:500',
            'status'       => 'sometimes|in:scheduled,in_progress,completed,cancelled',
            'notes'        => 'nullable|string|max:2000',
        ]);
        $item->update($data);
        return response()->json($item->fresh(['pet', 'client', 'veterinarian']));
    }

    public function destroy(Request $request, int $id)
    {
        $item = TelemedicineSession::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $item->delete();
        return response()->json(['message' => 'Sesión de telemedicina eliminada.']);
    }
}
