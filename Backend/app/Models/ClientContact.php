<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClientContact extends Model
{
    protected $fillable = ['client_id','name','relationship','phone','email','is_emergency'];
    protected $casts = ['is_emergency' => 'boolean'];
    public function client() { return $this->belongsTo(Client::class); }
}
