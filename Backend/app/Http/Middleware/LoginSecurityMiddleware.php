<?php

namespace App\Http\Middleware;

use App\Models\AuditLog;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * RF-SA-08/87: Valida el estado del tenant en el login de usuarios tenant,
 * límite de intentos fallidos y bloqueo temporal de cuenta.
 * Este middleware se usa en la ruta POST /auth/login (after validation).
 */
class LoginSecurityMiddleware
{
    private const MAX_ATTEMPTS = 5;
    private const LOCK_MINUTES = 15;

    public function handle(Request $request, Closure $next): Response
    {
        return $next($request);
    }

    public static function checkUser(User $user, Request $request): ?array
    {
        // ¿Cuenta bloqueada?
        if ($user->locked_until && now()->lt($user->locked_until)) {
            $remaining = now()->diffInMinutes($user->locked_until, true);
            return [
                'message' => "Cuenta bloqueada por intentos fallidos. Intenta en {$remaining} minuto(s).",
                'code'    => 'ACCOUNT_LOCKED',
            ];
        }

        // ¿Estado del tenant?
        if ($user->tenant_id && $user->tenant) {
            $status = $user->tenant->status;
            if ($status === 'suspended') {
                return ['message' => 'Tu clínica está suspendida. Contacta a soporte.', 'code' => 'TENANT_SUSPENDED'];
            }
            if ($status === 'cancelled') {
                return ['message' => 'Tu clínica ha sido cancelada.', 'code' => 'TENANT_CANCELLED'];
            }
        }

        return null;
    }

    public static function recordFailedAttempt(User $user, Request $request): void
    {
        $attempts = $user->failed_login_attempts + 1;
        $data = ['failed_login_attempts' => $attempts];

        if ($attempts >= self::MAX_ATTEMPTS) {
            $data['locked_until'] = now()->addMinutes(self::LOCK_MINUTES);
        }

        $user->update($data);

        AuditLog::create([
            'user_id'          => $user->id,
            'tenant_id'        => $user->tenant_id,
            'action'           => 'login_failed',
            'ip_address'       => $request->ip(),
            'user_agent'       => $request->userAgent(),
            'is_security_event'=> true,
            'new_values'       => ['attempts' => $attempts],
        ]);
    }

    public static function clearFailedAttempts(User $user): void
    {
        $user->update(['failed_login_attempts' => 0, 'locked_until' => null]);
    }
}
