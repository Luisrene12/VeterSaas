<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Carbon\Carbon;

class Pet extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'tenant_id','species_id','breed_id','name','sex','birth_date','color',
        'markings','weight','microchip','is_neutered','allergies','chronic_conditions',
        'photo','qr_code','status','deceased_date','deceased_cause',
    ];

    protected $casts = [
        'birth_date'    => 'date',
        'deceased_date' => 'date',
        'is_neutered'   => 'boolean',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function species(): BelongsTo
    {
        return $this->belongsTo(Species::class);
    }

    public function breed(): BelongsTo
    {
        return $this->belongsTo(Breed::class);
    }

    public function owners(): BelongsToMany
    {
        return $this->belongsToMany(Client::class, 'pet_owners')
                    ->withPivot('is_primary')
                    ->withTimestamps();
    }

    public function primaryOwner()
    {
        return $this->owners()->wherePivot('is_primary', true)->first();
    }

    public function consultations(): HasMany
    {
        return $this->hasMany(Consultation::class);
    }

    public function vaccinations(): HasMany
    {
        return $this->hasMany(Vaccination::class);
    }

    public function weightRecords(): HasMany
    {
        return $this->hasMany(WeightRecord::class)->orderBy('recorded_at');
    }

    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class);
    }

    public function getAgeAttribute(): ?string
    {
        if (!$this->birth_date) return null;
        $diff = Carbon::now()->diff($this->birth_date);
        if ($diff->y > 0) return "{$diff->y} año(s) {$diff->m} mes(es)";
        if ($diff->m > 0) return "{$diff->m} mes(es)";
        return "{$diff->d} día(s)";
    }
}
