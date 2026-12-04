import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { settingsApi } from '../../api';
import { useAuthStore } from '../../store/authStore';
import Modal from '../../components/ui/Modal';
import toast from 'react-hot-toast';
import {
  Building2, Users, MapPin, Shield, Plus, Save, Edit,
  Mail, Phone, Palette, Coins, Globe, PawPrint, Check
} from 'lucide-react';

const COLOR_SWATCHES = ['#2563eb', '#059669', '#7c3aed', '#e11d48', '#d97706', '#0f172a'];

// ── Etiquetas en español para cada permiso ──────────────────────────────────
const PERM_LABELS = {
  'clients.view':            'Ver Clientes',
  'clients.create':          'Registrar Clientes',
  'clients.edit':            'Editar Clientes',
  'clients.delete':          'Eliminar Clientes',
  'pets.view':               'Ver Mascotas',
  'pets.create':             'Registrar Mascotas',
  'pets.edit':               'Editar Mascotas',
  'pets.delete':             'Eliminar Mascotas',
  'consultations.view':      'Ver Historia Clínica',
  'consultations.create':    'Crear Consultas',
  'consultations.edit':      'Editar Consultas',
  'appointments.view':       'Ver Agenda',
  'appointments.create':     'Crear Citas',
  'appointments.edit':       'Editar Citas',
  'appointments.delete':     'Eliminar Citas',
  'sales.view':              'Ver Ventas / POS',
  'sales.create':            'Crear Ventas',
  'sales.edit':              'Editar Ventas',
  'sales.delete':            'Eliminar Ventas',
  'inventory.view':          'Ver Inventario',
  'inventory.create':        'Agregar Productos',
  'inventory.edit':          'Editar Productos',
  'inventory.delete':        'Eliminar Productos',
  'reports.view':            'Ver Reportes',
  'grooming.view':           'Ver Peluquería',
  'grooming.create':         'Crear Citas Peluquería',
  'grooming.edit':           'Editar Peluquería',
  'grooming.delete':         'Eliminar Peluquería',
  'hotel.view':              'Ver Hotel / Guardería',
  'hotel.create':            'Crear Reservas Hotel',
  'hotel.edit':              'Editar Hotel',
  'hotel.delete':            'Eliminar Hotel',
  'hospitalization.view':    'Ver Hospitalización',
  'hospitalization.create':  'Ingresar Pacientes',
  'hospitalization.edit':    'Editar Hospitalización',
  'hospitalization.delete':  'Dar de Alta',
  'whatsapp.view':           'Ver WhatsApp',
  'whatsapp.create':         'Enviar Mensajes',
  'whatsapp.delete':         'Eliminar Mensajes',
  'telemedicine.view':       'Ver Telemedicina',
  'telemedicine.create':     'Programar Videoconsulta',
  'telemedicine.edit':       'Editar Telemedicina',
  'telemedicine.delete':     'Cancelar Videoconsulta',
  'users.view':              'Ver Usuarios',
  'users.create':            'Crear Usuarios',
  'users.edit':              'Editar Usuarios',
  'users.delete':            'Eliminar Usuarios',
  'branches.view':           'Ver Sucursales',
  'branches.create':         'Crear Sucursales',
  'branches.edit':           'Editar Sucursales',
  'settings.view':           'Ver Configuración',
  'settings.edit':           'Editar Configuración',
};

// Grupos de permisos para mostrarlos por sección
const PERM_GROUPS = [
  { label: '👥 Clientes',         prefix: 'clients.' },
  { label: '🐾 Mascotas',         prefix: 'pets.' },
  { label: '📋 Historia Clínica', prefix: 'consultations.' },
  { label: '📅 Agenda',           prefix: 'appointments.' },
  { label: '💰 Ventas / POS',     prefix: 'sales.' },
  { label: '📦 Inventario',       prefix: 'inventory.' },
  { label: '📊 Reportes',         prefix: 'reports.' },
  { label: '✂️ Peluquería',       prefix: 'grooming.' },
  { label: '🏨 Hotel',            prefix: 'hotel.' },
  { label: '🏥 Hospitalización',  prefix: 'hospitalization.' },
  { label: '💬 WhatsApp',         prefix: 'whatsapp.' },
  { label: '📹 Telemedicina',     prefix: 'telemedicine.' },
  { label: '👤 Usuarios',         prefix: 'users.' },
  { label: '🏢 Sucursales',       prefix: 'branches.' },
  { label: '⚙️ Configuración',    prefix: 'settings.' },
];

