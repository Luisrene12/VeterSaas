<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SubscriptionEvent extends Model
{
    public $timestamps = false;
    protected $table = 'subscription_events';

    protected $fillable = ['subscription_id', 'tenant_id', 'type', 'data', 'user_id', 'created_at'];

    protected $casts = ['data' => 'array', 'created_at' => 'datetime'];

    public function subscription() { return $this->belongsTo(Subscription::class); }
    public function tenant()       { return $this->belongsTo(Tenant::class); }
    public function user()         { return $this->belongsTo(User::class); }
}
