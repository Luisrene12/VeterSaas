<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    use \Illuminate\Database\Eloquent\SoftDeletes;

    protected $fillable = [
        'tenant_id','category_id','supplier_id','name','sku','barcode','type',
        'description','cost_price','sale_price','unit','manages_stock','stock',
        'min_stock','is_active',
    ];

    protected $casts = [
        'manages_stock' => 'boolean',
        'is_active'     => 'boolean',
        'cost_price'    => 'decimal:2',
        'sale_price'    => 'decimal:2',
        'stock'         => 'decimal:2',
    ];

    public function category() { return $this->belongsTo(Category::class); }
    public function supplier()  { return $this->belongsTo(Supplier::class); }
    public function stockMovements() { return $this->hasMany(StockMovement::class); }

    public function getLowStockAttribute(): bool
    {
        return $this->stock <= $this->min_stock;
    }
}
