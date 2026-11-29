<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TicketMessage extends Model
{
    protected $fillable = ['support_ticket_id', 'user_id', 'body', 'is_internal', 'attachments'];

    protected $casts = [
        'is_internal'  => 'boolean',
        'attachments'  => 'array',
    ];

    public function ticket() { return $this->belongsTo(SupportTicket::class, 'support_ticket_id'); }
    public function user()   { return $this->belongsTo(User::class); }
}
