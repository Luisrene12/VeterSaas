<?php

namespace App\Http\Middleware;

use App\Models\TenantModule;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * RF-SA-77: Bloqueo en la API por módulo.
 * Uso en rutas: ->middleware('module:sales')
 * Responde 403 MODULE_DISABLED si el módulo no está activo para el tenant.
 * Super Admin siempre pasa.
 */
class ModuleMiddleware
{
    public function handle(Request $request, Closure $next, string $module): Response
    {
        $user = $request->user();

        // Super admin siempre puede
        if ($user?->isSuperAdmin()) {
            return $next($request);
        }

        $tenant = $request->get('_tenant') ?? $user?->tenant;

        if (!$tenant) {
            return response()->json(['message' => 'Tenant no encontrado.'], 403);
        }

        if (!$tenant->hasModule($module)) {
            return response()->json([
                'message' => "El módulo '{$module}' no está habilitado para esta clínica.",
                'code'    => 'MODULE_DISABLED',
                'module'  => $module,
            ], 403);
        }

        return $next($request);
    }
}
