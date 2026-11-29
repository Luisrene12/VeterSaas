<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    protected $fillable = ['code','type','value','valid_until','max_uses','uses_count','plan_id','cycle','is_active'];

    protected $casts = [
        'value'       => 'decimal:2',
        'valid_until' => 'datetime',
        'is_active'   => 'boolean',
    ];

    public function plan() { return $this->belongsTo(Plan::class); }
}
