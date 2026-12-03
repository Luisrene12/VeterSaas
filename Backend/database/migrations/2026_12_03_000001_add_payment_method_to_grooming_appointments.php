<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('grooming_appointments', 'payment_method')) {
            Schema::table('grooming_appointments', function (Blueprint $table) {
                $table->string('payment_method', 30)->default('cash')->after('price');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('grooming_appointments', 'payment_method')) {
            Schema::table('grooming_appointments', function (Blueprint $table) {
                $table->dropColumn('payment_method');
            });
        }
    }
};
