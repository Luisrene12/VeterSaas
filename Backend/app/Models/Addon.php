<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Addon extends Model
{
    protected $fillable = ['key', 'name', 'description', 'type', 'quantity', 'price', 'currency', 'cycle', 'is_active'];

    protected $casts = ['price' => 'decimal:2', 'is_active' => 'boolean'];
}
