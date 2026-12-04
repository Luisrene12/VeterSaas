<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;
use App\Models\Plan;
use App\Models\Tenant;
use App\Models\Branch;
use App\Models\Species;
use App\Models\Breed;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;
use Spatie\Permission\Models\Permission;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // ---- Permissions ----
        $permissions = [
            // clients
            'clients.view','clients.create','clients.edit','clients.delete',
            // pets
            'pets.view','pets.create','pets.edit','pets.delete',
            // consultations
            'consultations.view','consultations.create','consultations.edit',
            // appointments
            'appointments.view','appointments.create','appointments.edit','appointments.delete',
            // sales
            'sales.view','sales.create','sales.edit','sales.delete',
            // inventory
            'inventory.view','inventory.create','inventory.edit','inventory.delete',
            // reports
            'reports.view',
            // grooming
            'grooming.view','grooming.create','grooming.edit','grooming.delete',
            // hotel
            'hotel.view','hotel.create','hotel.edit','hotel.delete',
            // hospitalization
            'hospitalization.view','hospitalization.create','hospitalization.edit','hospitalization.delete',
            // whatsapp
            'whatsapp.view','whatsapp.create','whatsapp.delete',
            // telemedicine
            'telemedicine.view','telemedicine.create','telemedicine.edit','telemedicine.delete',
            // admin
            'users.view','users.create','users.edit','users.delete',
            'branches.view','branches.create','branches.edit',
            'settings.view','settings.edit',
        ];

        foreach ($permissions as $perm) {
            Permission::firstOrCreate(['name' => $perm, 'guard_name' => 'web']);
        }

        // ---- Roles ----
        $superAdmin = Role::firstOrCreate(['name' => 'super-admin', 'guard_name' => 'web']);
        $superAdmin->syncPermissions(Permission::all());

        $tenantAdmin = Role::firstOrCreate(['name' => 'tenant-admin', 'guard_name' => 'web']);
        $tenantAdmin->syncPermissions(Permission::all());

        $vet = Role::firstOrCreate(['name' => 'veterinario', 'guard_name' => 'web']);
        $vet->givePermissionTo([
            'clients.view','clients.create','clients.edit',
            'pets.view','pets.create','pets.edit',
            'consultations.view','consultations.create','consultations.edit',
            'appointments.view','appointments.create','appointments.edit',
            'sales.view','sales.create',
        ]);

        $receptionist = Role::firstOrCreate(['name' => 'recepcionista', 'guard_name' => 'web']);
        $receptionist->givePermissionTo([
            'clients.view','clients.create','clients.edit',
            'pets.view',
            'appointments.view','appointments.create','appointments.edit','appointments.delete',
            'sales.view','sales.create',
        ]);

        // ---- Plans (Bolivia — BOB) ----
        $planBasico = Plan::updateOrCreate(['slug' => 'basico'], [
            'name'          => 'Básico',
            'description'   => 'Consultorio veterinario independiente o pequeño',
            'price_monthly' => 150,
            'price_yearly'  => 1500,
            'max_users'     => 2,
            'max_branches'  => 1,
            'max_pets'      => -1,
            'max_storage_mb'=> 500,
            'sort_order'    => 1,
            'color'         => '#0ea5e9',
            'status'        => 'active',
            'is_active'     => true,
            'is_public'     => true,
            'features'      => ['clients','pets','consultations','appointments'],
        ]);

        $planPro = Plan::updateOrCreate(['slug' => 'pro'], [
            'name'          => 'Pro',
            'description'   => 'Clínica mediana con atención médica, farmacia y peluquería',
            'price_monthly' => 300,
            'price_yearly'  => 3000,
            'max_users'     => 5,
            'max_branches'  => 3,
            'max_pets'      => -1,
            'max_storage_mb'=> 2048,
            'sort_order'    => 2,
            'color'         => '#2563eb',
            'status'        => 'active',
            'is_active'     => true,
            'is_public'     => true,
            'features'      => ['clients','pets','consultations','appointments','sales','inventory','reports','grooming'],
        ]);

        $planPremium = Plan::updateOrCreate(['slug' => 'premium'], [
            'name'          => 'Premium',
            'description'   => 'Hospital veterinario 24h o centro integral multi-sucursal',
            'price_monthly' => 500,
            'price_yearly'  => 5000,
            'max_users'     => -1, // unlimited
            'max_branches'  => -1,
            'max_pets'      => -1,
            'max_storage_mb'=> 10240,
            'sort_order'    => 3,
            'color'         => '#7c3aed',
            'status'        => 'active',
            'is_active'     => true,
            'is_public'     => true,
            'features'      => ['clients','pets','consultations','appointments','sales','inventory',
                                'reports','grooming','hotel','hospitalization','whatsapp','telemedicina'],
        ]);

        foreach ([$planBasico, $planPro, $planPremium] as $p) {
            foreach (['users' => $p->max_users, 'branches' => $p->max_branches, 'pets' => $p->max_pets] as $key => $val) {
                \App\Models\PlanLimit::updateOrCreate(
                    ['plan_id' => $p->id, 'key' => $key],
                    ['value' => $val > 0 ? $val : null, 'on_exceed' => 'block']
                );
            }
        }

        // ---- Super Admin User ----
        $superUser = User::firstOrCreate(
            ['email' => 'superadmin@vetsaas.com'],
            [
                'name'        => 'Super Admin',
                'password'    => Hash::make('SuperAdmin2024!'),
                'system_role' => 'super_admin',
                'is_active'   => true,
            ]
        );
        $superUser->assignRole('super-admin');

        // ---- Demo Tenant ----
        $plan = Plan::where('slug','pro')->first();

        $tenant = Tenant::firstOrCreate(
            ['slug' => 'demo-vet'],
            [
                'uuid'      => Str::uuid(),
                'name'      => 'Clínica Veterinaria Demo',
                'email'     => 'admin@demo-vet.com',
                'slug'      => 'demo-vet',
                'subdomain' => 'demo',
                'plan_id'   => $plan->id,
                'status'    => 'active',
                'currency'  => 'BOB',
                'timezone'  => 'America/La_Paz',
            ]
        );

        foreach ($plan->features ?? [] as $mod) {
            \App\Models\TenantModule::firstOrCreate(
                ['tenant_id' => $tenant->id, 'module' => $mod],
                ['is_active' => true]
            );
        }

        $demoSub = \App\Models\Subscription::firstOrCreate(
            ['tenant_id' => $tenant->id],
            [
                'plan_id'              => $plan->id,
                'billing_cycle'        => 'monthly',
                'amount'               => $plan->price_monthly,
                'currency'             => 'BOB',
                'status'               => 'active',
                'current_period_start' => now(),
                'current_period_end'   => now()->addMonth(),
            ]
        );
        if (in_array((float) $demoSub->amount, [49.0, 99.0, 199.0], true)) {
            $demoSub->update(['amount' => $plan->price_monthly, 'currency' => 'BOB']);
        }

        $branch = Branch::firstOrCreate(
            ['tenant_id' => $tenant->id, 'name' => 'Sucursal Principal'],
            ['is_main' => true, 'is_active' => true]
        );

        $tenantAdmin2 = User::firstOrCreate(
            ['email' => 'admin@demo-vet.com'],
            [
                'name'        => 'Dr. Carlos Méndez',
                'password'    => Hash::make('Admin2024!'),
                'tenant_id'   => $tenant->id,
                'system_role' => 'tenant_user',
                'is_active'   => true,
            ]
        );
        $tenantAdmin2->assignRole('tenant-admin');
        $tenantAdmin2->branches()->syncWithoutDetaching([$branch->id]);

        // ---- Demo Vet User ----
        $vetUser = User::firstOrCreate(
            ['email' => 'vet@demo-vet.com'],
            [
                'name'        => 'Dra. Ana García',
                'password'    => Hash::make('Vet2024!'),
                'tenant_id'   => $tenant->id,
                'system_role' => 'tenant_user',
                'is_active'   => true,
            ]
        );
        $vetUser->assignRole('veterinario');
        $vetUser->branches()->syncWithoutDetaching([$branch->id]);

        // ---- Global Species & Breeds ----
        $speciesData = [
            'Canino'  => ['Labrador','Golden Retriever','Pastor Alemán','Bulldog','Poodle','Chihuahua','Dachshund','Boxer','Beagle','Rottweiler','Mestizo'],
            'Felino'  => ['Persa','Siamés','Maine Coon','Bengal','Doméstico de pelo corto','Doméstico de pelo largo'],
            'Ave'     => ['Canario','Perico','Loro','Cacatúa','Agapornis'],
            'Reptil'  => ['Iguana','Gecko','Tortuga','Camaleón'],
            'Roedor'  => ['Hámster','Cobayo','Conejo','Chinchilla','Rata'],
            'Pez'     => ['Goldfish','Betta','Guppy','Koi'],
        ];

        foreach ($speciesData as $speciesName => $breeds) {
            $species = Species::firstOrCreate(['name' => $speciesName, 'tenant_id' => null]);
            foreach ($breeds as $breed) {
                Breed::firstOrCreate(['name' => $breed, 'species_id' => $species->id, 'tenant_id' => null]);
            }
        }

        // ---- Rich Demo Data for Demo Clinic ----
        if (\App\Models\Client::where('tenant_id', $tenant->id)->count() === 0) {
            $canino = Species::where('name', 'Canino')->first();
            $felino = Species::where('name', 'Felino')->first();
            $labrador = Breed::where('name', 'Labrador')->first();
            $siames   = Breed::where('name', 'Siamés')->first();
            $bulldog  = Breed::where('name', 'Bulldog')->first();

            // Appointment Types
            $tConsulta = \App\Models\AppointmentType::create(['tenant_id' => $tenant->id, 'name' => 'Consulta General', 'color' => '#2563eb', 'duration_minutes' => 30]);
            $tVacuna   = \App\Models\AppointmentType::create(['tenant_id' => $tenant->id, 'name' => 'Vacunación', 'color' => '#16a34a', 'duration_minutes' => 20]);
            \App\Models\AppointmentType::create(['tenant_id' => $tenant->id, 'name' => 'Cirugía', 'color' => '#dc2626', 'duration_minutes' => 90]);
            \App\Models\AppointmentType::create(['tenant_id' => $tenant->id, 'name' => 'Peluquería', 'color' => '#9333ea', 'duration_minutes' => 60]);

            // Categories & Suppliers
            $catMed  = \App\Models\Category::create(['tenant_id' => $tenant->id, 'name' => 'Medicamentos', 'type' => 'product']);
            $catServ = \App\Models\Category::create(['tenant_id' => $tenant->id, 'name' => 'Servicios Médicos', 'type' => 'service']);
            $catAlim = \App\Models\Category::create(['tenant_id' => $tenant->id, 'name' => 'Alimentos y Accesorios', 'type' => 'product']);
            $sup     = \App\Models\Supplier::create(['tenant_id' => $tenant->id, 'name' => 'VetPharma Bolivia S.R.L.', 'phone' => '70011223']);

            // Products & Services
            $pConsulta = \App\Models\Product::create(['tenant_id' => $tenant->id, 'category_id' => $catServ->id, 'name' => 'Consulta Médica General', 'sku' => 'SRV-001', 'type' => 'service', 'sale_price' => 80, 'manages_stock' => false]);
            $pVacuna   = \App\Models\Product::create(['tenant_id' => $tenant->id, 'category_id' => $catMed->id, 'supplier_id' => $sup->id, 'name' => 'Vacuna Séxtuple Canina', 'sku' => 'VAC-001', 'type' => 'medication', 'cost_price' => 45, 'sale_price' => 120, 'unit' => 'dosis', 'stock' => 25, 'min_stock' => 5]);
            \App\Models\Product::create(['tenant_id' => $tenant->id, 'category_id' => $catMed->id, 'supplier_id' => $sup->id, 'name' => 'Amoxicilina + Clavulánico 250mg', 'sku' => 'MED-002', 'type' => 'medication', 'cost_price' => 20, 'sale_price' => 45, 'unit' => 'caja', 'stock' => 4, 'min_stock' => 5]);
            \App\Models\Product::create(['tenant_id' => $tenant->id, 'category_id' => $catAlim->id, 'supplier_id' => $sup->id, 'name' => 'Alimento Premium Adulto 15kg', 'sku' => 'ALM-001', 'type' => 'product', 'cost_price' => 180, 'sale_price' => 260, 'unit' => 'bolsa', 'stock' => 12, 'min_stock' => 3]);

            // Clients
            $c1 = \App\Models\Client::create(['tenant_id' => $tenant->id, 'branch_id' => $branch->id, 'first_name' => 'María Fernanda', 'last_name' => 'López', 'document_type' => 'CI', 'document_number' => '6784321', 'phone' => '71234567', 'whatsapp' => '+59171234567', 'email' => 'maria.lopez@example.com', 'address' => 'Av. Arce #2340, La Paz', 'data_consent' => true]);
            $c1->contacts()->create(['name' => 'Carlos López', 'relationship' => 'Esposo', 'phone' => '71234999', 'is_emergency' => true]);

            $c2 = \App\Models\Client::create(['tenant_id' => $tenant->id, 'branch_id' => $branch->id, 'first_name' => 'Juan Pablo', 'last_name' => 'Quispe', 'document_type' => 'CI', 'document_number' => '4920112', 'phone' => '72298811', 'email' => 'jp.quispe@example.com', 'address' => 'Calle 21 Calacoto, La Paz', 'data_consent' => true]);

            // Pets
            $pet1 = \App\Models\Pet::create(['tenant_id' => $tenant->id, 'species_id' => $canino->id, 'breed_id' => $labrador->id, 'name' => 'Max', 'sex' => 'male', 'birth_date' => now()->subYears(3)->toDateString(), 'color' => 'Dorado', 'weight' => 28.5, 'microchip' => 'BOL-900112', 'is_neutered' => true]);
            $pet1->owners()->attach($c1->id, ['is_primary' => true]);
            \App\Models\WeightRecord::create(['pet_id' => $pet1->id, 'weight' => 26.2, 'recorded_at' => now()->subMonths(6)->toDateString()]);
            \App\Models\WeightRecord::create(['pet_id' => $pet1->id, 'weight' => 27.4, 'recorded_at' => now()->subMonths(3)->toDateString()]);
            \App\Models\WeightRecord::create(['pet_id' => $pet1->id, 'weight' => 28.5, 'recorded_at' => now()->toDateString()]);

            $pet2 = \App\Models\Pet::create(['tenant_id' => $tenant->id, 'species_id' => $felino->id, 'breed_id' => $siames->id, 'name' => 'Luna', 'sex' => 'female', 'birth_date' => now()->subYears(2)->toDateString(), 'color' => 'Crema y café', 'weight' => 4.2, 'allergies' => 'Penicilina']);
            $pet2->owners()->attach($c1->id, ['is_primary' => true]);

            $pet3 = \App\Models\Pet::create(['tenant_id' => $tenant->id, 'species_id' => $canino->id, 'breed_id' => $bulldog->id, 'name' => 'Rocky', 'sex' => 'male', 'birth_date' => now()->subMonths(10)->toDateString(), 'color' => 'Blanco/Café', 'weight' => 14.0]);
            $pet3->owners()->attach($c2->id, ['is_primary' => true]);

            // Appointments today
            \App\Models\Appointment::create(['tenant_id' => $tenant->id, 'branch_id' => $branch->id, 'client_id' => $c1->id, 'pet_id' => $pet1->id, 'veterinarian_id' => $vetUser->id, 'appointment_type_id' => $tConsulta->id, 'scheduled_at' => now()->setTime(10, 30), 'duration_minutes' => 30, 'status' => 'confirmed']);
            \App\Models\Appointment::create(['tenant_id' => $tenant->id, 'branch_id' => $branch->id, 'client_id' => $c2->id, 'pet_id' => $pet3->id, 'veterinarian_id' => $vetUser->id, 'appointment_type_id' => $tVacuna->id, 'scheduled_at' => now()->setTime(15, 0), 'duration_minutes' => 20, 'status' => 'waiting']);

            // Sample Consultation + Prescription + Vaccination
            $cons = \App\Models\Consultation::create([
                'tenant_id' => $tenant->id, 'branch_id' => $branch->id, 'pet_id' => $pet1->id,
                'client_id' => $c1->id, 'veterinarian_id' => $vetUser->id,
                'consultation_date' => now()->subDays(5), 'reason' => 'Control general y refuerzo anual',
                'temperature' => 38.4, 'weight' => 28.5, 'heart_rate' => 98, 'respiratory_rate' => 22,
                'definitive_diagnosis' => 'Paciente sano - Control preventivo',
                'treatment' => 'Continuar dieta balanceada y control en 6 meses.',
            ]);
            $cons->prescriptions()->create(['tenant_id' => $tenant->id, 'medication_name' => 'Antiparasitario Interno Plus', 'dose' => '1 tableta', 'frequency' => 'Dosis única', 'duration' => '1 día']);

            \App\Models\Vaccination::create(['tenant_id' => $tenant->id, 'pet_id' => $pet1->id, 'consultation_id' => $cons->id, 'veterinarian_id' => $vetUser->id, 'vaccine_name' => 'Séxtuple Canina', 'batch_number' => 'LOT-2026-A', 'applied_date' => now()->subDays(5)->toDateString(), 'next_dose_date' => now()->addDays(5)->toDateString()]);

            // Sample Sale
            $sale = \App\Models\Sale::create(['tenant_id' => $tenant->id, 'branch_id' => $branch->id, 'client_id' => $c1->id, 'pet_id' => $pet1->id, 'user_id' => $tenantAdmin2->id, 'invoice_number' => 'INV-DEMO-0001', 'type' => 'invoice', 'subtotal' => 200, 'total' => 200, 'paid' => 200, 'payment_status' => 'paid']);
            $sale->items()->create(['product_id' => $pConsulta->id, 'name' => $pConsulta->name, 'type' => 'service', 'quantity' => 1, 'unit_price' => 80, 'total' => 80]);
            $sale->items()->create(['product_id' => $pVacuna->id, 'name' => $pVacuna->name, 'type' => 'medication', 'quantity' => 1, 'unit_price' => 120, 'total' => 120]);
            $sale->payments()->create(['tenant_id' => $tenant->id, 'amount' => 200, 'method' => 'qr']);
        }

        $this->command->info('✅ Seeder completado. Usuarios de prueba:');
        $this->command->info('   Super Admin: superadmin@vetsaas.com / SuperAdmin2024!');
        $this->command->info('   Admin Demo:  admin@demo-vet.com / Admin2024!');
        $this->command->info('   Vet Demo:    vet@demo-vet.com / Vet2024!');
    }
}
