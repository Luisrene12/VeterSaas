import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../../api';
import toast from 'react-hot-toast';
import { Plus, Edit2, Layers, Users, Building2, Archive, Check } from 'lucide-react';

const statusBadge = {
  active:   'bg-emerald-50 text-emerald-700',
  hidden:   'bg-amber-50 text-amber-700',
  archived: 'bg-slate-100 text-slate-500',
};

const LIMIT_KEYS = [
  { key: 'users',               label: 'Usuarios' },
  { key: 'branches',            label: 'Sucursales' },
  { key: 'pets',                label: 'Mascotas' },
  { key: 'clients',             label: 'Clientes' },
  { key: 'appointments_month',  label: 'Citas/mes' },
  { key: 'storage_gb',          label: 'Almacenamiento (GB)' },
  { key: 'whatsapp_month',      label: 'WhatsApp/mes' },
];

const MODULE_OPTIONS = [
  { key: 'clients',         label: 'Clientes' },
  { key: 'pets',            label: 'Mascotas' },
  { key: 'consultations',   label: 'Historia Clínica' },
  { key: 'appointments',    label: 'Agenda / Citas' },
  { key: 'sales',           label: 'Ventas / POS' },
  { key: 'inventory',       label: 'Inventario' },
  { key: 'reports',         label: 'Reportes' },
  { key: 'grooming',        label: 'Peluquería' },
  { key: 'hotel',           label: 'Hotel / Guardería' },
  { key: 'hospitalization', label: 'Hospitalización' },
  { key: 'whatsapp',        label: 'WhatsApp' },
  { key: 'telemedicina',    label: 'Telemedicina' },
];

const EMPTY_FORM = {
  name: '', slug: '', description: '', status: 'active',
  is_public: true, price_monthly: '', price_yearly: '', color: '#2563eb',
  max_users: 2, max_branches: 1, max_pets: -1,
  features: ['clients', 'pets', 'consultations', 'appointments'],
};

