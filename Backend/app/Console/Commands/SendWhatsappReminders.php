<?php

namespace App\Console\Commands;

use App\Models\Appointment;
use App\Models\Tenant;
use App\Models\Vaccination;
use App\Models\WhatsappMessage;
use App\Models\WhatsappSession;
use App\Services\WhatsappGatewayService;
use Illuminate\Console\Command;

class SendWhatsappReminders extends Command
{
    protected $signature = 'whatsapp:send-reminders';
    protected $description = 'Envía recordatorios automáticos de citas y vacunas por WhatsApp usando la sesión vinculada de cada clínica';

    public function handle(WhatsappGatewayService $gateway): int
    {
        $sessions = WhatsappSession::where('status', 'connected')->get();
        if ($sessions->isEmpty()) {
            $this->info('No hay clínicas con sesión WhatsApp conectada.');
            return self::SUCCESS;
        }

        foreach ($sessions as $session) {
            $tenant = Tenant::find($session->tenant_id);
            if (!$tenant || $tenant->status !== 'active' || !$tenant->hasModule('whatsapp')) {
                continue;
            }

            $gw = $gateway->status($session->session_key);
            if (($gw['status'] ?? 'disconnected') !== 'connected') {
                $session->update(['status' => $gw['status'] ?? 'disconnected']);
                continue;
            }

            // 1. Citas de mañana pendientes de recordatorio
            $appointments = Appointment::where('tenant_id', $tenant->id)
                ->where('reminder_sent', false)
                ->whereIn('status', ['scheduled', 'confirmed', 'waiting'])
                ->whereBetween('scheduled_at', [now()->addDay()->startOfDay(), now()->addDay()->endOfDay()])
                ->with(['client', 'pet'])
                ->get();

            foreach ($appointments as $apt) {
                $phone = $apt->client?->whatsapp ?: $apt->client?->phone;
                if (!$phone) continue;

                $clientName = trim(($apt->client->first_name ?? '') . ' ' . ($apt->client->last_name ?? ''));
                $petName = $apt->pet?->name ?? 'su mascota';
                $hora = $apt->scheduled_at->format('d/m/Y H:i');
                $msg = "Hola {$clientName}, le recordamos su cita en {$tenant->name} para {$petName} el {$hora}. ¡Le esperamos!";

                $res = $gateway->send($session->session_key, $phone, $msg);

                WhatsappMessage::create([
                    'tenant_id'      => $tenant->id,
                    'client_id'      => $apt->client_id,
                    'recipient_name' => $clientName,
                    'phone'          => $res['phone'] ?? $phone,
                    'type'           => 'appointment_reminder',
                    'message'        => $msg,
                    'status'         => $res['ok'] ? 'sent' : 'failed',
                    'error_message'  => $res['ok'] ? null : ($res['error'] ?? null),
                    'sent_at'        => $res['ok'] ? now() : null,
                ]);

                if ($res['ok']) {
                    $apt->update(['reminder_sent' => true]);
                }
                sleep(3);
            }

            // 2. Vacunas próximas (próximos 3 días)
            $vaccinations = Vaccination::where('tenant_id', $tenant->id)
                ->where('reminder_sent', false)
                ->whereNotNull('next_dose_date')
                ->whereBetween('next_dose_date', [now()->startOfDay(), now()->addDays(3)->endOfDay()])
                ->with(['pet.owners'])
                ->get();

            foreach ($vaccinations as $vac) {
                $owner = $vac->pet?->primaryOwner() ?? $vac->pet?->owners?->first();
                $phone = $owner?->whatsapp ?: $owner?->phone;
                if (!$owner || !$phone) continue;

                $clientName = trim(($owner->first_name ?? '') . ' ' . ($owner->last_name ?? ''));
                $petName = $vac->pet?->name ?? 'su mascota';
                $fecha = $vac->next_dose_date->format('d/m/Y');
                $msg = "Hola {$clientName}, {$tenant->name} le recuerda que {$petName} tiene próxima su vacuna ({$vac->vaccine_name}) el {$fecha}.";

                $res = $gateway->send($session->session_key, $phone, $msg);

                WhatsappMessage::create([
                    'tenant_id'      => $tenant->id,
                    'client_id'      => $owner->id,
                    'recipient_name' => $clientName,
                    'phone'          => $res['phone'] ?? $phone,
                    'type'           => 'vaccine_reminder',
                    'message'        => $msg,
                    'status'         => $res['ok'] ? 'sent' : 'failed',
                    'error_message'  => $res['ok'] ? null : ($res['error'] ?? null),
                    'sent_at'        => $res['ok'] ? now() : null,
                ]);

                if ($res['ok']) {
                    $vac->update(['reminder_sent' => true]);
                }
                sleep(3);
            }
        }

        return self::SUCCESS;
    }
}
