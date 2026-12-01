<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('whatsapp_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('session_key', 60)->unique();
            $table->string('registered_phone', 40)->nullable();
            $table->string('connected_phone', 40)->nullable();
            $table->string('push_name', 120)->nullable();
            $table->string('status', 30)->default('disconnected'); // disconnected, connecting, qr, connected
            $table->dateTime('connected_at')->nullable();
            $table->timestamps();
        });

        if (!Schema::hasColumn('whatsapp_messages', 'error_message')) {
            Schema::table('whatsapp_messages', function (Blueprint $table) {
                $table->string('error_message', 500)->nullable()->after('status');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('whatsapp_messages', 'error_message')) {
            Schema::table('whatsapp_messages', function (Blueprint $table) {
                $table->dropColumn('error_message');
            });
        }
        Schema::dropIfExists('whatsapp_sessions');
    }
};
