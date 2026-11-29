<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SaasInvoice extends Model
{
    protected $table = 'saas_invoices';

    protected $fillable = [
        'number','tenant_id','subscription_id','saas_payment_id',
        'period_start','period_end','subtotal','tax','total','currency',
        'status','pdf_path','issued_at',
    ];

    protected $casts = [
        'period_start' => 'date',
        'period_end'   => 'date',
        'subtotal'     => 'decimal:2',
        'tax'          => 'decimal:2',
        'total'        => 'decimal:2',
        'issued_at'    => 'datetime',
    ];

    public function tenant()     { return $this->belongsTo(Tenant::class); }
    public function subscription(){ return $this->belongsTo(Subscription::class); }
    public function payment()    { return $this->belongsTo(SaasPayment::class, 'saas_payment_id'); }
}
