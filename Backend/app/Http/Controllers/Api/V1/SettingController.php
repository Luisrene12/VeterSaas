<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Tenant;
use App\Models\User;
use App\Models\AppointmentType;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;
use Spatie\Permission\Models\Permission;

class SettingController extends Controller
{
    public function clinic(Request $request): JsonResponse
    {
        $tenant = $request->user()->tenant()->with(['plan', 'modules'])->first();
        return response()->json($tenant);
    }

    public function updateClinic(Request $request): JsonResponse
    {
        $tenant = $request->user()->tenant;
        $data = $request->validate([
            'name'          => 'sometimes|string|max:150',
            'email'         => 'sometimes|email',
            'phone'         => 'nullable|string|max:30',
            'primary_color' => 'nullable|string|max:20',
            'currency'      => 'nullable|string|max:5',
            'timezone'      => 'nullable|string|max:50',
            'tax_info'      => 'nullable|array',
            'settings'      => 'nullable|array',
        ]);

        $tenant->update($data);
        return response()->json($tenant->fresh());
    }

    // --- Branches ---
    public function branches(Request $request): JsonResponse
    {
        return response()->json(
            Branch::where('tenant_id', $request->user()->tenant_id)->orderByDesc('is_main')->orderBy('name')->get()
        );
    }

    public function storeBranch(Request $request): JsonResponse
    {
        $tenant = Tenant::with('plan')->find($request->user()->tenant_id);
        $maxBranches = $tenant?->plan?->max_branches ?? -1;
        if ($maxBranches > 0) {
            $currentBranches = Branch::where('tenant_id', $tenant->id)->count();
            if ($currentBranches >= $maxBranches) {
                return response()->json([
                    'message' => "Tu plan {$tenant->plan->name} permite máximo {$maxBranches} sucursales. Actualiza tu plan para agregar más.",
                ], 422);
            }
        }

        $data = $request->validate([
            'name'    => 'required|string|max:120',
            'address' => 'nullable|string',
            'city'    => 'nullable|string|max:80',
            'phone'   => 'nullable|string|max:30',
            'email'   => 'nullable|email',
            'is_main' => 'boolean',
        ]);
        $data['tenant_id'] = $request->user()->tenant_id;
        return response()->json(Branch::create($data), 201);
    }

    public function updateBranch(Request $request, int $id): JsonResponse
    {
        $branch = Branch::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $data = $request->validate([
            'name'      => 'sometimes|string|max:120',
            'address'   => 'nullable|string',
            'city'      => 'nullable|string|max:80',
            'phone'     => 'nullable|string|max:30',
            'email'     => 'nullable|email',
            'is_active' => 'boolean',
        ]);
        $branch->update($data);
        return response()->json($branch->fresh());
    }

    // --- Staff Users ---
    public function users(Request $request): JsonResponse
    {
        $users = User::where('tenant_id', $request->user()->tenant_id)
            ->with(['roles', 'branches'])
            ->orderBy('name')
            ->get();

        return response()->json($users);
    }

    /**
     * Devuelve info del plan actual del tenant (para mostrar límite de usuarios en el frontend).
     */
    public function planInfo(Request $request): JsonResponse
    {
        $tenant = Tenant::with('plan')->find($request->user()->tenant_id);
        $plan = $tenant?->plan;
        $currentUsers = User::where('tenant_id', $tenant->id)->count();
        $maxUsers = $plan->max_users ?? -1;
        $currentBranches = Branch::where('tenant_id', $tenant->id)->count();
        $maxBranches = $plan->max_branches ?? -1;

        return response()->json([
            'plan_name'        => $plan->name ?? 'Sin plan',
            'max_users'        => $maxUsers,
            'current_users'    => $currentUsers,
            'can_add_user'     => $maxUsers < 0 || $currentUsers < $maxUsers,
            'max_branches'     => $maxBranches,
            'current_branches' => $currentBranches,
            'can_add_branch'   => $maxBranches < 0 || $currentBranches < $maxBranches,
        ]);
    }

