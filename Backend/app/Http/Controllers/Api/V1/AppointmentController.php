<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class AppointmentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $query = Appointment::where('tenant_id', $tenantId)
            ->with(['client','pet','veterinarian','appointmentType']);

        if ($from = $request->get('from')) {
            $query->whereDate('scheduled_at', '>=', $from);
        }
        if ($to = $request->get('to')) {
            $query->whereDate('scheduled_at', '<=', $to);
        }
        if ($vetId = $request->get('veterinarian_id')) {
            $query->where('veterinarian_id', $vetId);
        }
        if ($status = $request->get('status')) {
            $query->where('status', $status);
        }
        if ($branchId = $request->get('branch_id')) {
            $query->where('branch_id', $branchId);
        }

        return response()->json($query->orderBy('scheduled_at')->paginate($request->get('per_page', 50)));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'branch_id'           => 'required|exists:branches,id',
            'client_id'           => 'required|exists:clients,id',
            'pet_id'              => 'required|exists:pets,id',
            'veterinarian_id'     => 'nullable|exists:users,id',
            'appointment_type_id' => 'nullable|exists:appointment_types,id',
            'scheduled_at'        => 'required|date|after:now',
            'duration_minutes'    => 'nullable|integer|min:5',
            'notes'               => 'nullable|string',
        ]);

        $data['tenant_id']  = $request->user()->tenant_id;
        $data['created_by'] = $request->user()->id;

        // Check for conflicts
        if (!empty($data['veterinarian_id'])) {
            $start = \Carbon\Carbon::parse($data['scheduled_at']);
            $end   = $start->copy()->addMinutes($data['duration_minutes'] ?? 30);

            $conflict = Appointment::where('veterinarian_id', $data['veterinarian_id'])
                ->where('tenant_id', $data['tenant_id'])
                ->whereNotIn('status', ['cancelled','no_show'])
                ->where('scheduled_at', '<', $end)
                ->whereRaw("DATE_ADD(scheduled_at, INTERVAL duration_minutes MINUTE) > ?", [$start])
                ->exists();

            if ($conflict) {
                return response()->json(['message' => 'El veterinario ya tiene una cita en ese horario.'], 422);
            }
        }

        $appointment = Appointment::create($data);
        return response()->json($appointment->load(['client','pet','veterinarian','appointmentType']), 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $appointment = Appointment::where('tenant_id', $request->user()->tenant_id)
            ->with(['client','pet','veterinarian','appointmentType','consultation'])
            ->findOrFail($id);

        return response()->json($appointment);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $appointment = Appointment::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);

        $data = $request->validate([
            'scheduled_at'    => 'sometimes|date',
            'duration_minutes'=> 'sometimes|integer|min:5',
            'veterinarian_id' => 'nullable|exists:users,id',
            'status'          => 'sometimes|in:scheduled,confirmed,waiting,attending,attended,cancelled,no_show',
            'notes'           => 'nullable|string',
            'cancellation_reason' => 'nullable|string',
        ]);

        if (($data['status'] ?? null) === 'confirmed') {
            $data['confirmed_at'] = now();
        }

        $appointment->update($data);
        return response()->json($appointment->fresh()->load(['client','pet','veterinarian']));
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $appointment = Appointment::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $appointment->delete();
        return response()->json(['message' => 'Cita eliminada.']);
    }

    public function today(Request $request): JsonResponse
    {
        $appointments = Appointment::where('tenant_id', $request->user()->tenant_id)
            ->whereDate('scheduled_at', today())
            ->with(['client','pet','veterinarian','appointmentType'])
            ->orderBy('scheduled_at')
            ->get();

        return response()->json($appointments);
    }
}
