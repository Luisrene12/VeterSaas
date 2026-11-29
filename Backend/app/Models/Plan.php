<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Plan extends Model
{
    protected $fillable = [
        'name','slug','description','price_monthly','price_yearly',
        'max_users','max_branches','max_pets','max_storage_mb','features','is_active',
        'status','sort_order','is_public','color',
    ];

    protected $casts = [
        'features'  => 'array',
        'is_active' => 'boolean',
        'is_public' => 'boolean',
    ];

    public function tenants(): HasMany
    {
        return $this->hasMany(Tenant::class);
    }

    public function prices(): HasMany
    {
        return $this->hasMany(PlanPrice::class);
    }

    public function limits(): HasMany
    {
        return $this->hasMany(PlanLimit::class);
    }

    public function modules(): BelongsToMany
    {
        return $this->belongsToMany(Module::class, 'plan_modules');
    }

    public function getLimit(string $key, ?int $default = null): ?int
    {
        return $this->limits()->where('key', $key)->value('value') ?? $default;
    }

    public function hasFeature(string $feature): bool
    {
        return in_array($feature, $this->features ?? []);
    }
}
