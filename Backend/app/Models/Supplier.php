<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Supplier extends Model
{
    use SoftDeletes;
    protected $fillable = ['tenant_id','name','contact_name','phone','email','address','nit','notes','is_active'];
    protected $casts = ['is_active' => 'boolean'];
}
