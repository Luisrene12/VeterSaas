<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Client extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'tenant_id','branch_id','first_name','last_name','document_type','document_number',
        'email','phone','whatsapp','address','notes','is_active','data_consent',
        'data_consent_at','balance',
    ];

    protected $casts = [
        'is_active'       => 'boolean',
        'data_consent'    => 'boolean',
        'data_consent_at' => 'datetime',
        'balance'         => 'decimal:2',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function pets(): BelongsToMany
    {
        return $this->belongsToMany(Pet::class, 'pet_owners')
                    ->withPivot('is_primary')
                    ->withTimestamps();
    }

    public function contacts(): HasMany
    {
        return $this->hasMany(ClientContact::class);
    }

    public function sales(): HasMany
    {
        return $this->hasMany(Sale::class);
    }

    public function getFullNameAttribute(): string
    {
        return "{$this->first_name} {$this->last_name}";
    }
}
