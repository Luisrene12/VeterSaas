<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DomainHistory extends Model
{
    public $timestamps = false;
    protected $table = 'domain_history';

    protected $fillable = ['tenant_id', 'old_host', 'new_host', 'redirect_until', 'user_id', 'created_at'];

    protected $casts = [
        'redirect_until' => 'datetime',
        'created_at'     => 'datetime',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }
}
