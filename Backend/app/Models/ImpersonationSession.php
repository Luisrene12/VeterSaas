<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ImpersonationSession extends Model
{
    protected $table = 'impersonation_sessions';

    protected $fillable = [
        'admin_id','tenant_id','target_user_id','token_id',
        'reason','read_only','started_at','ended_at','ip_address',
    ];

    protected $casts = [
        'read_only'  => 'boolean',
        'started_at' => 'datetime',
        'ended_at'   => 'datetime',
    ];

    public function admin()      { return $this->belongsTo(User::class, 'admin_id'); }
    public function tenant()     { return $this->belongsTo(Tenant::class); }
    public function targetUser() { return $this->belongsTo(User::class, 'target_user_id'); }
}
