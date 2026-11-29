import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../../api';
import toast from 'react-hot-toast';
import { Plus, Edit2, Layers, Users, Building2, Archive } from 'lucide-react';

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

export default function PlansPage() {
  const qc = useQueryClient();
  const [editing, setEditing]       = useState(null);
  const [showNew, setShowNew]       = useState(false);
  const [showLimits, setShowLimits] = useState(null);
  const [limits, setLimits]         = useState({});
  const [form, setForm] = useState({
    name: '', slug: '', description: '', status: 'active',
    is_public: true, price_monthly: '', price_yearly: '', color: '#2563eb',
  });

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['admin-plans-full'],
    queryFn: () => adminApi.plans().then(r => r.data),
  });

  const createMut = useMutation({
    mutationFn: (d) => adminApi.createPlan(d),
    onSuccess: () => { qc.invalidateQueries(['admin-plans-full']); setShowNew(false); toast.success('Plan creado'); },
    onError: (e) => toast.error(e.response?.data?.message || 'Error'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, d }) => adminApi.updatePlan(id, d),
    onSuccess: () => { qc.invalidateQueries(['admin-plans-full']); setEditing(null); toast.success('Plan actualizado'); },
  });

  const saveLimitsMut = useMutation({
    mutationFn: ({ id, limits }) => adminApi.updatePlanLimits(id, limits),
    onSuccess: () => { qc.invalidateQueries(['admin-plans-full']); setShowLimits(null); toast.success('Límites guardados'); },
  });

  const dupMut = useMutation({
    mutationFn: (id) => adminApi.duplicatePlan(id),
    onSuccess: () => { qc.invalidateQueries(['admin-plans-full']); toast.success('Plan duplicado'); },
  });

  const openLimits = (plan) => {
    const lmap = {};
    plan.limits?.forEach(l => { lmap[l.key] = l.value ?? ''; });
    setLimits(lmap);
    setShowLimits(plan);
  };

  if (isLoading) return <div className="p-6 animate-pulse"><div className="h-40 bg-slate-200 rounded-2xl" /></div>;

  return (
    <div className="vet-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Planes SaaS</h1>
          <p className="text-sm text-slate-500">Gestión de planes, precios y límites</p>
        </div>
        <button onClick={() => setShowNew(true)} className="vet-btn-primary">
          <Plus size={18} /> Nuevo plan
        </button>
      </div>

      {/* Grid de planes */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {plans.map(plan => (
          <div key={plan.id} className="vet-card p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ background: plan.color ?? '#2563eb' }} />
                  <h3 className="font-bold text-slate-900 text-lg">{plan.name}</h3>
                </div>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full mt-1 inline-block ${statusBadge[plan.status] ?? statusBadge.active}`}>
                  {plan.status}
                </span>
              </div>
              <div className="text-right">
                <div className="text-2xl font-extrabold text-slate-900">
                  Bs {parseFloat(plan.price_monthly ?? 0).toFixed(0)}
                  <span className="text-sm font-normal text-slate-400">/mes</span>
                </div>
                {plan.price_yearly && (
                  <div className="text-xs text-slate-400">Anual: Bs {parseFloat(plan.price_yearly).toFixed(0)}</div>
                )}
              </div>
            </div>

            <div className="text-xs text-slate-500 space-y-1">
              {plan.limits?.slice(0, 4).map(l => (
                <div key={l.key} className="flex justify-between">
                  <span>{LIMIT_KEYS.find(k => k.key === l.key)?.label ?? l.key}</span>
                  <span className="font-semibold text-slate-700">{l.value == null ? '∞' : l.value}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 pt-1 border-t border-slate-100">
              <Users size={12} /> {plan.tenants_count ?? 0} veterinarias
            </div>

            <div className="flex gap-2 flex-wrap">
              <button onClick={() => { setEditing(plan); setForm({ ...plan }); }} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200">
                <Edit2 size={12} /> Editar
              </button>
              <button onClick={() => openLimits(plan)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100">
                <Layers size={12} /> Límites
              </button>
              <button onClick={() => dupMut.mutate(plan.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 text-slate-600 text-xs font-semibold hover:bg-slate-100">
                <Archive size={12} /> Duplicar
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Modal nuevo / editar */}
      {(showNew || editing) && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg space-y-4 shadow-2xl">
            <h3 className="font-bold text-slate-900 text-lg">{editing ? 'Editar plan' : 'Nuevo plan'}</h3>
            <div className="grid grid-cols-2 gap-3">
              {[['name','Nombre'], ['slug','Slug']].map(([k, l]) => (
                <div key={k}>
                  <label className="text-xs font-semibold text-slate-600 mb-1 block">{l}</label>
                  <input value={form[k] ?? ''} onChange={e => setForm(f => ({...f,[k]:e.target.value}))} className="vet-input" />
                </div>
              ))}
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Precio mensual (BOB)</label>
                <input type="number" value={form.price_monthly ?? ''} onChange={e => setForm(f => ({...f, price_monthly: e.target.value}))} className="vet-input" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Precio anual (BOB)</label>
                <input type="number" value={form.price_yearly ?? ''} onChange={e => setForm(f => ({...f, price_yearly: e.target.value}))} className="vet-input" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Estado</label>
                <select value={form.status ?? 'active'} onChange={e => setForm(f => ({...f, status: e.target.value}))} className="vet-input">
                  <option value="active">Activo</option>
                  <option value="hidden">Oculto</option>
                  <option value="archived">Archivado</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Color</label>
                <input type="color" value={form.color ?? '#2563eb'} onChange={e => setForm(f => ({...f, color: e.target.value}))} className="h-10 w-full rounded-xl border border-slate-200 cursor-pointer" />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => editing ? updateMut.mutate({ id: editing.id, d: form }) : createMut.mutate(form)}
                disabled={updateMut.isPending || createMut.isPending}
                className="vet-btn-primary"
              >
                {editing ? 'Guardar' : 'Crear plan'}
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
            <p className="text-xs text-slate-500">Dejar vacío = ilimitado</p>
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
                  limits: LIMIT_KEYS.map(({ key }) => ({ key, value: limits[key] ?? null, on_exceed: 'block' })),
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
