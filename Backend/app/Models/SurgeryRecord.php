<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SurgeryRecord extends Model
{
    protected $fillable = ['tenant_id','consultation_id','surgery_type','anesthesia_type','procedure_notes','postoperative_notes','started_at','ended_at'];
    protected $casts = ['started_at' => 'datetime', 'ended_at' => 'datetime'];
    public function consultation() { return $this->belongsTo(Consultation::class); }
}
