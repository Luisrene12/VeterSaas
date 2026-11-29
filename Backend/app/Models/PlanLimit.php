<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PlanLimit extends Model
{
    protected $fillable = ['plan_id', 'key', 'value', 'on_exceed'];

    protected $casts = ['value' => 'integer'];

    public function plan()
    {
        return $this->belongsTo(Plan::class);
    }
}
