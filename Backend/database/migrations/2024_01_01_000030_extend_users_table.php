<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Extend users table for multi-tenant
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('tenant_id')->nullable()->after('id')->constrained()->nullOnDelete();
            $table->string('phone')->nullable()->after('email');
            $table->string('avatar')->nullable();
            $table->enum('system_role', ['super_admin', 'tenant_user'])->default('tenant_user')->after('avatar');
            $table->boolean('is_active')->default(true);
            $table->string('two_factor_secret')->nullable();
            $table->string('locale')->default('es');
            $table->timestamp('last_login_at')->nullable();
            $table->softDeletes();
        });

        Schema::create('user_branches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'branch_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_branches');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['tenant_id','phone','avatar','system_role','is_active',
                'two_factor_secret','locale','last_login_at']);
            $table->dropSoftDeletes();
        });
    }
};
