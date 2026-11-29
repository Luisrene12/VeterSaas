<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Backup extends Model
{
    protected $fillable = [
        'type','tenant_id','disk','path','size_bytes','checksum',
        'encrypted','status','created_by','downloaded_by','downloaded_at','notes',
    ];

    protected $casts = [
        'encrypted'      => 'boolean',
        'downloaded_at'  => 'datetime',
        'size_bytes'     => 'integer',
    ];

    public function tenant()     { return $this->belongsTo(Tenant::class); }
    public function creator()    { return $this->belongsTo(User::class, 'created_by'); }
    public function downloader() { return $this->belongsTo(User::class, 'downloaded_by'); }
}
