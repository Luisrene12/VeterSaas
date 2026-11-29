<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TenantAddon extends Model
{
    protected $fillable = ['tenant_id', 'addon_id', 'quantity', 'starts_at', 'expires_at', 'is_active'];

    protected $casts = [
        'starts_at'  => 'datetime',
        'expires_at' => 'datetime',
        'is_active'  => 'boolean',
    ];

    public function tenant() { return $this->belongsTo(Tenant::class); }
    public function addon()  { return $this->belongsTo(Addon::class); }
}
