<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Hospitalization extends Model
{
    protected $fillable = [
        'tenant_id', 'branch_id', 'pet_id', 'client_id', 'veterinarian_id',
        'reason', 'admitted_at', 'discharged_at',
        'admission_notes', 'discharge_notes', 'status',
    ];

    protected $casts = [
        'admitted_at'   => 'datetime',
        'discharged_at' => 'datetime',
    ];

    public function pet(): BelongsTo          { return $this->belongsTo(Pet::class); }
    public function client(): BelongsTo       { return $this->belongsTo(Client::class); }
    public function veterinarian(): BelongsTo { return $this->belongsTo(User::class, 'veterinarian_id'); }
    public function branch(): BelongsTo       { return $this->belongsTo(Branch::class); }
}
