<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SupportTicket extends Model
{
    protected $fillable = [
        'tenant_id','user_id','assigned_to','subject','category',
        'priority','status','first_response_at','resolved_at',
    ];

    protected $casts = [
        'first_response_at' => 'datetime',
        'resolved_at'       => 'datetime',
    ];

    public function tenant()   { return $this->belongsTo(Tenant::class); }
    public function user()     { return $this->belongsTo(User::class); }
    public function agent()    { return $this->belongsTo(User::class, 'assigned_to'); }
    public function messages() { return $this->hasMany(TicketMessage::class); }
}
