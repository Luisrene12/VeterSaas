<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProductBatch extends Model
{
    protected $fillable = ['product_id','branch_id','batch_number','quantity','cost_price','expiry_date'];
    protected $casts = ['expiry_date' => 'date', 'quantity' => 'decimal:2', 'cost_price' => 'decimal:2'];
    public function product() { return $this->belongsTo(Product::class); }
    public function branch()  { return $this->belongsTo(Branch::class); }
}
