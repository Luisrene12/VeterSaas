<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Subscription extends Model
{
    protected $fillable = [
        'tenant_id','plan_id','billing_cycle','amount','currency','status',
        'current_period_start','current_period_end','renews_at','ends_at',
        'auto_renew','grace_days','cancel_at_period_end','cancel_reason','paused_at',
        'payment_gateway','gateway_subscription_id',
    ];

    protected $casts = [
        'current_period_start'  => 'datetime',
        'current_period_end'    => 'datetime',
        'renews_at'             => 'datetime',
        'ends_at'               => 'datetime',
        'paused_at'             => 'datetime',
        'auto_renew'            => 'boolean',
        'cancel_at_period_end'  => 'boolean',
        'grace_days'            => 'integer',
        'amount'                => 'decimal:2',
    ];

    public function tenant(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function plan(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    public function events(): HasMany
    {
        return $this->hasMany(SubscriptionEvent::class)->orderByDesc('created_at');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(SaasPayment::class);
    }

    /** Registrar un evento de suscripción */
    public function logEvent(string $type, array $data = [], ?int $userId = null): void
    {
        SubscriptionEvent::create([
            'subscription_id' => $this->id,
            'tenant_id'       => $this->tenant_id,
            'type'            => $type,
            'data'            => $data,
            'user_id'         => $userId,
            'created_at'      => now(),
        ]);
    }

    /** Monto normalizado a mensual (para MRR) */
    public function monthlyAmount(): float
    {
        return match ($this->billing_cycle) {
            'yearly'     => round((float) $this->amount / 12, 2),
            'semiannual' => round((float) $this->amount / 6, 2),
            'quarterly'  => round((float) $this->amount / 3, 2),
            default      => (float) $this->amount,
        };
    }
}
