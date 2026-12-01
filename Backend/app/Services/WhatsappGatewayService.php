<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;

class WhatsappGatewayService
{
    private function client(): PendingRequest
    {
        $url = rtrim((string) config('services.whatsapp.url'), '/');
        $secret = (string) config('services.whatsapp.secret');

        $req = Http::baseUrl($url)->timeout(12)->acceptJson();
        if ($secret !== '') {
            $req = $req->withHeaders(['X-Gateway-Secret' => $secret]);
        }

        return $req;
    }

    /**
     * Normaliza un teléfono al formato internacional de Bolivia (591 + 8 dígitos).
     */
    public function normalizePhone(string $rawPhone): string
    {
        $digits = preg_replace('/\D+/', '', $rawPhone) ?? '';
        if (str_starts_with($digits, '00')) {
            $digits = substr($digits, 2);
        }
        if (strlen($digits) === 8) {
            return '591' . $digits;
        }
        return $digits;
    }

    public function status(string $sessionKey): array
    {
        try {
            $res = $this->client()->get("/sessions/{$sessionKey}/status");
            if ($res->successful()) {
                return $res->json() ?? [];
            }
            return ['status' => 'disconnected', 'last_error' => $res->json('message') ?? 'Gateway error'];
        } catch (\Throwable $e) {
            return ['status' => 'disconnected', 'last_error' => 'Servicio WhatsApp no disponible: ' . $e->getMessage()];
        }
    }

    public function connect(string $sessionKey): array
    {
        try {
            $res = $this->client()->post("/sessions/{$sessionKey}/connect");
            if ($res->successful()) {
                return $res->json() ?? [];
            }
            return ['status' => 'disconnected', 'last_error' => $res->json('message') ?? 'No se pudo iniciar sesión QR'];
        } catch (\Throwable $e) {
            return ['status' => 'disconnected', 'last_error' => 'Servicio WhatsApp no disponible: ' . $e->getMessage()];
        }
    }

    public function disconnect(string $sessionKey): array
    {
        try {
            $res = $this->client()->post("/sessions/{$sessionKey}/disconnect");
            if ($res->successful()) {
                return $res->json() ?? [];
            }
            return ['status' => 'disconnected', 'last_error' => $res->json('message') ?? 'Error al desconectar'];
        } catch (\Throwable $e) {
            return ['status' => 'disconnected', 'last_error' => $e->getMessage()];
        }
    }

    public function send(string $sessionKey, string $phone, string $message): array
    {
        $normalized = $this->normalizePhone($phone);
        try {
            $res = $this->client()->post("/sessions/{$sessionKey}/send", [
                'phone'   => $normalized,
                'message' => $message,
            ]);

            if ($res->successful()) {
                return [
                    'ok'         => true,
                    'phone'      => $res->json('phone') ?? $normalized,
                    'message_id' => $res->json('message_id'),
                ];
            }

            return [
                'ok'    => false,
                'phone' => $normalized,
                'error' => $res->json('message') ?? 'Error enviando mensaje por WhatsApp.',
            ];
        } catch (\Throwable $e) {
            return [
                'ok'    => false,
                'phone' => $normalized,
                'error' => 'Servicio WhatsApp no disponible: ' . $e->getMessage(),
            ];
        }
    }
}
