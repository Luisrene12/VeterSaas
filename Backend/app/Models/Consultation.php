<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Consultation extends Model
{
    protected $fillable = [
        'tenant_id','branch_id','pet_id','client_id','veterinarian_id','appointment_id',
        'consultation_date','reason','anamnesis','temperature','weight','heart_rate',
        'respiratory_rate','mucous_membranes','hydration','body_condition',
        'physical_exam_notes','presumptive_diagnosis','definitive_diagnosis',
        'diagnosis_id','treatment','internal_notes','status',
    ];

    protected $casts = [
        'consultation_date' => 'datetime',
        'temperature'       => 'decimal:2',
        'weight'            => 'decimal:2',
    ];

    // Inmutable: sin softDeletes. Las correcciones se auditan.

    public function tenant(): BelongsTo    { return $this->belongsTo(Tenant::class); }
    public function pet(): BelongsTo       { return $this->belongsTo(Pet::class); }
    public function client(): BelongsTo    { return $this->belongsTo(Client::class); }
    public function veterinarian(): BelongsTo { return $this->belongsTo(User::class, 'veterinarian_id'); }
    public function appointment(): BelongsTo { return $this->belongsTo(Appointment::class); }
    public function prescriptions(): HasMany { return $this->hasMany(Prescription::class); }
    public function attachments(): HasMany   { return $this->hasMany(ConsultationAttachment::class); }
    public function surgeryRecord()          { return $this->hasOne(SurgeryRecord::class); }
}
