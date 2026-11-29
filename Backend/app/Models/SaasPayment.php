<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SaasPayment extends Model
{
    protected $table = 'saas_payments';

    protected $fillable = [
        'tenant_id','subscription_id','amount','currency','method','reference',
        'proof_path','status','notes','rejection_reason','submitted_by','approved_by',
        'approved_at','paid_at',
    ];

    protected $casts = [
        'amount'      => 'decimal:2',
        'approved_at' => 'datetime',
        'paid_at'     => 'datetime',
    ];

    public function tenant()       { return $this->belongsTo(Tenant::class); }
    public function subscription() { return $this->belongsTo(Subscription::class); }
    public function submitter()    { return $this->belongsTo(User::class, 'submitted_by'); }
    public function approver()     { return $this->belongsTo(User::class, 'approved_by'); }
}
