<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Client;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class ClientController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $query = Client::where('tenant_id', $tenantId)
            ->with(['pets', 'contacts'])
            ->withCount('pets');

        if ($search = $request->get('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('first_name', 'like', "%{$search}%")
                  ->orWhere('last_name',  'like', "%{$search}%")
                  ->orWhere('document_number', 'like', "%{$search}%")
                  ->orWhere('phone', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->get('with_debt')) {
            $query->where('balance', '<', 0);
        }

        return response()->json(
            $query->orderBy('first_name')->paginate($request->get('per_page', 20))
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'first_name'      => 'required|string|max:100',
            'last_name'       => 'required|string|max:100',
            'document_type'   => 'nullable|in:CI,NIT,PASSPORT,OTHER',
            'document_number' => 'nullable|string|max:50',
            'email'           => 'nullable|email',
            'phone'           => 'nullable|string|max:20',
            'whatsapp'        => 'nullable|string|max:20',
            'address'         => 'nullable|string',
            'notes'           => 'nullable|string',
            'data_consent'    => 'nullable|boolean',
        ]);

        $data['tenant_id'] = $request->user()->tenant_id;
        if ($data['data_consent'] ?? false) {
            $data['data_consent_at'] = now();
        }

        $client = Client::create($data);
        return response()->json($client->load('contacts'), 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $client = Client::where('tenant_id', $request->user()->tenant_id)
            ->with(['pets.species', 'pets.breed', 'contacts', 'sales'])
            ->withCount('pets')
            ->findOrFail($id);

        return response()->json($client);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $client = Client::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);

        $data = $request->validate([
            'first_name'      => 'sometimes|string|max:100',
            'last_name'       => 'sometimes|string|max:100',
            'document_type'   => 'nullable|in:CI,NIT,PASSPORT,OTHER',
            'document_number' => 'nullable|string|max:50',
            'email'           => 'nullable|email',
            'phone'           => 'nullable|string|max:20',
            'whatsapp'        => 'nullable|string|max:20',
            'address'         => 'nullable|string',
            'notes'           => 'nullable|string',
            'is_active'       => 'nullable|boolean',
        ]);

        $client->update($data);
        return response()->json($client->fresh());
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $client = Client::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $client->delete();
        return response()->json(['message' => 'Cliente eliminado.']);
    }

    public function pets(Request $request, int $id): JsonResponse
    {
        $client = Client::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        return response()->json($client->pets()->with(['species','breed'])->get());
    }

    public function storeContact(Request $request, int $id): JsonResponse
    {
        $client = Client::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $data = $request->validate([
            'name'         => 'required|string|max:100',
            'relationship' => 'nullable|string|max:60',
            'phone'        => 'required|string|max:30',
            'email'        => 'nullable|email',
            'is_emergency' => 'boolean',
        ]);
        $contact = $client->contacts()->create($data);
        return response()->json($contact, 201);
    }

    public function deleteContact(Request $request, int $id, int $contactId): JsonResponse
    {
        $client = Client::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $client->contacts()->where('id', $contactId)->delete();
        return response()->json(['message' => 'Contacto eliminado.']);
    }
}
