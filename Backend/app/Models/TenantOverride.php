<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TenantOverride extends Model
{
    protected $fillable = ['tenant_id', 'type', 'key', 'value', 'expires_at', 'reason', 'created_by'];

    protected $casts = ['expires_at' => 'datetime'];

    public function tenant() { return $this->belongsTo(Tenant::class); }
    public function creator() { return $this->belongsTo(User::class, 'created_by'); }
}
