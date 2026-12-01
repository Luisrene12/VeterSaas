<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\WhatsappMessage;
use App\Models\WhatsappSession;
use App\Services\WhatsappGatewayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WhatsappController extends Controller
{
    public function __construct(private readonly WhatsappGatewayService $gateway)
    {
    }

    private function getOrCreateSession(int $tenantId): WhatsappSession
    {
        return WhatsappSession::firstOrCreate(
            ['tenant_id' => $tenantId],
            [
                'session_key' => "tenant_{$tenantId}",
                'status'      => 'disconnected',
            ]
        );
    }

    private function syncSessionState(WhatsappSession $session, array $gw): WhatsappSession
    {
        $status = $gw['status'] ?? 'disconnected';
        $updates = ['status' => $status];

        if ($status === 'connected') {
            $updates['connected_phone'] = $gw['connected_phone'] ?? $session->connected_phone;
            $updates['push_name']       = $gw['push_name'] ?? $session->push_name;
            if (!$session->connected_at) {
                $updates['connected_at'] = now();
            }
            if (!$session->registered_phone && !empty($updates['connected_phone'])) {
                $updates['registered_phone'] = $updates['connected_phone'];
            }
        } elseif ($status === 'disconnected') {
            $updates['connected_phone'] = null;
            $updates['push_name']       = null;
            $updates['connected_at']    = null;
        }

        $session->update($updates);
        return $session->fresh();
    }

    public function sessionStatus(Request $request): JsonResponse
    {
        $session = $this->getOrCreateSession((int) $request->user()->tenant_id);
        $gw = $this->gateway->status($session->session_key);
        $session = $this->syncSessionState($session, $gw);

        return response()->json([
            'session'    => $session,
            'qr'         => $gw['qr'] ?? null,
            'last_error' => $gw['last_error'] ?? null,
        ]);
    }

    public function connectSession(Request $request): JsonResponse
    {
        $data = $request->validate([
            'registered_phone' => 'nullable|string|max:40',
        ]);

        $session = $this->getOrCreateSession((int) $request->user()->tenant_id);

        if (!empty($data['registered_phone'])) {
            $session->update([
                'registered_phone' => $this->gateway->normalizePhone($data['registered_phone']),
            ]);
        }

        $gw = $this->gateway->connect($session->session_key);
        $session = $this->syncSessionState($session, $gw);

        return response()->json([
            'session'    => $session,
            'qr'         => $gw['qr'] ?? null,
            'last_error' => $gw['last_error'] ?? null,
        ]);
    }

    public function disconnectSession(Request $request): JsonResponse
    {
        $session = $this->getOrCreateSession((int) $request->user()->tenant_id);
        $this->gateway->disconnect($session->session_key);

        $session->update([
            'status'          => 'disconnected',
            'connected_phone' => null,
            'push_name'       => null,
            'connected_at'    => null,
        ]);

        return response()->json([
            'session' => $session->fresh(),
            'qr'      => null,
        ]);
    }

    public function index(Request $request): JsonResponse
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

    public function store(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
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
        $normalizedPhone = $this->gateway->normalizePhone($data['phone']);

        if (!$sendNow) {
            $item = WhatsappMessage::create([
                'tenant_id'      => $tenantId,
                'client_id'      => $data['client_id'] ?? null,
                'recipient_name' => $recipientName,
                'phone'          => $normalizedPhone,
                'type'           => $data['type'] ?? 'custom',
                'message'        => $data['message'],
                'status'         => 'pending',
                'scheduled_at'   => $data['scheduled_at'] ?? null,
                'sent_at'        => null,
            ]);

            return response()->json($item->load('client'), 201);
        }

        $session = $this->getOrCreateSession($tenantId);
        $gw = $this->gateway->status($session->session_key);
        $session = $this->syncSessionState($session, $gw);

        if ($session->status !== 'connected') {
            return response()->json([
                'message' => 'WhatsApp no está vinculado. Primero ingresa el número de la clínica y escanea el código QR.',
            ], 422);
        }

        $result = $this->gateway->send($session->session_key, $normalizedPhone, $data['message']);

        $item = WhatsappMessage::create([
            'tenant_id'      => $tenantId,
            'client_id'      => $data['client_id'] ?? null,
            'recipient_name' => $recipientName,
            'phone'          => $result['phone'] ?? $normalizedPhone,
            'type'           => $data['type'] ?? 'custom',
            'message'        => $data['message'],
            'status'         => $result['ok'] ? 'sent' : 'failed',
            'error_message'  => $result['ok'] ? null : ($result['error'] ?? 'Error al enviar mensaje'),
            'scheduled_at'   => $data['scheduled_at'] ?? null,
            'sent_at'        => $result['ok'] ? now() : null,
        ]);

        if (!$result['ok']) {
            return response()->json([
                'message' => $result['error'] ?? 'No se pudo enviar el mensaje por WhatsApp.',
                'item'    => $item->load('client'),
            ], 422);
        }

        return response()->json($item->load('client'), 201);
    }

    public function send(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $item = WhatsappMessage::where('tenant_id', $tenantId)->findOrFail($id);

        $session = $this->getOrCreateSession($tenantId);
        $gw = $this->gateway->status($session->session_key);
        $session = $this->syncSessionState($session, $gw);

        if ($session->status !== 'connected') {
            return response()->json([
                'message' => 'WhatsApp no está vinculado. Primero escanea el código QR.',
            ], 422);
        }

        $result = $this->gateway->send($session->session_key, $item->phone, $item->message);

        if (!$result['ok']) {
            $item->update([
                'status'        => 'failed',
                'error_message' => $result['error'] ?? 'Error al enviar mensaje',
            ]);

            return response()->json([
                'message' => $result['error'] ?? 'No se pudo enviar el mensaje por WhatsApp.',
                'item'    => $item->fresh('client'),
            ], 422);
        }

        $item->update([
            'phone'         => $result['phone'] ?? $item->phone,
            'status'        => 'sent',
            'error_message' => null,
            'sent_at'       => now(),
        ]);

        return response()->json($item->fresh('client'));
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $item = WhatsappMessage::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $item->delete();
        return response()->json(['message' => 'Mensaje eliminado.']);
    }
}
