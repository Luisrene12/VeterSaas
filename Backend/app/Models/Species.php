<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Species extends Model
{
    protected $fillable = ['tenant_id','name','icon'];
    public function breeds() { return $this->hasMany(Breed::class); }
}

