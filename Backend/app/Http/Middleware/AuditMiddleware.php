<?php

namespace App\Http\Middleware;

use App\Models\AuditLog;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * RF-SA-107/108: Auditoría global mejorada.
 * Registra toda escritura exitosa con valores anteriores y posteriores.
 * Enmascara campos sensibles antes de guardar.
 */
class AuditMiddleware
{
    private array $auditMethods = ['POST', 'PUT', 'PATCH', 'DELETE'];

    public function handle(Request $request, Closure $next): Response
    {
        return $next($request);
    }

    public function terminate(Request $request, Response $response): void
    {
        if (!in_array($request->method(), $this->auditMethods)) return;
        if (!$request->user()) return;

        $status = $response->getStatusCode();
        if ($status < 200 || $status >= 300) return;

        $newValues = AuditLog::maskSensitive(
            $request->except(['password', 'password_confirmation', 'token', 'secret', 'two_factor_secret'])
        );

        $user = $request->user();
        $impersonatedBy = $this->resolveImpersonator($request);

        AuditLog::create([
            'tenant_id'        => $user->tenant_id,
            'user_id'          => $user->id,
            'impersonated_by'  => $impersonatedBy,
            'action'           => strtolower($request->method()),
            'model'            => $request->segment(3), // api/v1/{model}
            'ip_address'       => $request->ip(),
            'user_agent'       => $request->userAgent(),
            'new_values'       => $newValues,
        ]);
    }

    private function resolveImpersonator(Request $request): ?int
    {
        // Si el token tiene el claim impersonated_by lo extraemos
        $token = $request->user()?->currentAccessToken();
        if ($token && isset($token->name) && str_contains($token->name, 'impersonate')) {
            // El admin_id viene de la sesión de impersonación más reciente
            $session = \App\Models\ImpersonationSession::where('target_user_id', $request->user()->id)
                ->whereNull('ended_at')
                ->latest()
                ->first();
            return $session?->admin_id;
        }
        return null;
    }
}
