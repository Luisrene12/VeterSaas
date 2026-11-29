<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\WhatsappMessage;
use Illuminate\Http\Request;

class WhatsappController extends Controller
{
    public function index(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        $q = WhatsappMessage::where('tenant_id', $tenantId)
            ->with(['client:id,first_name,last_name,phone'])
            ->orderByDesc('created_at');

        if ($request->filled('status')) {
            $q->where('status', $request->status);
        }
        if ($request->filled('search')) {
            $s = $request->search;
            $q->where(function ($sub) use ($s) {
                $sub->where('recipient_name', 'like', "%{$s}%")
                    ->orWhere('phone', 'like', "%{$s}%")
                    ->orWhere('message', 'like', "%{$s}%");
            });
        }

        return response()->json($q->paginate(20));
    }

    public function store(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        $data = $request->validate([
            'client_id'      => 'nullable|exists:clients,id',
            'recipient_name' => 'nullable|string|max:150',
            'phone'          => 'required|string|max:40',
            'type'           => 'sometimes|in:appointment_reminder,vaccine_reminder,custom',
            'message'        => 'required|string|max:2000',
            'scheduled_at'   => 'nullable|date',
            'send_now'       => 'boolean',
        ]);

        $recipientName = $data['recipient_name'] ?? null;
        if (!empty($data['client_id'])) {
            $client = Client::where('tenant_id', $tenantId)->findOrFail($data['client_id']);
            $recipientName = $recipientName ?: trim("{$client->first_name} {$client->last_name}");
        }

        $sendNow = $request->boolean('send_now', true);

        $item = WhatsappMessage::create([
            'tenant_id'      => $tenantId,
            'client_id'      => $data['client_id'] ?? null,
            'recipient_name' => $recipientName,
            'phone'          => $data['phone'],
            'type'           => $data['type'] ?? 'custom',
            'message'        => $data['message'],
            'status'         => $sendNow ? 'sent' : 'pending',
            'scheduled_at'   => $data['scheduled_at'] ?? null,
            'sent_at'        => $sendNow ? now() : null,
        ]);

        return response()->json($item->load('client'), 201);
    }

    public function send(Request $request, int $id)
    {
        $item = WhatsappMessage::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $item->update(['status' => 'sent', 'sent_at' => now()]);
        return response()->json($item);
    }

    public function destroy(Request $request, int $id)
    {
        $item = WhatsappMessage::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $item->delete();
        return response()->json(['message' => 'Mensaje eliminado.']);
    }
}
