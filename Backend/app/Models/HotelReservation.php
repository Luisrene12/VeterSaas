<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HotelReservation extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'tenant_id', 'branch_id', 'pet_id', 'client_id',
        'room_number', 'check_in_at', 'check_out_at',
        'status', 'daily_rate', 'feeding_notes', 'special_care',
    ];

    protected $casts = [
        'check_in_at'  => 'datetime',
        'check_out_at' => 'datetime',
        'daily_rate'   => 'decimal:2',
    ];

    public function pet(): BelongsTo    { return $this->belongsTo(Pet::class); }
    public function client(): BelongsTo { return $this->belongsTo(Client::class); }
    public function branch(): BelongsTo { return $this->belongsTo(Branch::class); }
}
