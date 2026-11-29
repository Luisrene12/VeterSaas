<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PlanPrice extends Model
{
    protected $fillable = ['plan_id', 'cycle', 'currency', 'amount'];

    protected $casts = ['amount' => 'decimal:2'];

    public function plan()
    {
        return $this->belongsTo(Plan::class);
    }
}
