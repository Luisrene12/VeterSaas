<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // 1. Extend plans
        Schema::table('plans', function (Blueprint $table) {
            $table->string('status', 20)->default('active')->after('is_active'); // active, hidden, archived
            $table->integer('sort_order')->default(0)->after('status');
            $table->boolean('is_public')->default(true)->after('sort_order');
            $table->string('color', 20)->default('#2563eb')->after('is_public');
        });

        Schema::create('plan_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('plan_id')->constrained()->cascadeOnDelete();
            $table->string('cycle', 20); // monthly, quarterly, semiannual, yearly
            $table->string('currency', 5)->default('BOB');
            $table->decimal('amount', 12, 2);
            $table->timestamps();
            $table->unique(['plan_id', 'cycle', 'currency']);
        });

        Schema::create('plan_limits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('plan_id')->constrained()->cascadeOnDelete();
            $table->string('key', 50); // users, branches, pets, clients, appointments_month, storage_gb, whatsapp_month, api_calls
            $table->integer('value')->nullable(); // null = unlimited
            $table->string('on_exceed', 20)->default('block'); // block, warn, charge
            $table->timestamps();
            $table->unique(['plan_id', 'key']);
        });

        // 2. Modules catalog & plan_modules
        Schema::create('modules', function (Blueprint $table) {
            $table->id();
            $table->string('key', 50)->unique();
            $table->string('name', 100);
            $table->text('description')->nullable();
            $table->string('depends_on', 50)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('plan_modules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('plan_id')->constrained()->cascadeOnDelete();
            $table->foreignId('module_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['plan_id', 'module_id']);
        });

        // 3. Extend tenants & status history & notes
        Schema::table('tenants', function (Blueprint $table) {
            $table->string('business_name')->nullable()->after('name');
            $table->string('trade_name')->nullable()->after('business_name');
            $table->string('tax_id', 50)->nullable()->after('trade_name');
            $table->string('address')->nullable()->after('phone');
            $table->timestamp('suspended_at')->nullable()->after('trial_ends_at');
            $table->timestamp('cancelled_at')->nullable()->after('suspended_at');
            $table->boolean('maintenance_mode')->default(false)->after('cancelled_at');
            $table->string('maintenance_message')->nullable()->after('maintenance_mode');
            $table->boolean('read_only_mode')->default(false)->after('maintenance_message');
            $table->string('read_only_message')->nullable()->after('read_only_mode');
            $table->json('tags')->nullable()->after('read_only_message');
            $table->integer('grace_days')->nullable()->after('tags');
        });

        Schema::create('tenant_status_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('from_status', 30)->nullable();
            $table->string('to_status', 30);
            $table->text('reason')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('tenant_notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->text('note');
            $table->timestamps();
        });

        // 4. URLs & Domains
        Schema::create('tenant_domains', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('host')->unique();
            $table->string('type', 20)->default('subdomain'); // subdomain, custom
            $table->boolean('is_primary')->default(false);
            $table->string('status', 20)->default('active'); // pending, verifying, verified, active, error, disabled
            $table->string('ssl_status', 20)->default('active'); // none, pending, active, error, expired
            $table->timestamp('ssl_expires_at')->nullable();
            $table->string('verification_token', 80)->nullable();
            $table->timestamp('verified_at')->nullable();
            $table->text('last_error')->nullable();
            $table->text('disabled_reason')->nullable();
            $table->foreignId('disabled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('disabled_at')->nullable();
            $table->boolean('redirect_to_primary')->default(false);
            $table->timestamp('last_access_at')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'status']);
        });

        Schema::create('domain_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('old_host');
            $table->string('new_host');
            $table->timestamp('redirect_until')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();
            $table->index('old_host');
        });

        Schema::create('reserved_slugs', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 60)->unique();
            $table->string('type', 20)->default('reserved'); // reserved, blocked
            $table->timestamps();
        });

        // 5. Tenant modules source & overrides & addons
        Schema::table('tenant_modules', function (Blueprint $table) {
            $table->string('source', 20)->default('plan')->after('is_active'); // plan, override, addon
        });

        Schema::create('tenant_overrides', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20); // limit, module, price
            $table->string('key', 60);
            $table->string('value')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->text('reason')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['tenant_id', 'type', 'key']);
        });

        Schema::create('addons', function (Blueprint $table) {
            $table->id();
            $table->string('key', 50)->unique();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('type', 30); // branch, messages, storage, user, module
            $table->integer('quantity')->default(1);
            $table->decimal('price', 12, 2);
            $table->string('currency', 5)->default('BOB');
            $table->string('cycle', 20)->default('monthly');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('tenant_addons', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('addon_id')->constrained()->cascadeOnDelete();
            $table->integer('quantity')->default(1);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // 6. Subscriptions extensions, events, SaaS payments, invoices, coupons
        Schema::table('subscriptions', function (Blueprint $table) {
            $table->string('currency', 5)->default('BOB')->after('amount');
            $table->timestamp('renews_at')->nullable()->after('current_period_end');
            $table->timestamp('ends_at')->nullable()->after('renews_at');
            $table->boolean('auto_renew')->default(true)->after('ends_at');
            $table->integer('grace_days')->default(5)->after('auto_renew');
            $table->boolean('cancel_at_period_end')->default(false)->after('grace_days');
            $table->text('cancel_reason')->nullable()->after('cancel_at_period_end');
            $table->timestamp('paused_at')->nullable()->after('cancel_reason');
        });

        Schema::create('subscription_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subscription_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('type', 50); // created, renewed, past_due, suspended, reactivated, plan_changed, paused, cancelled
            $table->json('data')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('saas_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('subscription_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('amount', 12, 2);
            $table->string('currency', 5)->default('BOB');
            $table->string('method', 30)->default('transfer'); // transfer, qr, cash, card, gateway
            $table->string('reference')->nullable();
            $table->string('proof_path')->nullable();
            $table->string('status', 20)->default('pending'); // pending, approved, rejected, refunded
            $table->text('notes')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'status']);
        });

        Schema::create('saas_invoices', function (Blueprint $table) {
            $table->id();
            $table->string('number')->unique();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('subscription_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('saas_payment_id')->nullable()->constrained('saas_payments')->nullOnDelete();
            $table->date('period_start')->nullable();
            $table->date('period_end')->nullable();
            $table->decimal('subtotal', 12, 2);
            $table->decimal('tax', 12, 2)->default(0);
            $table->decimal('total', 12, 2);
            $table->string('currency', 5)->default('BOB');
            $table->string('status', 20)->default('issued'); // draft, issued, paid, void
            $table->string('pdf_path')->nullable();
            $table->timestamp('issued_at')->useCurrent();
            $table->timestamps();
        });

        Schema::create('coupons', function (Blueprint $table) {
            $table->id();
            $table->string('code', 40)->unique();
            $table->string('type', 20); // percent, fixed
            $table->decimal('value', 10, 2);
            $table->timestamp('valid_until')->nullable();
            $table->integer('max_uses')->nullable();
            $table->integer('uses_count')->default(0);
            $table->foreignId('plan_id')->nullable()->constrained()->nullOnDelete();
            $table->string('cycle', 20)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // 7. Users extensions (2FA, SaaS roles, security)
        Schema::table('users', function (Blueprint $table) {
            $table->string('saas_role', 30)->nullable()->after('system_role'); // owner, support, billing, readonly
            $table->boolean('two_factor_enabled')->default(false)->after('two_factor_secret');
            $table->text('two_factor_recovery_codes')->nullable()->after('two_factor_enabled');
            $table->timestamp('two_factor_confirmed_at')->nullable()->after('two_factor_recovery_codes');
            $table->json('allowed_ips')->nullable()->after('two_factor_confirmed_at');
            $table->integer('failed_login_attempts')->default(0)->after('allowed_ips');
            $table->timestamp('locked_until')->nullable()->after('failed_login_attempts');
            $table->string('last_login_ip', 45)->nullable()->after('last_login_at');
        });

        // 8. Impersonation sessions
        Schema::create('impersonation_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('admin_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('target_user_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedBigInteger('token_id')->nullable();
            $table->text('reason');
            $table->boolean('read_only')->default(false);
            $table->timestamp('started_at')->useCurrent();
            $table->timestamp('ended_at')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamps();
        });

        // 9. Support tickets & messages & broadcasts
        Schema::create('support_tickets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->string('subject');
            $table->string('category', 40)->default('general');
            $table->string('priority', 20)->default('medium'); // low, medium, high, urgent
            $table->string('status', 20)->default('open'); // open, in_progress, resolved, closed
            $table->timestamp('first_response_at')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'status']);
        });

        Schema::create('ticket_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('support_ticket_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->text('body');
            $table->boolean('is_internal')->default(false);
            $table->json('attachments')->nullable();
            $table->timestamps();
        });

        Schema::create('broadcasts', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->text('body');
            $table->json('channels'); // ["banner","email","whatsapp"]
            $table->json('segment')->nullable(); // {"type":"all|plan|status|tenants","values":[]}
            $table->timestamp('scheduled_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // 10. Backups
        Schema::create('backups', function (Blueprint $table) {
            $table->id();
            $table->string('type', 20)->default('full'); // full, tenant
            $table->foreignId('tenant_id')->nullable()->constrained()->nullOnDelete();
            $table->string('disk', 30)->default('local');
            $table->string('path');
            $table->unsignedBigInteger('size_bytes')->default(0);
            $table->string('checksum', 128)->nullable();
            $table->boolean('encrypted')->default(false);
            $table->string('status', 20)->default('completed'); // pending, completed, failed, restored
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('downloaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('downloaded_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        // 11. Extend audit_logs & platform_settings
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->foreignId('impersonated_by')->nullable()->after('user_id')->constrained('users')->nullOnDelete();
            $table->boolean('is_security_event')->default(false)->after('user_agent');
            $table->timestamp('archived_at')->nullable()->after('updated_at');
        });

        Schema::create('platform_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key', 80)->unique();
            $table->text('value')->nullable();
            $table->string('group', 40)->default('general');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_settings');
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->dropConstrainedForeignId('impersonated_by');
            $table->dropColumn(['is_security_event', 'archived_at']);
        });
        Schema::dropIfExists('backups');
        Schema::dropIfExists('broadcasts');
        Schema::dropIfExists('ticket_messages');
        Schema::dropIfExists('support_tickets');
        Schema::dropIfExists('impersonation_sessions');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'saas_role', 'two_factor_enabled', 'two_factor_recovery_codes',
                'two_factor_confirmed_at', 'allowed_ips', 'failed_login_attempts',
                'locked_until', 'last_login_ip',
            ]);
        });
        Schema::dropIfExists('coupons');
        Schema::dropIfExists('saas_invoices');
        Schema::dropIfExists('saas_payments');
        Schema::dropIfExists('subscription_events');
        Schema::table('subscriptions', function (Blueprint $table) {
            $table->dropColumn([
                'currency', 'renews_at', 'ends_at', 'auto_renew',
                'grace_days', 'cancel_at_period_end', 'cancel_reason', 'paused_at',
            ]);
        });
        Schema::dropIfExists('tenant_addons');
        Schema::dropIfExists('addons');
        Schema::dropIfExists('tenant_overrides');
        Schema::table('tenant_modules', function (Blueprint $table) {
            $table->dropColumn('source');
        });
        Schema::dropIfExists('reserved_slugs');
        Schema::dropIfExists('domain_history');
        Schema::dropIfExists('tenant_domains');
        Schema::dropIfExists('tenant_notes');
        Schema::dropIfExists('tenant_status_history');
        Schema::table('tenants', function (Blueprint $table) {
            $table->dropColumn([
                'business_name', 'trade_name', 'tax_id', 'address',
                'suspended_at', 'cancelled_at', 'maintenance_mode', 'maintenance_message',
                'read_only_mode', 'read_only_message', 'tags', 'grace_days',
            ]);
        });
        Schema::dropIfExists('plan_modules');
        Schema::dropIfExists('modules');
        Schema::dropIfExists('plan_limits');
        Schema::dropIfExists('plan_prices');
        Schema::table('plans', function (Blueprint $table) {
            $table->dropColumn(['status', 'sort_order', 'is_public', 'color']);
        });
    }
};
