<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WhatsappMessage extends Model
{
    protected $fillable = [
        'tenant_id', 'client_id', 'recipient_name', 'phone',
        'type', 'message', 'status', 'error_message', 'scheduled_at', 'sent_at',
    ];

    protected $casts = [
        'scheduled_at' => 'datetime',
        'sent_at'      => 'datetime',
    ];

    public function client(): BelongsTo { return $this->belongsTo(Client::class); }
}
