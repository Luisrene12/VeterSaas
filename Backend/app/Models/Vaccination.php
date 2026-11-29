<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Vaccination extends Model
{
    protected $fillable = [
        'tenant_id','pet_id','consultation_id','veterinarian_id',
        'vaccine_name','batch_number','manufacturer','applied_date',
        'next_dose_date','reminder_sent','notes',
    ];

    protected $casts = [
        'applied_date'   => 'date',
        'next_dose_date' => 'date',
        'reminder_sent'  => 'boolean',
    ];

    public function pet()          { return $this->belongsTo(Pet::class); }
    public function veterinarian() { return $this->belongsTo(User::class, 'veterinarian_id'); }
    public function consultation() { return $this->belongsTo(Consultation::class); }
}
