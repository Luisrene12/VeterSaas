<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TenantDomain extends Model
{
    protected $fillable = [
        'tenant_id', 'host', 'type', 'is_primary', 'status', 'ssl_status',
        'ssl_expires_at', 'verification_token', 'verified_at', 'last_error',
        'disabled_reason', 'disabled_by', 'disabled_at', 'redirect_to_primary', 'last_access_at',
    ];

    protected $casts = [
        'is_primary'          => 'boolean',
        'redirect_to_primary' => 'boolean',
        'ssl_expires_at'      => 'datetime',
        'verified_at'         => 'datetime',
        'disabled_at'         => 'datetime',
        'last_access_at'      => 'datetime',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function disabledByUser()
    {
        return $this->belongsTo(User::class, 'disabled_by');
    }
}
