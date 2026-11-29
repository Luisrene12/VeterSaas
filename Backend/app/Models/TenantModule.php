<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TenantModule extends Model
{
    protected $fillable = ['tenant_id','module','is_active'];
    protected $casts = ['is_active' => 'boolean'];
    public function tenant() { return $this->belongsTo(Tenant::class); }
}
