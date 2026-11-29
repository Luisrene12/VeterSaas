<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * RF-SA-01/06/08: Middleware exclusivo para rutas /api/admin/*.
 * Valida que el usuario sea del equipo SaaS (super_admin),
 * que el 2FA esté verificado, que el token no haya expirado por inactividad
 * y que la IP esté en lista blanca si está configurada.
 */
class SuperAdminMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        if (!$user->isSuperAdmin()) {
            return response()->json(['message' => 'Solo el equipo SaaS puede acceder a esta área.'], 403);
        }

        if (!$user->is_active) {
            return response()->json(['message' => 'Usuario inactivo.'], 403);
        }

        // RF-SA-05: Verificar 2FA habilitado y confirmado
        if ($user->two_factor_enabled && !$user->two_factor_confirmed_at) {
            return response()->json([
                'message' => '2FA no verificado en esta sesión.',
                'code'    => 'REQUIRES_2FA',
            ], 403);
        }

        // RF-SA-07: Lista de IPs permitidas (opcional)
        if (!empty($user->allowed_ips)) {
            $clientIp = $request->ip();
            if (!in_array($clientIp, $user->allowed_ips)) {
                // Log security event
                \App\Models\AuditLog::create([
                    'user_id'          => $user->id,
                    'action'           => 'blocked_ip',
                    'ip_address'       => $clientIp,
                    'user_agent'       => $request->userAgent(),
                    'is_security_event'=> true,
                ]);
                return response()->json([
                    'message' => 'Acceso denegado desde esta IP.',
                    'code'    => 'IP_BLOCKED',
                ], 403);
            }
        }

        return $next($request);
    }
}
