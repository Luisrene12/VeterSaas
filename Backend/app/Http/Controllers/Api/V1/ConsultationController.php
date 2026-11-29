<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Consultation;
use App\Models\Pet;
use App\Models\WeightRecord;
use App\Models\Vaccination;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class ConsultationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Consultation::where('tenant_id', $request->user()->tenant_id)
            ->with(['pet','client','veterinarian','prescriptions']);

        if ($petId = $request->get('pet_id')) {
            $query->where('pet_id', $petId);
        }
        if ($vetId = $request->get('veterinarian_id')) {
            $query->where('veterinarian_id', $vetId);
        }
        if ($from = $request->get('from')) {
            $query->whereDate('consultation_date', '>=', $from);
        }
        if ($to = $request->get('to')) {
            $query->whereDate('consultation_date', '<=', $to);
        }

        return response()->json(
            $query->orderByDesc('consultation_date')->paginate($request->get('per_page', 20))
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'pet_id'               => 'required|exists:pets,id',
            'client_id'            => 'required|exists:clients,id',
            'appointment_id'       => 'nullable|exists:appointments,id',
            'consultation_date'    => 'required|date',
            'reason'               => 'required|string',
            'anamnesis'            => 'nullable|string',
            // Physical exam
            'temperature'          => 'nullable|numeric',
            'weight'               => 'nullable|numeric',
            'heart_rate'           => 'nullable|integer',
            'respiratory_rate'     => 'nullable|integer',
            'mucous_membranes'     => 'nullable|string',
            'hydration'            => 'nullable|string',
            'body_condition'       => 'nullable|integer|min:1|max:9',
            'physical_exam_notes'  => 'nullable|string',
            // Diagnosis
            'presumptive_diagnosis'=> 'nullable|string',
            'definitive_diagnosis' => 'nullable|string',
            'diagnosis_id'         => 'nullable|exists:diagnoses_catalog,id',
            'treatment'            => 'nullable|string',
            'internal_notes'       => 'nullable|string',
            'status'               => 'nullable|in:draft,completed',
            // Prescriptions
            'prescriptions'        => 'nullable|array',
            'prescriptions.*.medication_name' => 'required|string',
            'prescriptions.*.dose'            => 'nullable|string',
            'prescriptions.*.frequency'       => 'nullable|string',
            'prescriptions.*.duration'        => 'nullable|string',
            'prescriptions.*.instructions'    => 'nullable|string',
            // Vaccination
            'vaccination'          => 'nullable|array',
            'vaccination.vaccine_name'  => 'required_with:vaccination|string',
            'vaccination.batch_number'  => 'nullable|string',
            'vaccination.applied_date'  => 'nullable|date',
            'vaccination.next_dose_date'=> 'nullable|date',
        ]);

        $data['tenant_id']       = $request->user()->tenant_id;
        $data['branch_id']       = $request->user()->branches->first()?->id ?? 1;
        $data['veterinarian_id'] = $request->user()->id;

        $prescriptionsData = $data['prescriptions'] ?? [];
        $vaccinationData   = $data['vaccination'] ?? null;
        unset($data['prescriptions'], $data['vaccination']);

        $consultation = Consultation::create($data);

        // Create prescriptions
        foreach ($prescriptionsData as $p) {
            $p['tenant_id'] = $data['tenant_id'];
            $consultation->prescriptions()->create($p);
        }

        // Create vaccination record
        if ($vaccinationData) {
            Vaccination::create(array_merge($vaccinationData, [
                'tenant_id'      => $data['tenant_id'],
                'pet_id'         => $data['pet_id'],
                'consultation_id'=> $consultation->id,
                'veterinarian_id'=> $data['veterinarian_id'],
            ]));
        }

        // Update pet's last weight
        if (!empty($data['weight'])) {
            Pet::where('id', $data['pet_id'])->update(['weight' => $data['weight']]);
            WeightRecord::create([
                'pet_id'         => $data['pet_id'],
                'consultation_id'=> $consultation->id,
                'weight'         => $data['weight'],
                'recorded_at'    => now()->toDateString(),
            ]);
        }

        // Mark appointment as attended
        if (!empty($data['appointment_id'])) {
            \App\Models\Appointment::where('id', $data['appointment_id'])
                ->update(['status' => 'attended']);
        }

        return response()->json($consultation->load(['pet','client','veterinarian','prescriptions']), 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $consultation = Consultation::where('tenant_id', $request->user()->tenant_id)
            ->with(['pet.species','pet.breed','client','veterinarian','prescriptions','attachments','surgeryRecord'])
            ->findOrFail($id);

        return response()->json($consultation);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $consultation = Consultation::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);

        // Immutable-ish: only draft status can be fully edited, completed get append-only via notes
        if ($consultation->status === 'completed' && !$request->user()->isSuperAdmin()) {
            $allowed = $request->validate(['internal_notes' => 'nullable|string']);
            $consultation->update($allowed);
            return response()->json($consultation->fresh());
        }

        $data = $request->validate([
            'reason'               => 'sometimes|string',
            'anamnesis'            => 'nullable|string',
            'temperature'          => 'nullable|numeric',
            'weight'               => 'nullable|numeric',
            'heart_rate'           => 'nullable|integer',
            'respiratory_rate'     => 'nullable|integer',
            'mucous_membranes'     => 'nullable|string',
            'hydration'            => 'nullable|string',
            'body_condition'       => 'nullable|integer|min:1|max:9',
            'physical_exam_notes'  => 'nullable|string',
            'presumptive_diagnosis'=> 'nullable|string',
            'definitive_diagnosis' => 'nullable|string',
            'treatment'            => 'nullable|string',
            'internal_notes'       => 'nullable|string',
            'status'               => 'nullable|in:draft,completed',
        ]);

        $consultation->update($data);
        return response()->json($consultation->fresh()->load(['prescriptions']));
    }
}
