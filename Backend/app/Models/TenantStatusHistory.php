<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TenantStatusHistory extends Model
{
    public $timestamps = false;
    protected $table = 'tenant_status_history';

    protected $fillable = ['tenant_id', 'from_status', 'to_status', 'reason', 'user_id', 'created_at'];

    protected $casts = ['created_at' => 'datetime'];

    public function tenant() { return $this->belongsTo(Tenant::class); }
    public function user()   { return $this->belongsTo(User::class); }
}
