<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('diagnoses_catalog', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained()->nullOnDelete();
            $table->string('code')->nullable();
            $table->string('name');
            $table->string('category')->nullable();
            $table->timestamps();
        });

        Schema::create('consultations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained();
            $table->foreignId('pet_id')->constrained();
            $table->foreignId('client_id')->constrained();
            $table->foreignId('veterinarian_id')->constrained('users');
            $table->foreignId('appointment_id')->nullable()->constrained()->nullOnDelete();
            $table->dateTime('consultation_date');
            $table->text('reason');         // motivo de consulta
            $table->text('anamnesis')->nullable();
            // Examen físico
            $table->decimal('temperature', 5, 2)->nullable();
            $table->decimal('weight', 6, 2)->nullable();
            $table->integer('heart_rate')->nullable();
            $table->integer('respiratory_rate')->nullable();
            $table->string('mucous_membranes')->nullable();
            $table->string('hydration')->nullable();
            $table->integer('body_condition')->nullable(); // 1-9
            $table->text('physical_exam_notes')->nullable();
            // Diagnóstico
            $table->text('presumptive_diagnosis')->nullable();
            $table->text('definitive_diagnosis')->nullable();
            $table->foreignId('diagnosis_id')->nullable()->constrained('diagnoses_catalog')->nullOnDelete();
            $table->text('treatment')->nullable();
            $table->text('internal_notes')->nullable();
            $table->enum('status', ['draft', 'completed', 'cancelled'])->default('completed');
            $table->timestamps();
            // Inmutable: no softDeletes, solo se audita
            $table->index(['tenant_id', 'consultation_date']);
            $table->index('pet_id');
        });

        Schema::create('prescriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('consultation_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('products')->nullOnDelete();
            $table->string('medication_name');
            $table->string('dose')->nullable();
            $table->string('frequency')->nullable();
            $table->string('duration')->nullable();
            $table->text('instructions')->nullable();
            $table->timestamps();
        });

        Schema::create('vaccinations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('pet_id')->constrained()->cascadeOnDelete();
            $table->foreignId('consultation_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('veterinarian_id')->constrained('users');
            $table->string('vaccine_name');
            $table->string('batch_number')->nullable();
            $table->string('manufacturer')->nullable();
            $table->date('applied_date');
            $table->date('next_dose_date')->nullable();
            $table->boolean('reminder_sent')->default(false);
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('consultation_attachments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('consultation_id')->constrained()->cascadeOnDelete();
            $table->string('type'); // image, pdf, lab_result, xray, echo, video, consent
            $table->string('filename');
            $table->string('path');
            $table->string('mime_type')->nullable();
            $table->bigInteger('size')->nullable();
            $table->text('description')->nullable();
            $table->timestamps();
        });

        Schema::create('weight_records', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pet_id')->constrained()->cascadeOnDelete();
            $table->foreignId('consultation_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('weight', 6, 2);
            $table->date('recorded_at');
            $table->timestamps();
        });

        Schema::create('surgery_records', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('consultation_id')->constrained()->cascadeOnDelete();
            $table->string('surgery_type');
            $table->string('anesthesia_type')->nullable();
            $table->text('procedure_notes')->nullable();
            $table->text('postoperative_notes')->nullable();
            $table->dateTime('started_at')->nullable();
            $table->dateTime('ended_at')->nullable();
            $table->timestamps();
        });

        Schema::create('hospitalizations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('pet_id')->constrained();
            $table->foreignId('client_id')->constrained();
            $table->foreignId('veterinarian_id')->constrained('users');
            $table->foreignId('branch_id')->constrained();
            $table->string('reason');
            $table->dateTime('admitted_at');
            $table->dateTime('discharged_at')->nullable();
            $table->text('admission_notes')->nullable();
            $table->text('discharge_notes')->nullable();
            $table->enum('status', ['active', 'discharged'])->default('active');
            $table->timestamps();
        });

        Schema::create('hospitalization_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('hospitalization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained();
            $table->dateTime('logged_at');
            $table->text('notes');
            $table->json('vitals')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hospitalization_logs');
        Schema::dropIfExists('hospitalizations');
        Schema::dropIfExists('surgery_records');
        Schema::dropIfExists('weight_records');
        Schema::dropIfExists('consultation_attachments');
        Schema::dropIfExists('vaccinations');
        Schema::dropIfExists('prescriptions');
        Schema::dropIfExists('consultations');
        Schema::dropIfExists('diagnoses_catalog');
    }
};
