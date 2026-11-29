<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Tenant extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'uuid','name','business_name','trade_name','tax_id',
        'slug','subdomain','custom_domain','email','phone','address',
        'logo','primary_color','country','currency','timezone','locale',
        'tax_info','settings','status','trial_ends_at','plan_id',
        'suspended_at','cancelled_at','maintenance_mode','maintenance_message',
        'read_only_mode','read_only_message','tags','grace_days',
    ];

    protected $casts = [
        'tax_info'          => 'array',
        'settings'          => 'array',
        'tags'              => 'array',
        'trial_ends_at'     => 'datetime',
        'suspended_at'      => 'datetime',
        'cancelled_at'      => 'datetime',
        'maintenance_mode'  => 'boolean',
        'read_only_mode'    => 'boolean',
        'grace_days'        => 'integer',
    ];

    /* ── Relaciones ── */

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    public function branches(): HasMany
    {
        return $this->hasMany(Branch::class);
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class)->orderByDesc('created_at');
    }

    public function activeSubscription()
    {
        return $this->subscriptions()->whereIn('status', ['active', 'past_due', 'trialing'])->latest()->first();
    }

    public function modules(): HasMany
    {
        return $this->hasMany(TenantModule::class);
    }

    public function domains(): HasMany
    {
        return $this->hasMany(TenantDomain::class);
    }

    public function statusHistory(): HasMany
    {
        return $this->hasMany(TenantStatusHistory::class)->orderByDesc('created_at');
    }

    public function notes(): HasMany
    {
        return $this->hasMany(TenantNote::class)->orderByDesc('created_at');
    }

    public function overrides(): HasMany
    {
        return $this->hasMany(TenantOverride::class);
    }

    public function saasPayments(): HasMany
    {
        return $this->hasMany(SaasPayment::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(SaasInvoice::class);
    }

    public function tickets(): HasMany
    {
        return $this->hasMany(SupportTicket::class);
    }

    /* ── Helpers ── */

    public function hasModule(string $module): bool
    {
        return $this->modules()->where('module', $module)->where('is_active', true)->exists();
    }

    public function getSetting(string $key, mixed $default = null): mixed
    {
        return data_get($this->settings, $key, $default);
    }

    /** Cambio de estado con auditoría */
    public function transitionTo(string $newStatus, ?string $reason = null, ?int $userId = null): void
    {
        $old = $this->status;
        TenantStatusHistory::create([
            'tenant_id'   => $this->id,
            'from_status' => $old,
            'to_status'   => $newStatus,
            'reason'      => $reason,
            'user_id'     => $userId,
            'created_at'  => now(),
        ]);
        $extra = match ($newStatus) {
            'suspended' => ['suspended_at' => now()],
            'cancelled' => ['cancelled_at' => now()],
            default     => [],
        };
        $this->update(array_merge(['status' => $newStatus], $extra));
    }
}
