<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class Appointment extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'tenant_id','branch_id','client_id','pet_id','veterinarian_id',
        'appointment_type_id','scheduled_at','duration_minutes','status',
        'notes','cancellation_reason','reminder_sent','confirmed_at','created_by',
    ];

    protected $casts = [
        'scheduled_at'  => 'datetime',
        'confirmed_at'  => 'datetime',
        'reminder_sent' => 'boolean',
    ];

    public function tenant(): BelongsTo      { return $this->belongsTo(Tenant::class); }
    public function branch(): BelongsTo      { return $this->belongsTo(Branch::class); }
    public function client(): BelongsTo      { return $this->belongsTo(Client::class); }
    public function pet(): BelongsTo         { return $this->belongsTo(Pet::class); }
    public function veterinarian(): BelongsTo { return $this->belongsTo(User::class, 'veterinarian_id'); }
    public function appointmentType(): BelongsTo { return $this->belongsTo(AppointmentType::class); }
    public function consultation()           { return $this->hasOne(Consultation::class); }
}
