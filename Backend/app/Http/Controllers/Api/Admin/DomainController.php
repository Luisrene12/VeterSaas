<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\TenantDomain;
use App\Models\DomainHistory;
use App\Models\ReservedSlug;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class DomainController extends Controller
{
    private const RESERVED_SLUGS = [
        'admin','api','www','app','mail','soporte','status','docs','static',
        'cdn','assets','uploads','media','dashboard','panel','login','auth',
        'billing','support','help','blog','dev','staging','test','demo',
    ];

    /* GET /api/admin/tenants/{id}/domains */
    public function index(int $tenantId): JsonResponse
    {
        $tenant = Tenant::findOrFail($tenantId);
        return response()->json($tenant->domains()->orderByDesc('is_primary')->get());
    }

    /* POST /api/admin/tenants/{id}/domains — agregar URL */
    public function store(Request $request, int $tenantId): JsonResponse
    {
        $tenant = Tenant::findOrFail($tenantId);
        $data = $request->validate([
            'host'               => 'required|string|max:150|unique:tenant_domains,host',
            'type'               => 'required|in:subdomain,custom',
            'is_primary'         => 'boolean',
            'redirect_to_primary'=> 'boolean',
        ]);

        if ($data['type'] === 'subdomain') {
            $this->validateSlug($data['host']);
        }

        if (!empty($data['is_primary'])) {
            $tenant->domains()->update(['is_primary' => false]);
        }

        $domain = $tenant->domains()->create([
            'host'                => strtolower($data['host']),
            'type'                => $data['type'],
            'is_primary'          => $data['is_primary'] ?? false,
            'status'              => 'active',
            'ssl_status'          => $data['type'] === 'subdomain' ? 'active' : 'pending',
            'verification_token'  => $data['type'] === 'custom' ? Str::random(40) : null,
            'redirect_to_primary' => $data['redirect_to_primary'] ?? false,
        ]);

        $this->invalidateDomainCache($data['host']);
        return response()->json($domain, 201);
    }

    /* PATCH /api/admin/domains/{id}/toggle — RF-SA-33/34 */
    public function toggle(Request $request, int $domainId): JsonResponse
    {
        $domain = TenantDomain::findOrFail($domainId);
        $data = $request->validate([
            'enabled' => 'required|boolean',
            'reason'  => 'required_if:enabled,false|string|max:500',
        ]);

        $newStatus = $data['enabled'] ? 'active' : 'disabled';
        $update    = ['status' => $newStatus];

        if (!$data['enabled']) {
            $update['disabled_reason'] = $data['reason'];
            $update['disabled_by']     = $request->user()->id;
            $update['disabled_at']     = now();
        } else {
            $update['disabled_reason'] = null;
            $update['disabled_by']     = null;
            $update['disabled_at']     = null;
        }

        $domain->update($update);
        $this->invalidateDomainCache($domain->host);

        return response()->json($domain->fresh());
    }

    /* PUT /api/admin/tenants/{id}/slug — RF-SA-36 */
    public function changeSlug(Request $request, int $tenantId): JsonResponse
    {
        $tenant = Tenant::findOrFail($tenantId);
        $data = $request->validate([
            'new_slug'       => ['required','string','min:3','max:40','alpha_dash',
                                 'unique:tenants,slug,'.$tenant->id,
                                 'unique:tenant_domains,host'],
            'redirect_days'  => 'integer|min:0|max:365',
        ]);

        $newSlug = strtolower($data['new_slug']);
        $this->validateSlug($newSlug);

        // Historial de cambio
        $oldHost = $tenant->subdomain . '.vetsaas.com';
        $newHost = $newSlug . '.vetsaas.com';

        DomainHistory::create([
            'tenant_id'      => $tenant->id,
            'old_host'       => $oldHost,
            'new_host'       => $newHost,
            'redirect_until' => now()->addDays($data['redirect_days'] ?? 90),
            'user_id'        => $request->user()->id,
            'created_at'     => now(),
        ]);

        // Actualizar dominio principal
        $tenant->domains()->where('host', $oldHost)->update(['host' => $newHost]);
        $tenant->update(['slug' => $newSlug, 'subdomain' => $newSlug]);

        $this->invalidateDomainCache($oldHost);
        $this->invalidateDomainCache($newHost);

        return response()->json(['tenant' => $tenant->fresh(['domains']), 'old_host' => $oldHost]);
    }

    /* POST /api/admin/domains/{id}/verify */
    public function verify(int $domainId): JsonResponse
    {
        $domain = TenantDomain::findOrFail($domainId);

        // En un sistema real esto dispararía un Job en la cola
        $domain->update(['status' => 'verifying']);

        return response()->json([
            'message'            => 'Verificación iniciada. Se revisará el DNS en los próximos minutos.',
            'verification_token' => $domain->verification_token,
            'instructions'       => [
                'cname' => "Agrega un registro CNAME: {$domain->host} → vetsaas.com",
                'txt'   => "Agrega un registro TXT: _vetsaas-verify.{$domain->host} → {$domain->verification_token}",
            ],
        ]);
    }

    /* GET /api/admin/domains — panel global RF-SA-41 */
    public function globalList(Request $request): JsonResponse
    {
        $query = TenantDomain::with(['tenant:id,name,status'])
            ->when($request->status, fn($q, $s) => $q->where('status', $s))
            ->when($request->type,   fn($q, $t) => $q->where('type', $t))
            ->orderByDesc('last_access_at');

        return response()->json($query->paginate(50));
    }

    private function validateSlug(string $slug): void
    {
        $isReserved = in_array(strtolower($slug), self::RESERVED_SLUGS)
            || ReservedSlug::where('slug', strtolower($slug))->exists();

        if ($isReserved) {
            abort(422, "El slug '{$slug}' está reservado y no puede usarse.");
        }
    }

    private function invalidateDomainCache(string $host): void
    {
        Cache::forget("tenant_domain:{$host}");
    }
}
