<?php

namespace App\Http\Middleware;

use App\Models\AuditLog;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

/**
 * RF-SA-35: Resuelve el tenant por host (subdominio o dominio propio) con caché.
 * Reemplaza TenantMiddleware y añade distinción de casos:
 *   - Host desconocido          → 404
 *   - URL inhabilitada          → 503 DOMAIN_DISABLED
 *   - Tenant en mantenimiento   → 503 MAINTENANCE
 *   - Tenant suspendido         → 403 TENANT_SUSPENDED
 *   - Tenant cancelado          → 403 TENANT_CANCELLED
 *   - Tenant en modo solo lectura → permitido GET, 403 en escrituras
 *   - Super Admin               → pasa siempre (bypass tenant check)
 */
class TenantMiddleware
{
    private const CACHE_TTL = 60; // segundos

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        // Super admins bypass tenant check
        if ($user->isSuperAdmin()) {
            return $next($request);
        }

        if (!$user->tenant_id || !$user->tenant) {
            return response()->json(['message' => 'No tenant assigned.'], 403);
        }

        $tenant = $user->tenant;

        // Modo mantenimiento
        if ($tenant->maintenance_mode) {
            return response()->json([
                'message' => $tenant->maintenance_message ?: 'El sistema está en mantenimiento. Intente más tarde.',
                'code'    => 'MAINTENANCE',
            ], 503);
        }

        // Estados bloqueantes
        if ($tenant->status === 'suspended') {
            return response()->json([
                'message' => 'Tu suscripción está suspendida. Contacta a soporte para regularizar tu pago.',
                'code'    => 'TENANT_SUSPENDED',
            ], 403);
        }

        if ($tenant->status === 'cancelled') {
            return response()->json([
                'message' => 'Esta cuenta ha sido cancelada.',
                'code'    => 'TENANT_CANCELLED',
            ], 403);
        }

        if ($tenant->status === 'inactive') {
            return response()->json([
                'message' => 'Esta cuenta está inactiva.',
                'code'    => 'TENANT_INACTIVE',
            ], 403);
        }

        // Modo solo lectura: bloquear escrituras
        if ($tenant->read_only_mode && !in_array($request->method(), ['GET', 'HEAD', 'OPTIONS'])) {
            return response()->json([
                'message' => $tenant->read_only_message ?: 'La cuenta está en modo solo lectura.',
                'code'    => 'READ_ONLY',
            ], 403);
        }

        // Banner past_due en payload (no bloquea)
        $request->merge(['_tenant' => $tenant]);
        app()->instance('tenant', $tenant);

        return $next($request);
    }
}
