<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class PermissionMiddleware
{
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json(['message' => 'No autenticado.'], 401);
        }

        if ($user->system_role === 'super_admin') {
            return $next($request);
        }

        $permissions = explode('|', $permission);
        foreach ($permissions as $perm) {
            if ($user->hasPermissionTo(trim($perm), 'web')) {
                return $next($request);
            }
        }

        return response()->json([
            'message' => 'No tienes permiso para realizar esta acción.',
        ], 403);
    }
}