const slugify = (str) =>
  str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function PlansPage() {
  const qc = useQueryClient();
  const [editing, setEditing]       = useState(null);
  const [showNew, setShowNew]       = useState(false);
  const [showLimits, setShowLimits] = useState(null);
  const [limits, setLimits]         = useState({});
  const [form, setForm]             = useState(EMPTY_FORM);

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['admin-plans-full'],
    queryFn: () => adminApi.plans().then(r => r.data),
  });

  const createMut = useMutation({
    mutationFn: (d) => adminApi.createPlan(d),
    onSuccess: () => { qc.invalidateQueries(['admin-plans-full']); setShowNew(false); toast.success('Plan creado'); },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al crear plan'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, d }) => adminApi.updatePlan(id, d),
    onSuccess: () => { qc.invalidateQueries(['admin-plans-full']); setEditing(null); toast.success('Plan actualizado'); },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al actualizar plan'),
  });

  const saveLimitsMut = useMutation({
    mutationFn: ({ id, limits }) => adminApi.updatePlanLimits(id, limits),
    onSuccess: () => { qc.invalidateQueries(['admin-plans-full']); setShowLimits(null); toast.success('Límites guardados'); },
  });

  const dupMut = useMutation({
    mutationFn: (id) => adminApi.duplicatePlan(id),
    onSuccess: () => { qc.invalidateQueries(['admin-plans-full']); toast.success('Plan duplicado'); },
  });

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowNew(true);
  };

  const openEdit = (plan) => {
    setShowNew(false);
    setEditing(plan);
    setForm({
      name: plan.name ?? '',
      slug: plan.slug ?? '',
      description: plan.description ?? '',
      status: plan.status ?? 'active',
      is_public: plan.is_public ?? true,
      price_monthly: plan.price_monthly ?? '',
      price_yearly: plan.price_yearly ?? '',
      color: plan.color ?? '#2563eb',
      max_users: plan.max_users ?? -1,
      max_branches: plan.max_branches ?? 1,
      max_pets: plan.max_pets ?? -1,
      features: Array.isArray(plan.features) ? plan.features : [],
    });
  };

  const openLimits = (plan) => {
    const lmap = {};
    plan.limits?.forEach(l => { lmap[l.key] = l.value ?? ''; });
    if (lmap.users === undefined && plan.max_users > 0) lmap.users = plan.max_users;
    if (lmap.branches === undefined && plan.max_branches > 0) lmap.branches = plan.max_branches;
    setLimits(lmap);
    setShowLimits(plan);
  };

  const toggleFeature = (key) => {
    setForm(f => ({
      ...f,
      features: f.features.includes(key)
        ? f.features.filter(k => k !== key)
        : [...f.features, key],
    }));
  };

  const handleSubmit = () => {
    const payload = {
      ...form,
      price_monthly: Number(form.price_monthly || 0),
      price_yearly: form.price_yearly === '' || form.price_yearly === null ? null : Number(form.price_yearly),
      max_users: form.max_users === '' || form.max_users === null ? -1 : parseInt(form.max_users, 10),
      max_branches: form.max_branches === '' || form.max_branches === null ? -1 : parseInt(form.max_branches, 10),
      max_pets: form.max_pets === '' || form.max_pets === null ? -1 : parseInt(form.max_pets, 10),
    };
    if (editing) {
      updateMut.mutate({ id: editing.id, d: payload });
    } else {
      createMut.mutate(payload);
    }
  };

  if (isLoading) return <div className="p-6 animate-pulse"><div className="h-40 bg-slate-200 rounded-2xl" /></div>;

  return (
    <div className="vet-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Planes SaaS</h1>
          <p className="text-sm text-slate-500">Gestión de planes, precios en Bolivianos (Bs), usuarios y módulos</p>
        </div>
        <button onClick={openNew} className="vet-btn-primary">
          <Plus size={18} /> Nuevo plan
        </button>
      </div>

      {/* Grid de planes */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {plans.map(plan => {
          const usersLimit = plan.max_users;
          const branchesLimit = plan.max_branches;
          const features = Array.isArray(plan.features) ? plan.features : [];
          return (
            <div key={plan.id} className="vet-card p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full shrink-0" style={{ background: plan.color ?? '#2563eb' }} />
                      <h3 className="font-bold text-slate-900 text-lg">{plan.name}</h3>
                    </div>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full mt-1 inline-block ${statusBadge[plan.status] ?? statusBadge.active}`}>
                      {plan.status === 'active' ? 'Activo' : plan.status === 'hidden' ? 'Oculto' : 'Archivado'}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-2xl font-extrabold text-slate-900">
                      Bs {parseFloat(plan.price_monthly ?? 0).toFixed(0)}
                      <span className="text-sm font-normal text-slate-400">/mes</span>
                    </div>
                    {plan.price_yearly && (
                      <div className="text-xs text-slate-400">Anual: Bs {parseFloat(plan.price_yearly).toFixed(0)}</div>
                    )}
                  </div>
                </div>

                {plan.description && (
                  <p className="text-xs text-slate-500 leading-relaxed">{plan.description}</p>
                )}

                <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-600 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="flex items-center gap-1.5"><Users size={13} className="text-slate-400" /> Usuarios</span>
                    <span className="font-bold text-slate-800">{usersLimit < 0 ? 'Ilimitados (∞)' : `Hasta ${usersLimit}`}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="flex items-center gap-1.5"><Building2 size={13} className="text-slate-400" /> Sucursales</span>
                    <span className="font-bold text-slate-800">{branchesLimit < 0 ? 'Ilimitadas (∞)' : `Hasta ${branchesLimit}`}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Clientes y Mascotas</span>
                    <span className="font-bold text-slate-800">{plan.max_pets < 0 ? 'Ilimitados (∞)' : plan.max_pets}</span>
                  </div>
                </div>

                {features.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {features.map(fk => (
                      <span key={fk} className="text-[11px] px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-medium">
                        {MODULE_OPTIONS.find(m => m.key === fk)?.label ?? fk}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Users size={12} /> {plan.tenants_count ?? 0} veterinarias suscritas
                </div>

                <div className="flex gap-2 flex-wrap">
                  <button onClick={() => openEdit(plan)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200">
                    <Edit2 size={12} /> Editar
                  </button>
                  <button onClick={() => openLimits(plan)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100">
                    <Layers size={12} /> Límites avanzados
                  </button>
                  <button onClick={() => dupMut.mutate(plan.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 text-slate-600 text-xs font-semibold hover:bg-slate-100">
                    <Archive size={12} /> Duplicar
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal nuevo / editar */}
      {(showNew || editing) && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl p-6 w-full max-w-2xl space-y-4 shadow-2xl my-8">
            <h3 className="font-bold text-slate-900 text-lg">{editing ? `Editar plan — ${editing.name}` : 'Crear nuevo plan'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Nombre del Plan *</label>
                <input
                  value={form.name ?? ''}
                  placeholder="Ej: Consultorio Dúo (2 usuarios)"
                  onChange={e => {
                    const name = e.target.value;
                    setForm(f => ({ ...f, name, slug: editing ? f.slug : slugify(name) }));
                  }}
                  className="vet-input"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Slug (identificador) *</label>
                <input
                  value={form.slug ?? ''}
                  disabled={Boolean(editing)}
                  placeholder="ej: consultorio-duo"
                  onChange={e => setForm(f => ({ ...f, slug: e.target.value }))}
                  className="vet-input disabled:bg-slate-50"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Descripción</label>
                <input
                  value={form.description ?? ''}
                  placeholder="Ej: Ideal para veterinarias de 2 o 4 usuarios"
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  className="vet-input"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Precio mensual (Bs) *</label>
                <input type="number" min="0" value={form.price_monthly ?? ''} onChange={e => setForm(f => ({ ...f, price_monthly: e.target.value }))} className="vet-input" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Precio anual (Bs)</label>
                <input type="number" min="0" value={form.price_yearly ?? ''} onChange={e => setForm(f => ({ ...f, price_yearly: e.target.value }))} className="vet-input" />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Límite de Usuarios (-1 = ilimitado)</label>
                <input type="number" min="-1" value={form.max_users ?? -1} onChange={e => setForm(f => ({ ...f, max_users: e.target.value }))} className="vet-input" />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {[
                    [1, '1'], [2, '2'], [4, '4'], [5, '5'], [10, '10'], [-1, '∞'],
                  ].map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, max_users: val }))}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                        Number(form.max_users) === val
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {lbl} {val > 0 ? 'usr' : ''}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Límite de Sucursales (-1 = ilimitadas)</label>
                <input type="number" min="-1" value={form.max_branches ?? 1} onChange={e => setForm(f => ({ ...f, max_branches: e.target.value }))} className="vet-input" />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {[
                    [1, '1'], [2, '2'], [3, '3'], [5, '5'], [-1, '∞'],
                  ].map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, max_branches: val }))}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                        Number(form.max_branches) === val
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {lbl} {val > 0 ? 'suc' : ''}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Estado</label>
                <select value={form.status ?? 'active'} onChange={e => setForm(f => ({ ...f, status: e.target.value }))} className="vet-input">
                  <option value="active">Activo</option>
                  <option value="hidden">Oculto</option>
                  <option value="archived">Archivado</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Color</label>
                <input type="color" value={form.color ?? '#2563eb'} onChange={e => setForm(f => ({ ...f, color: e.target.value }))} className="h-10 w-full rounded-xl border border-slate-200 cursor-pointer" />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Módulos incluidos en este plan</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {MODULE_OPTIONS.map(m => {
                    const checked = form.features?.includes(m.key);
                    return (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => toggleFeature(m.key)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border text-left transition ${
                          checked
                            ? 'bg-blue-50 border-blue-300 text-blue-800'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${checked ? 'bg-blue-600 text-white' : 'border border-slate-300'}`}>
                          {checked && <Check size={11} />}
                        </span>
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={handleSubmit}
                disabled={updateMut.isPending || createMut.isPending}
                className="vet-btn-primary"
              >
                {editing ? 'Guardar cambios' : 'Crear plan'}
              </button>
              <button onClick={() => { setEditing(null); setShowNew(false); }} className="vet-btn-secondary">Cancelar</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de límites */}
      {showLimits && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4 shadow-2xl">
            <h3 className="font-bold text-slate-900 text-lg">Límites — {showLimits.name}</h3>
            <p className="text-xs text-slate-500">Dejar vacío = ilimitado (∞)</p>
            {LIMIT_KEYS.map(({ key, label }) => (
              <div key={key} className="flex items-center gap-3">
                <label className="flex-1 text-sm text-slate-700">{label}</label>
                <input
                  type="number" min="0" placeholder="∞"
                  value={limits[key] ?? ''}
                  onChange={e => setLimits(l => ({ ...l, [key]: e.target.value === '' ? null : parseInt(e.target.value) }))}
                  className="w-28 vet-input text-right"
                />
              </div>
            ))}
            <div className="flex gap-2">
              <button
                onClick={() => saveLimitsMut.mutate({
                  id: showLimits.id,
                  limits: LIMIT_KEYS.map(({ key }) => ({ key, value: limits[key] === '' ? null : (limits[key] ?? null), on_exceed: 'block' })),
                })}
                disabled={saveLimitsMut.isPending}
                className="vet-btn-primary"
              >Guardar límites</button>
              <button onClick={() => setShowLimits(null)} className="vet-btn-secondary">Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