    public function storeUser(Request $request): JsonResponse
    {
        // ── Verificar límite de usuarios del plan ──
        $tenant = Tenant::with('plan')->find($request->user()->tenant_id);
        $maxUsers = $tenant?->plan?->max_users ?? -1;
        if ($maxUsers > 0) {
            $currentCount = User::where('tenant_id', $tenant->id)->count();
            if ($currentCount >= $maxUsers) {
                return response()->json([
                    'message' => "Tu plan {$tenant->plan->name} permite máximo {$maxUsers} usuarios. Actualiza tu plan para agregar más.",
                ], 422);
            }
        }

        $data = $request->validate([
            'name'       => 'required|string|max:120',
            'email'      => 'required|email|unique:users,email',
            'password'   => 'required|min:6',
            'phone'      => 'nullable|string|max:30',
            'role'       => 'required|string|exists:roles,name',
            'branch_ids' => 'nullable|array',
        ]);

        $user = User::create([
            'name'        => $data['name'],
            'email'       => $data['email'],
            'password'    => Hash::make($data['password']),
            'phone'       => $data['phone'] ?? null,
            'tenant_id'   => $request->user()->tenant_id,
            'system_role' => 'tenant_user',
            'is_active'   => true,
        ]);

        $user->assignRole($data['role']);
        if (!empty($data['branch_ids'])) {
            $user->branches()->sync($data['branch_ids']);
        } else {
            $mainBranch = Branch::where('tenant_id', $request->user()->tenant_id)->first();
            if ($mainBranch) $user->branches()->sync([$mainBranch->id]);
        }

        return response()->json($user->load(['roles', 'branches']), 201);
    }

    public function updateUser(Request $request, int $id): JsonResponse
    {
        $user = User::where('tenant_id', $request->user()->tenant_id)->findOrFail($id);
        $data = $request->validate([
            'name'       => 'sometimes|string|max:120',
            'phone'      => 'nullable|string|max:30',
            'is_active'  => 'boolean',
            'role'       => 'sometimes|string|exists:roles,name',
            'branch_ids' => 'nullable|array',
        ]);

        $user->update(collect($data)->only(['name', 'phone', 'is_active'])->toArray());
        if (isset($data['role'])) {
            $user->syncRoles([$data['role']]);
        }
        if (isset($data['branch_ids'])) {
            $user->branches()->sync($data['branch_ids']);
        }

        return response()->json($user->fresh()->load(['roles', 'branches']));
    }

    // --- Veterinarians list for selectors ---
    public function veterinarians(Request $request): JsonResponse
    {
        $users = User::where('tenant_id', $request->user()->tenant_id)
            ->where('is_active', true)
            ->with('roles')
            ->orderBy('name')
            ->get();

        return response()->json($users);
    }

    // --- Roles & Permissions ---
    public function roles(): JsonResponse
    {
        return response()->json([
            'roles'       => Role::where('name', '!=', 'super-admin')->with('permissions')->get(),
            'permissions' => Permission::all(),
        ]);
    }

    public function storeRole(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'        => 'required|string|max:60|unique:roles,name',
            'permissions' => 'nullable|array',
        ]);
        $role = Role::create(['name' => $data['name'], 'guard_name' => 'web']);
        if (!empty($data['permissions'])) {
            $role->syncPermissions($data['permissions']);
        }
        return response()->json($role->load('permissions'), 201);
    }

    public function updateRole(Request $request, int $id): JsonResponse
    {
        $role = Role::where('name', '!=', 'super-admin')->findOrFail($id);
        $data = $request->validate([
            'name'        => 'sometimes|string|max:60|unique:roles,name,' . $role->id,
            'permissions' => 'nullable|array',
        ]);
        if (isset($data['name'])) {
            $role->update(['name' => $data['name']]);
        }
        if (isset($data['permissions'])) {
            $role->syncPermissions($data['permissions']);
        }
        return response()->json($role->fresh('permissions'));
    }

    // --- Appointment Types ---
    public function appointmentTypes(Request $request): JsonResponse
    {
        return response()->json(
            AppointmentType::where('tenant_id', $request->user()->tenant_id)->orderBy('name')->get()
        );
    }

    public function storeAppointmentType(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'             => 'required|string|max:80',
            'color'            => 'nullable|string|max:20',
            'duration_minutes' => 'required|integer|min:5|max:480',
        ]);
        $data['tenant_id'] = $request->user()->tenant_id;
        return response()->json(AppointmentType::create($data), 201);
    }
}
