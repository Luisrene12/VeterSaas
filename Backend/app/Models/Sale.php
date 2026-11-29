<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Sale extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'tenant_id','branch_id','client_id','pet_id','consultation_id',
        'cash_register_id','user_id','invoice_number','type','subtotal',
        'discount','tax','total','paid','change','payment_status','status','notes',
    ];

    protected $casts = [
        'subtotal' => 'decimal:2',
        'discount' => 'decimal:2',
        'tax'      => 'decimal:2',
        'total'    => 'decimal:2',
        'paid'     => 'decimal:2',
        'change'   => 'decimal:2',
    ];

    public function tenant(): BelongsTo  { return $this->belongsTo(Tenant::class); }
    public function client(): BelongsTo  { return $this->belongsTo(Client::class); }
    public function items(): HasMany     { return $this->hasMany(SaleItem::class); }
    public function payments(): HasMany  { return $this->hasMany(Payment::class); }

    public function getBalanceAttribute(): float
    {
        return $this->total - $this->paid;
    }
}
