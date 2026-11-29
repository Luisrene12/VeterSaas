<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Module extends Model
{
    protected $fillable = ['key', 'name', 'description', 'depends_on', 'is_active'];

    protected $casts = ['is_active' => 'boolean'];

    public function plans()
    {
        return $this->belongsToMany(Plan::class, 'plan_modules');
    }
}
