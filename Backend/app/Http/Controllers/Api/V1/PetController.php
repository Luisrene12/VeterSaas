<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Pet;
use App\Models\PetOwner;
use App\Models\WeightRecord;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class PetController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $query = Pet::where('tenant_id', $tenantId)
            ->with(['species', 'breed', 'owners'])
            ->withCount('consultations');

        if ($search = $request->get('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('microchip', 'like', "%{$search}%")
                  ->orWhereHas('owners', fn($o) => $o->where('first_name','like',"%{$search}%")
                                                      ->orWhere('last_name','like',"%{$search}%"));
            });
        }

        if ($species = $request->get('species_id')) {
            $query->where('species_id', $species);
        }
        if ($status = $request->get('status')) {
            $query->where('status', $status);
        }

        return response()->json($query->orderBy('name')->paginate($request->get('per_page', 20)));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'species_id'        => 'required|exists:species,id',
            'breed_id'          => 'nullable|exists:breeds,id',
            'name'              => 'required|string|max:100',
            'sex'               => 'required|in:male,female,unknown',
            'birth_date'        => 'nullable|date',
            'color'             => 'nullable|string|max:100',
            'markings'          => 'nullable|string',
            'weight'            => 'nullable|numeric|min:0',
            'microchip'         => 'nullable|string|max:100',
            'is_neutered'       => 'nullable|boolean',
            'allergies'         => 'nullable|string',
            'chronic_conditions'=> 'nullable|string',
            'owner_id'          => 'required|exists:clients,id', // primary owner
        ]);

        $data['tenant_id'] = $request->user()->tenant_id;
        $ownerId = $data['owner_id'];
        unset($data['owner_id']);

        $pet = Pet::create($data);

        // Attach primary owner
        $pet->owners()->attach($ownerId, ['is_primary' => true]);

        // Record initial weight
        if (!empty($data['weight'])) {
            WeightRecord::create([
                'pet_id'      => $pet->id,
                'weight'      => $data['weight'],
                'recorded_at' => now()->toDateString(),
            ]);
        }

        return response()->json($pet->load(['species','breed','owners']), 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $pet = Pet::where('tenant_id', $request->user()->tenant_id)
            ->with(['species','breed','owners','vaccinations','weightRecords'])
            ->findOrFail($id);

        return response()->json(array_merge($pet->toArray(), ['age' => $pet->age]));
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $pet = Pet::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);

        $data = $request->validate([
            'name'              => 'sometimes|string|max:100',
            'sex'               => 'sometimes|in:male,female,unknown',
            'birth_date'        => 'nullable|date',
            'color'             => 'nullable|string',
            'markings'          => 'nullable|string',
            'weight'            => 'nullable|numeric|min:0',
            'microchip'         => 'nullable|string',
            'is_neutered'       => 'nullable|boolean',
            'allergies'         => 'nullable|string',
            'chronic_conditions'=> 'nullable|string',
            'status'            => 'nullable|in:active,deceased,transferred',
            'deceased_date'     => 'nullable|date',
            'deceased_cause'    => 'nullable|string',
        ]);

        // Auto-record weight change
        if (isset($data['weight']) && $data['weight'] != $pet->weight) {
            WeightRecord::create([
                'pet_id'      => $pet->id,
                'weight'      => $data['weight'],
                'recorded_at' => now()->toDateString(),
            ]);
        }

        $pet->update($data);
        return response()->json($pet->fresh()->load(['species','breed','owners']));
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $pet = Pet::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $pet->delete();
        return response()->json(['message' => 'Mascota eliminada.']);
    }

    public function medicalHistory(Request $request, int $id): JsonResponse
    {
        $pet = Pet::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);

        $consultations = $pet->consultations()
            ->with(['veterinarian','prescriptions','attachments','surgeryRecord'])
            ->orderByDesc('consultation_date')
            ->paginate(10);

        return response()->json($consultations);
    }

    public function weightHistory(Request $request, int $id): JsonResponse
    {
        $pet = Pet::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        return response()->json($pet->weightRecords()->orderBy('recorded_at')->get());
    }

    public function vaccinations(Request $request, int $id): JsonResponse
    {
        $pet = Pet::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        return response()->json($pet->vaccinations()->with('veterinarian')->orderByDesc('applied_date')->get());
    }

    public function storeVaccination(Request $request, int $id): JsonResponse
    {
        $pet = Pet::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $data = $request->validate([
            'vaccine_name'   => 'required|string|max:120',
            'batch_number'   => 'nullable|string|max:60',
            'manufacturer'   => 'nullable|string|max:100',
            'applied_date'   => 'required|date',
            'next_dose_date' => 'nullable|date',
            'notes'          => 'nullable|string',
        ]);
        $data['tenant_id']       = $request->user()->tenant_id;
        $data['pet_id']          = $pet->id;
        $data['veterinarian_id'] = $request->user()->id;

        $vac = \App\Models\Vaccination::create($data);
        return response()->json($vac->load('veterinarian'), 201);
    }
}
