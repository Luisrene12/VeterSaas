<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AuditLog extends Model
{
    // Campos sensibles que nunca se guardan en logs
    public const MASKED_FIELDS = [
        'password','password_confirmation','token','access_token',
        'secret','two_factor_secret','recovery_codes','pin',
        'card_number','cvv','account_number',
    ];

    protected $fillable = [
        'tenant_id','user_id','impersonated_by','action','model','model_id',
        'old_values','new_values','ip_address','user_agent','is_security_event',
    ];

    protected $casts = [
        'old_values'       => 'array',
        'new_values'       => 'array',
        'is_security_event'=> 'boolean',
    ];

    public function user()         { return $this->belongsTo(User::class); }
    public function tenant()       { return $this->belongsTo(Tenant::class); }
    public function impersonator() { return $this->belongsTo(User::class, 'impersonated_by'); }

    /** Enmascara campos sensibles en un array de valores */
    public static function maskSensitive(?array $values): ?array
    {
        if (!$values) return $values;
        foreach (self::MASKED_FIELDS as $field) {
            if (array_key_exists($field, $values)) {
                $values[$field] = '***';
            }
        }
        return $values;
    }
}