export default function SettingsPage() {
  const qc = useQueryClient();
  const { fetchMe, hasPermission } = useAuthStore();
  const canViewClinic   = hasPermission('settings.view');
  const canEditClinic   = hasPermission('settings.edit');
  const canViewBranches = hasPermission('branches.view');
  const canCreateBranch = hasPermission('branches.create');
  const canViewUsers    = hasPermission('users.view');
  const canCreateUser   = hasPermission('users.create');
  const canEditUser     = hasPermission('users.edit');
  const canViewRoles    = hasPermission('settings.view') || hasPermission('users.view');
  const canEditRoles    = hasPermission('settings.edit');

  const defaultTab = canViewClinic ? 'clinic' : canViewBranches ? 'branches' : canViewUsers ? 'users' : 'roles';
  const [tab, setTab] = useState(defaultTab);
  const [clinicForm, setClinicForm] = useState({ name: '', email: '', phone: '', primary_color: '#2563eb', currency: 'BOB', timezone: 'America/La_Paz' });

  const [branchModal, setBranchModal] = useState(false);
  const [branchForm, setBranchForm] = useState({ name: '', address: '', city: '', phone: '' });

  const [userModal, setUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userForm, setUserForm] = useState({ name: '', email: '', password: '', phone: '', role: 'veterinario', is_active: true, branch_ids: [] });

  const [roleModal, setRoleModal] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [roleForm, setRoleForm] = useState({ name: '', permissions: [] });

  const { data: clinic } = useQuery({ queryKey: ['settings-clinic'], queryFn: () => settingsApi.clinic().then(r => r.data), enabled: canViewClinic });
  const { data: branches = [] } = useQuery({ queryKey: ['branches'], queryFn: () => settingsApi.branches().then(r => r.data), enabled: canViewBranches || canViewUsers });
  const { data: users = [] } = useQuery({ queryKey: ['settings-users'], queryFn: () => settingsApi.users().then(r => r.data), enabled: canViewUsers });
  const { data: rolesData } = useQuery({ queryKey: ['settings-roles'], queryFn: () => settingsApi.roles().then(r => r.data), enabled: canViewRoles });
  const { data: planInfo } = useQuery({ queryKey: ['settings-plan-info'], queryFn: () => settingsApi.planInfo().then(r => r.data), enabled: canViewUsers || canViewBranches });

  useEffect(() => {
    if (clinic) {
      setClinicForm({
        name: clinic.name || '', email: clinic.email || '', phone: clinic.phone || '',
        primary_color: clinic.primary_color || '#2563eb', currency: clinic.currency || 'BOB',
        timezone: clinic.timezone || 'America/La_Paz',
      });
    }
  }, [clinic]);

  const updateClinicMut = useMutation({
    mutationFn: (d) => settingsApi.updateClinic(d),
    onSuccess: () => { qc.invalidateQueries(['settings-clinic']); fetchMe(); toast.success('Configuración guardada'); },
  });

  const createBranchMut = useMutation({
    mutationFn: (d) => settingsApi.createBranch(d),
    onSuccess: () => { qc.invalidateQueries(['branches']); qc.invalidateQueries(['settings-plan-info']); setBranchModal(false); setBranchForm({ name: '', address: '', city: '', phone: '' }); toast.success('Sucursal creada'); },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al crear sucursal'),
  });

  const saveUserMut = useMutation({
    mutationFn: (d) => editingUser ? settingsApi.updateUser(editingUser.id, d) : settingsApi.createUser(d),
    onSuccess: () => {
      qc.invalidateQueries(['settings-users']);
      qc.invalidateQueries(['settings-plan-info']);
      setUserModal(false);
      setEditingUser(null);
      toast.success(editingUser ? 'Usuario actualizado' : 'Usuario creado');
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al guardar usuario'),
  });

  const saveRoleMut = useMutation({
    mutationFn: (d) => editingRole ? settingsApi.updateRole(editingRole.id, d) : settingsApi.createRole(d),
    onSuccess: () => {
      qc.invalidateQueries(['settings-roles']);
      fetchMe();
      setRoleModal(false);
      setEditingRole(null);
      toast.success(editingRole ? 'Rol actualizado' : 'Rol creado');
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al guardar rol'),
  });

  const openCreateUser = () => {
    setEditingUser(null);
    setUserForm({ name: '', email: '', password: '', phone: '', role: rolesData?.roles?.[0]?.name || 'veterinario', is_active: true, branch_ids: branches[0] ? [branches[0].id] : [] });
    setUserModal(true);
  };

  const openEditUser = (u) => {
    setEditingUser(u);
    setUserForm({
      name: u.name, email: u.email, password: '', phone: u.phone || '',
      role: u.roles?.[0]?.name || 'veterinario',
      is_active: Boolean(u.is_active),
      branch_ids: u.branches?.map(b => b.id) || [],
    });
    setUserModal(true);
  };

  const openCreateRole = () => {
    setEditingRole(null);
    setRoleForm({ name: '', permissions: [] });
    setRoleModal(true);
  };

  const openEditRole = (r) => {
    setEditingRole(r);
    setRoleForm({ name: r.name, permissions: r.permissions?.map(p => p.name) || [] });
    setRoleModal(true);
  };

  const togglePerm = (permName) => {
    setRoleForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(permName)
        ? prev.permissions.filter((p) => p !== permName)
        : [...prev.permissions, permName],
    }));
  };

  const toggleBranch = (bid) => {
    setUserForm((prev) => ({
      ...prev,
      branch_ids: prev.branch_ids.includes(bid)
        ? prev.branch_ids.filter((id) => id !== bid)
        : [...prev.branch_ids, bid],
    }));
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Configuración de Clínica</h1>
          <p className="text-sm text-slate-500">Identidad visual, sucursales, equipo médico y control de accesos</p>
        </div>
      </div>

      {/* Pill Tabs */}
      <div className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
        {[
          canViewClinic   && ['clinic', 'Clínica y Marca', Building2],
          canViewBranches && ['branches', `Sucursales (${branches.length})`, MapPin],
          canViewUsers    && ['users', `Usuarios (${users.length})`, Users],
          canViewRoles    && ['roles', `Roles y Permisos (${rolesData?.roles?.length || 0})`, Shield],
        ].filter(Boolean).map(([k, label, Icon]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              tab === k
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {tab === 'clinic' && (
        <div className="space-y-6">
          {/* Live Brand Preview Banner */}
          <div className="rounded-2xl overflow-hidden border border-slate-200/80 shadow-xs bg-white">
            <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4" style={{ background: `linear-gradient(135deg, ${clinicForm.primary_color}18, ${clinicForm.primary_color}05)` }}>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-md" style={{ backgroundColor: clinicForm.primary_color }}>
                  <PawPrint size={26} />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Vista previa de tu marca</span>
                  <h2 className="text-xl font-bold text-slate-900">{clinicForm.name || 'Mi Veterinaria'}</h2>
                  <p className="text-xs text-slate-500">{clinicForm.email} · Moneda: <strong>{clinicForm.currency}</strong></p>
                </div>
              </div>
              <span className="px-3.5 py-1.5 rounded-xl text-white text-xs font-semibold shadow-xs self-start sm:self-center" style={{ backgroundColor: clinicForm.primary_color }}>
                Botón de ejemplo
              </span>
            </div>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); updateClinicMut.mutate(clinicForm); }} className="space-y-6">
            {/* Section 1: Identidad */}
            <div className="grid lg:grid-cols-3 gap-6 items-start">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Información General</h3>
                <p className="text-xs text-slate-500 mt-1">Nombre comercial y medios de contacto que aparecen en recetas PDF y comprobantes.</p>
              </div>
              <div className="lg:col-span-2 vet-card p-6 space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="vet-label">Nombre de la Veterinaria *</label>
                    <div className="relative">
                      <Building2 size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input required value={clinicForm.name} onChange={(e) => setClinicForm({ ...clinicForm, name: e.target.value })} className="vet-input pl-10" />
                    </div>
                  </div>
                  <div>
                    <label className="vet-label">Email de contacto *</label>
                    <div className="relative">
                      <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input type="email" required value={clinicForm.email} onChange={(e) => setClinicForm({ ...clinicForm, email: e.target.value })} className="vet-input pl-10" />
                    </div>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="vet-label">Teléfono / WhatsApp</label>
                    <div className="relative">
                      <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input value={clinicForm.phone} onChange={(e) => setClinicForm({ ...clinicForm, phone: e.target.value })} placeholder="+591 70000000" className="vet-input pl-10" />
                    </div>
                  </div>
                  <div>
                    <label className="vet-label">Zona horaria</label>
                    <div className="relative">
                      <Globe size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <select value={clinicForm.timezone} onChange={(e) => setClinicForm({ ...clinicForm, timezone: e.target.value })} className="vet-input pl-10">
                        <option value="America/La_Paz">America/La_Paz (GMT-4)</option>
                        <option value="America/Lima">America/Lima (GMT-5)</option>
                        <option value="America/Mexico_City">America/Mexico_City (GMT-6)</option>
                        <option value="America/Argentina/Buenos_Aires">America/Buenos_Aires (GMT-3)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Apariencia y Moneda */}
            <div className="grid lg:grid-cols-3 gap-6 items-start">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Apariencia y Facturación</h3>
                <p className="text-xs text-slate-500 mt-1">Elige el color principal del menú y la moneda base del punto de venta.</p>
              </div>
              <div className="lg:col-span-2 vet-card p-6 space-y-5">
                <div className="grid sm:grid-cols-2 gap-5">
                  <div>
                    <label className="vet-label flex items-center gap-1.5"><Palette size={13} /> Color principal de marca</label>
                    <div className="flex items-center gap-2.5 pt-1">
                      {COLOR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setClinicForm({ ...clinicForm, primary_color: hex })}
                          style={{ backgroundColor: hex }}
                          className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-xs transition-transform hover:scale-110"
                        >
                          {clinicForm.primary_color.toLowerCase() === hex && <Check size={14} />}
                        </button>
                      ))}
                      <input type="color" value={clinicForm.primary_color} onChange={(e) => setClinicForm({ ...clinicForm, primary_color: e.target.value })} className="w-9 h-8 rounded-lg border border-slate-200 cursor-pointer" />
                    </div>
                  </div>
                  <div>
                    <label className="vet-label flex items-center gap-1.5"><Coins size={13} /> Moneda del sistema</label>
                    <select value={clinicForm.currency} onChange={(e) => setClinicForm({ ...clinicForm, currency: e.target.value })} className="vet-input">
                      <option value="BOB">BOB — Boliviano (Bs)</option>
                      <option value="USD">USD — Dólar ($)</option>
                      <option value="PEN">PEN — Sol (S/)</option>
                      <option value="MXN">MXN — Peso Mexicano ($)</option>
                      <option value="ARS">ARS — Peso Argentino ($)</option>
                    </select>
                  </div>
                </div>

                {canEditClinic && (
                  <div className="pt-3 border-t border-slate-100 flex justify-end">
                    <button type="submit" disabled={updateClinicMut.isPending} className="vet-btn-primary" style={{ backgroundColor: clinicForm.primary_color }}>
                      <Save size={16} /> {updateClinicMut.isPending ? 'Guardando...' : 'Guardar Configuración'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>
      )}

      {tab === 'branches' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {planInfo && (
              <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                planInfo.can_add_branch
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}>
                <MapPin size={14} />
                Sucursales: {planInfo.current_branches} / {planInfo.max_branches < 0 ? '∞' : planInfo.max_branches} (Plan {planInfo.plan_name})
                {!planInfo.can_add_branch && ' — Límite alcanzado'}
              </div>
            )}
            {canCreateBranch && (
              <button
                onClick={() => setBranchModal(true)}
                disabled={planInfo && !planInfo.can_add_branch}
                title={planInfo && !planInfo.can_add_branch ? `Tu plan ${planInfo.plan_name} permite máximo ${planInfo.max_branches} sucursales` : ''}
                className="vet-btn-primary ml-auto disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus size={16} /> Nueva Sucursal
              </button>
            )}
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {branches.map((b) => (
              <div key={b.id} className="vet-card p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900">{b.name}</h3>
                  {b.is_main && <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">Principal</span>}
                </div>
                <p className="text-sm text-slate-500 mt-1">{b.address || 'Sin dirección'} {b.city ? `· ${b.city}` : ''}</p>
                {b.phone && <p className="text-xs text-slate-400 mt-1">{b.phone}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {planInfo && (
              <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                planInfo.can_add_user
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}>
                <Users size={14} />
                Usuarios: {planInfo.current_users} / {planInfo.max_users < 0 ? '∞' : planInfo.max_users} (Plan {planInfo.plan_name})
                {!planInfo.can_add_user && ' — Actualiza tu plan para agregar más'}
              </div>
            )}
            {canCreateUser && (
              <button
                onClick={openCreateUser}
                disabled={planInfo && !planInfo.can_add_user}
                title={planInfo && !planInfo.can_add_user ? `Tu plan ${planInfo.plan_name} permite máximo ${planInfo.max_users} usuarios` : ''}
                className="vet-btn-primary ml-auto disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus size={16} /> Nuevo Usuario
              </button>
            )}
          </div>
          <div className="vet-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Nombre</th>
                  <th className="px-4 py-3 text-left">Email</th>
                  <th className="px-4 py-3 text-left">Rol</th>
                  <th className="px-4 py-3 text-left">Sucursales</th>
                  <th className="px-4 py-3 text-left">Estado</th>
                  {canEditUser && <th className="px-4 py-3 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3"><span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">{u.roles?.[0]?.name || 'staff'}</span></td>
                    <td className="px-4 py-3 text-xs text-slate-500">{u.branches?.map(b => b.name).join(', ') || '—'}</td>
                    <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{u.is_active ? 'Activo' : 'Inactivo'}</span></td>
                    {canEditUser && (
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => openEditUser(u)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700">
                          <Edit size={13} /> Editar / Rol
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'roles' && (
        <div className="space-y-4">
          {canEditRoles && (
            <div className="flex justify-end">
              <button onClick={openCreateRole} className="vet-btn-primary"><Plus size={16} /> Crear Rol Personalizado</button>
            </div>
          )}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {rolesData?.roles?.map((r) => (
              <div key={r.id} className="vet-card p-5 space-y-2 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-900 capitalize">{r.name}</h3>
                    {canEditRoles && (
                      <button onClick={() => openEditRole(r)} className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1">
                        <Edit size={13} /> Permisos
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{r.permissions?.length || 0} permisos asignados</p>
                  <div className="flex flex-wrap gap-1 pt-2">
                    {r.permissions?.slice(0, 8).map((p) => (
                      <span key={p.id} className="px-2 py-0.5 rounded bg-blue-50 text-[11px] text-blue-700 font-medium">
                        {PERM_LABELS[p.name] || p.name}
                      </span>
                    ))}
                    {r.permissions?.length > 8 && <span className="text-[11px] text-slate-400">+{r.permissions.length - 8} más</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Branch Modal */}
      <Modal open={branchModal} onClose={() => setBranchModal(false)} title="Nueva Sucursal" size="sm">
        <form onSubmit={(e) => { e.preventDefault(); createBranchMut.mutate(branchForm); }} className="space-y-3">
          <input required placeholder="Nombre sucursal *" value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} className="vet-input" />
          <input placeholder="Dirección" value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} className="vet-input" />
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="Ciudad" value={branchForm.city} onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })} className="vet-input" />
            <input placeholder="Teléfono" value={branchForm.phone} onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })} className="vet-input" />
          </div>
          <button type="submit" className="vet-btn-primary w-full">Crear sucursal</button>
        </form>
      </Modal>

      {/* User Modal */}
      <Modal open={userModal} onClose={() => setUserModal(false)} title={editingUser ? `Editar: ${editingUser.name}` : 'Nuevo Miembro del Equipo'}>
        <form onSubmit={(e) => {
          e.preventDefault();
          const payload = { ...userForm };
          if (editingUser) delete payload.email;
          if (editingUser && !payload.password) delete payload.password;
          saveUserMut.mutate(payload);
        }} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="vet-label">Nombre completo *</label>
              <input required value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} className="vet-input" />
            </div>
            <div>
              <label className="vet-label">Teléfono</label>
              <input value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} className="vet-input" />
            </div>
          </div>

          {!editingUser && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="vet-label">Correo electrónico *</label>
                <input required type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} className="vet-input" />
              </div>
              <div>
                <label className="vet-label">Contraseña (mín. 6) *</label>
                <input required type="password" minLength={6} value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} className="vet-input" />
              </div>
            </div>
          )}

          <div>
            <label className="vet-label">Rol asignado *</label>
            <select value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })} className="vet-input">
              {rolesData?.roles?.map((r) => (
                <option key={r.id} value={r.name}>{r.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="vet-label">Sucursales asignadas</label>
            <div className="flex flex-wrap gap-2">
              {branches.map((b) => (
                <label key={b.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs cursor-pointer hover:bg-slate-50">
                  <input type="checkbox" checked={userForm.branch_ids.includes(b.id)} onChange={() => toggleBranch(b.id)} className="rounded text-blue-600" />
                  {b.name}
                </label>
              ))}
            </div>
          </div>

          {editingUser && (
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input type="checkbox" checked={userForm.is_active} onChange={(e) => setUserForm({ ...userForm, is_active: e.target.checked })} className="rounded text-blue-600" />
              Usuario activo
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setUserModal(false)} className="px-4 py-2 rounded-xl border text-sm">Cancelar</button>
            <button type="submit" className="vet-btn-primary">
              {editingUser ? 'Guardar cambios' : 'Crear usuario'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Role Modal */}
      <Modal open={roleModal} onClose={() => setRoleModal(false)} title={editingRole ? `Permisos del Rol: ${editingRole.name}` : 'Crear Rol Personalizado'} size="lg">
        <form onSubmit={(e) => { e.preventDefault(); saveRoleMut.mutate(roleForm); }} className="space-y-4">
          <div>
            <label className="vet-label">Nombre del Rol *</label>
            <input required value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} placeholder="ej. groomer, auxiliar, cajero" className="vet-input" />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="vet-label mb-0">Permisos habilitados ({roleForm.permissions.length})</label>
              <div className="flex gap-2 text-xs">
                <button type="button" onClick={() => setRoleForm((prev) => ({ ...prev, permissions: rolesData?.permissions?.map(p => p.name) || [] }))}
                  className="text-blue-600 hover:underline font-medium">Seleccionar todo</button>
                <span className="text-slate-300">|</span>
                <button type="button" onClick={() => setRoleForm((prev) => ({ ...prev, permissions: [] }))}
                  className="text-slate-500 hover:underline font-medium">Limpiar</button>
              </div>
            </div>
            <div className="max-h-80 overflow-y-auto rounded-xl bg-slate-50 border border-slate-200 divide-y divide-slate-100">
              {PERM_GROUPS.map((group) => {
                const groupPerms = rolesData?.permissions?.filter(p => p.name.startsWith(group.prefix)) || [];
                if (groupPerms.length === 0) return null;
                const allChecked = groupPerms.every(p => roleForm.permissions.includes(p.name));
                return (
                  <div key={group.prefix} className="p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{group.label}</span>
                      <button type="button" onClick={() => {
                        if (allChecked) {
                          setRoleForm((prev) => ({ ...prev, permissions: prev.permissions.filter(p => !p.startsWith(group.prefix)) }));
                        } else {
                          const toAdd = groupPerms.map(p => p.name).filter(n => !roleForm.permissions.includes(n));
                          setRoleForm((prev) => ({ ...prev, permissions: [...prev.permissions, ...toAdd] }));
                        }
                      }} className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-colors ${allChecked ? 'bg-blue-100 text-blue-700 border-blue-200' : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'}`}>
                        {allChecked ? '✓ Todos' : 'Todos'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {groupPerms.map((p) => (
                        <label key={p.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer hover:text-slate-900 py-0.5">
                          <input type="checkbox" checked={roleForm.permissions.includes(p.name)} onChange={() => togglePerm(p.name)} className="rounded text-blue-600 w-3.5 h-3.5 shrink-0" />
                          <span className="leading-tight">{PERM_LABELS[p.name] || p.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
              {/* Permisos sin grupo conocido */}
              {(() => {
                const knownPrefixes = PERM_GROUPS.map(g => g.prefix);
                const other = rolesData?.permissions?.filter(p => !knownPrefixes.some(px => p.name.startsWith(px))) || [];
                if (other.length === 0) return null;
                return (
                  <div className="p-3">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2 block">Otros</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {other.map((p) => (
                        <label key={p.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer py-0.5">
                          <input type="checkbox" checked={roleForm.permissions.includes(p.name)} onChange={() => togglePerm(p.name)} className="rounded text-blue-600 w-3.5 h-3.5 shrink-0" />
                          <span>{PERM_LABELS[p.name] || p.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRoleModal(false)} className="px-4 py-2 rounded-xl border text-sm">Cancelar</button>
            <button type="submit" className="vet-btn-primary">Guardar Rol</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
