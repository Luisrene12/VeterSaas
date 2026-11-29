<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Middleware\LoginSecurityMiddleware;
use App\Models\AuditLog;
use App\Models\User;
use App\Services\TotpService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(private TotpService $totp) {}

    /* ─── Login ─────────────────────────────────────────── */
    public function login(Request $request)
    {
        $request->validate([
            'email'    => 'required|email',
            'password' => 'required',
        ]);

        $user = User::where('email', $request->email)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            if ($user) {
                LoginSecurityMiddleware::recordFailedAttempt($user, $request);
            }
            throw ValidationException::withMessages([
                'email' => ['Las credenciales no son correctas.'],
            ]);
        }

        // Verificar bloqueo o estado del tenant (RF-SA-08 / RF-SA-87)
        $block = LoginSecurityMiddleware::checkUser($user, $request);
        if ($block) {
            return response()->json($block, 403);
        }

        if (!$user->is_active) {
            return response()->json(['message' => 'Usuario inactivo.'], 403);
        }

        LoginSecurityMiddleware::clearFailedAttempts($user);
        $user->update(['last_login_at' => now(), 'last_login_ip' => $request->ip()]);

        // RF-SA-05: 2FA obligatorio para Super Admin
        if ($user->isSuperAdmin() && $user->two_factor_enabled) {
            // Emitir token temporal solo para verificar 2FA (sin claim completo)
            $tempToken = $user->createToken('2fa-pending', ['2fa:verify'], now()->addMinutes(10))->plainTextToken;

            AuditLog::create([
                'user_id'          => $user->id,
                'action'           => 'login_2fa_required',
                'ip_address'       => $request->ip(),
                'user_agent'       => $request->userAgent(),
                'is_security_event'=> true,
            ]);

            return response()->json([
                'requires_2fa' => true,
                'temp_token'   => $tempToken,
            ]);
        }

        // RF-SA-06: tokens cortos para Super Admin (8 h), normales para tenants (30 días)
        $expiry = $user->isSuperAdmin() ? now()->addHours(8) : now()->addDays(30);
        $token  = $user->createToken('api-token', ['*'], $expiry)->plainTextToken;

        AuditLog::create([
            'tenant_id'  => $user->tenant_id,
            'user_id'    => $user->id,
            'action'     => 'login',
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
        ]);

        return response()->json([
            'token' => $token,
            'user'  => $this->userResource($user),
        ]);
    }

    /* ─── Verificar código 2FA ───────────────────────────── */
    public function verify2fa(Request $request)
    {
        $request->validate(['code' => 'required|string']);

        $user = $request->user();
        if (!$user) {
            return response()->json(['message' => 'No autenticado.'], 401);
        }

        // Verificar código TOTP
        if (!$this->totp->verifyCode($user->two_factor_secret, $request->code)) {
            // Comprobar códigos de recuperación
            $recovery = json_decode($user->two_factor_recovery_codes ?? '[]', true);
            $code = strtoupper(preg_replace('/\s+/', '', $request->code));
            if (!in_array($code, $recovery)) {
                AuditLog::create([
                    'user_id' => $user->id, 'action' => '2fa_failed',
                    'ip_address' => $request->ip(), 'is_security_event' => true,
                ]);
                return response()->json(['message' => 'Código 2FA incorrecto.'], 422);
            }
            // Invalidar código de recuperación usado
            $remaining = array_values(array_filter($recovery, fn($r) => $r !== $code));
            $user->update(['two_factor_recovery_codes' => json_encode($remaining)]);
        }

        // Revocar token temporal y emitir token completo
        $user->currentAccessToken()->delete();
        $user->update(['two_factor_confirmed_at' => now()]);

        $token = $user->createToken('api-token', ['*'], now()->addHours(8))->plainTextToken;

        AuditLog::create([
            'user_id'          => $user->id,
            'action'           => '2fa_verified',
            'ip_address'       => $request->ip(),
            'user_agent'       => $request->userAgent(),
            'is_security_event'=> true,
        ]);

        return response()->json(['token' => $token, 'user' => $this->userResource($user)]);
    }

    /* ─── Configurar 2FA ────────────────────────────────── */
    public function setup2fa(Request $request)
    {
        $user   = $request->user();
        $secret = $this->totp->generateSecret();
        $uri    = $this->totp->getProvisioningUri($user->email, $secret);

        $user->update(['two_factor_secret' => $secret, 'two_factor_enabled' => false]);

        return response()->json(['secret' => $secret, 'uri' => $uri]);
    }

    public function confirm2fa(Request $request)
    {
        $request->validate(['code' => 'required|string|size:6']);
        $user = $request->user();

        if (!$this->totp->verifyCode($user->two_factor_secret, $request->code)) {
            return response()->json(['message' => 'Código inválido. Verifica tu app autenticadora.'], 422);
        }

        $codes = $this->totp->generateRecoveryCodes();
        $user->update([
            'two_factor_enabled'          => true,
            'two_factor_confirmed_at'     => now(),
            'two_factor_recovery_codes'   => json_encode($codes),
        ]);

        AuditLog::create([
            'user_id' => $user->id, 'action' => '2fa_enabled',
            'ip_address' => $request->ip(), 'is_security_event' => true,
        ]);

        return response()->json(['recovery_codes' => $codes]);
    }

    public function disable2fa(Request $request)
    {
        $request->validate(['password' => 'required']);
        $user = $request->user();

        if (!Hash::check($request->password, $user->password)) {
            return response()->json(['message' => 'Contraseña incorrecta.'], 422);
        }

        $user->update([
            'two_factor_enabled'        => false,
            'two_factor_secret'         => null,
            'two_factor_confirmed_at'   => null,
            'two_factor_recovery_codes' => null,
        ]);

        AuditLog::create([
            'user_id' => $user->id, 'action' => '2fa_disabled',
            'ip_address' => $request->ip(), 'is_security_event' => true,
        ]);

        return response()->json(['message' => '2FA deshabilitado.']);
    }

    /* ─── Logout / Me / Cambio de contraseña ───────────── */
    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();
        return response()->json(['message' => 'Sesión cerrada.']);
    }

    public function me(Request $request)
    {
        $user = $request->user()->load(['tenant', 'branches', 'roles', 'permissions']);
        return response()->json($this->userResource($user));
    }

    public function changePassword(Request $request)
    {
        $request->validate([
            'current_password' => 'required',
            'password'         => 'required|min:8|confirmed',
        ]);

        if (!Hash::check($request->current_password, $request->user()->password)) {
            throw ValidationException::withMessages(['current_password' => ['Contraseña incorrecta.']]);
        }

        $request->user()->update(['password' => Hash::make($request->password)]);

        AuditLog::create([
            'tenant_id'  => $request->user()->tenant_id,
            'user_id'    => $request->user()->id,
            'action'     => 'password_changed',
            'ip_address' => $request->ip(),
            'is_security_event' => true,
        ]);

        return response()->json(['message' => 'Contraseña actualizada.']);
    }

    /* ─── Recurso usuario ───────────────────────────────── */
    private function userResource(User $user): array
    {
        return [
            'id'              => $user->id,
            'name'            => $user->name,
            'email'           => $user->email,
            'phone'           => $user->phone,
            'avatar'          => $user->avatar,
            'system_role'     => $user->system_role,
            'saas_role'       => $user->saas_role,
            'two_factor_enabled' => (bool) $user->two_factor_enabled,
            'tenant_id'       => $user->tenant_id,
            'tenant'          => $user->tenant ? [
                'id'              => $user->tenant->id,
                'name'            => $user->tenant->name,
                'slug'            => $user->tenant->slug,
                'subdomain'       => $user->tenant->subdomain,
                'custom_domain'   => $user->tenant->custom_domain,
                'logo'            => $user->tenant->logo,
                'primary_color'   => $user->tenant->primary_color,
                'currency'        => $user->tenant->currency,
                'timezone'        => $user->tenant->timezone,
                'status'          => $user->tenant->status,
                'maintenance_mode'=> $user->tenant->maintenance_mode,
                'read_only_mode'  => $user->tenant->read_only_mode,
                'modules'         => $user->tenant->modules()->where('is_active', true)->pluck('module'),
            ] : null,
            'roles'       => $user->relationLoaded('roles') ? $user->roles->pluck('name') : [],
            'permissions' => $user->relationLoaded('permissions') ? $user->getAllPermissions()->pluck('name') : [],
            'branches'    => $user->relationLoaded('branches')
                ? $user->branches->map(fn($b) => ['id' => $b->id, 'name' => $b->name])
                : [],
            'locale'      => $user->locale,
        ];
    }
}
