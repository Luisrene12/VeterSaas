<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DiagnosisCatalog extends Model
{
    protected $table = 'diagnoses_catalog';
    protected $fillable = ['tenant_id','code','name','category'];
}
