<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GroomingAppointment extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'tenant_id', 'branch_id', 'pet_id', 'client_id',
        'groomer_name', 'service_type', 'scheduled_at',
        'status', 'price', 'payment_method', 'notes',
    ];

    protected $casts = [
        'scheduled_at' => 'datetime',
        'price'        => 'decimal:2',
    ];

    public function pet(): BelongsTo    { return $this->belongsTo(Pet::class); }
    public function client(): BelongsTo { return $this->belongsTo(Client::class); }
    public function branch(): BelongsTo { return $this->belongsTo(Branch::class); }
}
