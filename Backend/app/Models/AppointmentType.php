<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AppointmentType extends Model
{
    protected $fillable = ['tenant_id','name','color','duration_minutes','is_active'];
    protected $casts = ['is_active' => 'boolean'];
    public function tenant() { return $this->belongsTo(Tenant::class); }
}
