<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Module;
use App\Models\Plan;
use App\Models\PlanLimit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PlanController extends Controller
{
    /* GET /api/admin/plans */
    public function index(): JsonResponse
    {
        $plans = Plan::with(['limits', 'modules', 'prices'])
            ->withCount('tenants')
            ->orderBy('sort_order')
            ->get();

        return response()->json($plans);
    }

    /* POST /api/admin/plans */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'          => 'required|string|max:80',
            'slug'          => 'required|string|unique:plans,slug|alpha_dash',
            'description'   => 'nullable|string',
            'status'        => 'in:active,hidden,archived',
            'is_public'     => 'boolean',
            'sort_order'    => 'integer',
            'color'         => 'nullable|string|max:20',
            'price_monthly' => 'required|numeric|min:0',
            'price_yearly'  => 'nullable|numeric|min:0',
            'max_users'     => 'nullable|integer|min:-1',
            'max_branches'  => 'nullable|integer|min:-1',
            'max_pets'      => 'nullable|integer|min:-1',
            'features'      => 'nullable|array',
            'features.*'    => 'string',
        ]);

        $data['max_users']    = $data['max_users'] ?? -1;
        $data['max_branches'] = $data['max_branches'] ?? 1;
        $data['max_pets']     = $data['max_pets'] ?? -1;
        $data['is_active']    = ($data['status'] ?? 'active') === 'active';

        $plan = Plan::create($data);
        $this->syncPlanLimitsFromColumns($plan);

        return response()->json($plan->load(['limits', 'modules']), 201);
    }

    /* GET /api/admin/plans/{id} */
    public function show(int $id): JsonResponse
    {
        $plan = Plan::with(['limits', 'modules', 'prices'])->withCount('tenants')->findOrFail($id);
        return response()->json($plan);
    }

    /* PUT /api/admin/plans/{id} */
    public function update(Request $request, int $id): JsonResponse
    {
        $plan = Plan::findOrFail($id);
        $data = $request->validate([
            'name'          => 'sometimes|string|max:80',
            'description'   => 'nullable|string',
            'status'        => 'sometimes|in:active,hidden,archived',
            'is_public'     => 'boolean',
            'sort_order'    => 'integer',
            'color'         => 'nullable|string|max:20',
            'price_monthly' => 'sometimes|numeric|min:0',
            'price_yearly'  => 'nullable|numeric|min:0',
            'max_users'     => 'nullable|integer|min:-1',
            'max_branches'  => 'nullable|integer|min:-1',
            'max_pets'      => 'nullable|integer|min:-1',
            'features'      => 'nullable|array',
            'features.*'    => 'string',
        ]);

        if (isset($data['status'])) {
            $data['is_active'] = $data['status'] === 'active';
        }

        $plan->update($data);
        $this->syncPlanLimitsFromColumns($plan);

        return response()->json($plan->fresh(['limits', 'modules', 'prices']));
    }

    /* PUT /api/admin/plans/{id}/limits — RF-SA-48 */
    public function updateLimits(Request $request, int $id): JsonResponse
    {
        $plan = Plan::findOrFail($id);
        $data = $request->validate([
            'limits'            => 'required|array',
            'limits.*.key'      => 'required|string|max:50',
            'limits.*.value'    => 'nullable|integer',
            'limits.*.on_exceed'=> 'in:block,warn,charge',
        ]);

        $columnUpdates = [];
        foreach ($data['limits'] as $limit) {
            PlanLimit::updateOrCreate(
                ['plan_id' => $plan->id, 'key' => $limit['key']],
                ['value' => $limit['value'] ?? null, 'on_exceed' => $limit['on_exceed'] ?? 'block']
            );
            if ($limit['key'] === 'users') {
                $columnUpdates['max_users'] = $limit['value'] ?? -1;
            } elseif ($limit['key'] === 'branches') {
                $columnUpdates['max_branches'] = $limit['value'] ?? -1;
            } elseif ($limit['key'] === 'pets') {
                $columnUpdates['max_pets'] = $limit['value'] ?? -1;
            }
        }
        if (!empty($columnUpdates)) {
            $plan->update($columnUpdates);
        }

        return response()->json($plan->fresh(['limits']));
    }

    private function syncPlanLimitsFromColumns(Plan $plan): void
    {
        $map = [
            'users'    => $plan->max_users,
            'branches' => $plan->max_branches,
            'pets'     => $plan->max_pets,
        ];
        foreach ($map as $key => $val) {
            PlanLimit::updateOrCreate(
                ['plan_id' => $plan->id, 'key' => $key],
                ['value' => ($val !== null && $val >= 0) ? $val : null, 'on_exceed' => 'block']
            );
        }
    }

    /* PUT /api/admin/plans/{id}/modules — RF-SA-49 */
    public function updateModules(Request $request, int $id): JsonResponse
    {
        $plan = Plan::findOrFail($id);
        $data = $request->validate([
            'module_ids' => 'required|array',
            'module_ids.*' => 'integer|exists:modules,id',
        ]);

        $plan->modules()->sync($data['module_ids']);
        return response()->json($plan->fresh(['modules']));
    }

    /* POST /api/admin/plans/{id}/duplicate — RF-SA-53 */
    public function duplicate(int $id): JsonResponse
    {
        $original = Plan::with(['limits', 'modules'])->findOrFail($id);
        $new = $original->replicate();
        $new->name = $original->name . ' (Copia)';
        $new->slug = $original->slug . '-copy-' . time();
        $new->status = 'hidden';
        $new->save();

        foreach ($original->limits as $limit) {
            $new->limits()->create($limit->only(['key', 'value', 'on_exceed']));
        }
        $new->modules()->sync($original->modules->pluck('id'));

        return response()->json($new->load(['limits', 'modules']), 201);
    }

    /* GET /api/admin/modules — catálogo global de módulos */
    public function modules(): JsonResponse
    {
        return response()->json(Module::where('is_active', true)->orderBy('key')->get());
    }
}
