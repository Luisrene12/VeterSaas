<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TenantNote extends Model
{
    protected $fillable = ['tenant_id', 'user_id', 'note'];

    public function tenant() { return $this->belongsTo(Tenant::class); }
    public function user()   { return $this->belongsTo(User::class); }
}
