<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TelemedicineSession extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'tenant_id', 'pet_id', 'client_id', 'veterinarian_id',
        'title', 'scheduled_at', 'meeting_url', 'status', 'notes',
    ];

    protected $casts = [
        'scheduled_at' => 'datetime',
    ];

    public function pet(): BelongsTo          { return $this->belongsTo(Pet::class); }
    public function client(): BelongsTo       { return $this->belongsTo(Client::class); }
    public function veterinarian(): BelongsTo { return $this->belongsTo(User::class, 'veterinarian_id'); }
}
