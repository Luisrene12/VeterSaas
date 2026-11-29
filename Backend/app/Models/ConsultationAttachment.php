<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ConsultationAttachment extends Model
{
    protected $fillable = ['consultation_id','type','filename','path','mime_type','size','description'];
    public function consultation() { return $this->belongsTo(Consultation::class); }
}
