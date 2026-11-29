<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    protected $fillable = ['tenant_id','sale_id','cash_register_id','amount','method','reference','notes'];
    protected $casts = ['amount' => 'decimal:2'];
    public function sale() { return $this->belongsTo(Sale::class); }
}
