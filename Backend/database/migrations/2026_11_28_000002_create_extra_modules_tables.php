<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('grooming_appointments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('pet_id')->constrained()->cascadeOnDelete();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->string('groomer_name', 120)->nullable();
            $table->string('service_type', 120); // Baño, Corte, Baño + Corte, Spa, etc.
            $table->dateTime('scheduled_at');
            $table->string('status', 30)->default('scheduled'); // scheduled, in_progress, completed, cancelled
            $table->decimal('price', 10, 2)->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['tenant_id', 'scheduled_at']);
        });

        Schema::create('hotel_reservations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('pet_id')->constrained()->cascadeOnDelete();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->string('room_number', 50)->nullable();
            $table->dateTime('check_in_at');
            $table->dateTime('check_out_at');
            $table->string('status', 30)->default('reserved'); // reserved, checked_in, checked_out, cancelled
            $table->decimal('daily_rate', 10, 2)->default(0);
            $table->text('feeding_notes')->nullable();
            $table->text('special_care')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['tenant_id', 'status']);
        });

        Schema::create('whatsapp_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('client_id')->nullable()->constrained()->nullOnDelete();
            $table->string('recipient_name', 150)->nullable();
            $table->string('phone', 40);
            $table->string('type', 50)->default('custom'); // appointment_reminder, vaccine_reminder, custom
            $table->text('message');
            $table->string('status', 30)->default('pending'); // pending, sent, failed
            $table->dateTime('scheduled_at')->nullable();
            $table->dateTime('sent_at')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'status']);
        });

        Schema::create('telemedicine_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('pet_id')->constrained()->cascadeOnDelete();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->foreignId('veterinarian_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title', 180);
            $table->dateTime('scheduled_at');
            $table->string('meeting_url', 500)->nullable();
            $table->string('status', 30)->default('scheduled'); // scheduled, in_progress, completed, cancelled
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['tenant_id', 'scheduled_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('telemedicine_sessions');
        Schema::dropIfExists('whatsapp_messages');
        Schema::dropIfExists('hotel_reservations');
        Schema::dropIfExists('grooming_appointments');
    }
};
