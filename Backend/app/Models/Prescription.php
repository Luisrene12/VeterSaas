<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Prescription extends Model
{
    protected $fillable = ['consultation_id','tenant_id','product_id','medication_name','dose','frequency','duration','instructions'];
    public function consultation() { return $this->belongsTo(Consultation::class); }
    public function product() { return $this->belongsTo(Product::class); }
}
