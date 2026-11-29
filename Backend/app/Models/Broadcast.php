<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Broadcast extends Model
{
    protected $fillable = [
        'title','body','channels','segment',
        'scheduled_at','expires_at','is_active','created_by',
    ];

    protected $casts = [
        'channels'     => 'array',
        'segment'      => 'array',
        'scheduled_at' => 'datetime',
        'expires_at'   => 'datetime',
        'is_active'    => 'boolean',
    ];

    public function creator() { return $this->belongsTo(User::class, 'created_by'); }
}
