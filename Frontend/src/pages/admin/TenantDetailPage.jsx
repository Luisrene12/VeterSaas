import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../../api';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Building2, Users, MapPin, Globe, CreditCard,
  Layers, PauseCircle, PlayCircle, Save, AlertTriangle, CheckCircle2
} from 'lucide-react';

const ALL_MODULES = [
  { key: 'clients',         label: 'Clientes (Propietarios)',    desc: 'Gestión de propietarios y cuenta corriente' },
  { key: 'pets',            label: 'Mascotas y Carnet QR',       desc: 'Fichas, razas, microchip y peso' },
  { key: 'appointments',    label: 'Agenda y Citas',             desc: 'Calendario por veterinario y sucursal' },
  { key: 'consultations',   label: 'Historia Clínica + PDF',     desc: 'Consultas, recetas PDF y vacunas' },
  { key: 'sales',           label: 'Facturación y Caja (POS)',   desc: 'Punto de venta, turnos y comprobantes' },
  { key: 'inventory',       label: 'Inventario y Farmacia',      desc: 'Stock, lotes, vencimientos y alertas' },
  { key: 'reports',         label: 'Reportes y Estadísticas',    desc: 'Ingresos, diagnósticos y exportación' },
  { key: 'grooming',        label: 'Peluquería (Grooming)',      desc: 'Fichas y citas de estética' },
  { key: 'hotel',           label: 'Hotel / Guardería',          desc: 'Reservas y cuidados diarios' },
  { key: 'hospitalization', label: 'Hospitalización',            desc: 'Internación y monitoreo diario' },
  { key: 'whatsapp',        label: 'Recordatorios WhatsApp',     desc: 'Avisos automáticos de citas y vacunas' },
  { key: 'telemedicina',    label: 'Telemedicina',               desc: 'Videoconsultas remotas' },
];

export default function TenantDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [tab, setTab] = useState('url');

  const [urlForm, setUrlForm] = useState({ subdomain: '', custom_domain: '', status: 'active' });
  const [subForm, setSubForm] = useState({ plan_id: '', billing_cycle: 'monthly', status: 'active', amount: '' });
  const [modulesState, setModulesState] = useState({});

  const { data: tenant, isLoading } = useQuery({
    queryKey: ['admin-tenant', id],
    queryFn: () => adminApi.getTenant(id).then((r) => r.data),
  });
  const { data: plans = [] } = useQuery({
    queryKey: ['admin-plans'],
    queryFn: () => adminApi.plans().then((r) => r.data),
  });

  useEffect(() => {
    if (tenant) {
      setUrlForm({
        subdomain: tenant.subdomain || '',
        custom_domain: tenant.custom_domain || '',
        status: tenant.status || 'active',
      });
      const latestSub = tenant.subscriptions?.[0];
      const matchedPlan = plans.find((p) => String(p.id) === String(latestSub?.plan_id || tenant.plan_id));
      const cycle = latestSub?.billing_cycle || 'monthly';
      const defaultPrice = matchedPlan
        ? parseFloat(cycle === 'yearly' ? (matchedPlan.price_yearly ?? matchedPlan.price_monthly * 12) : matchedPlan.price_monthly)
        : null;
      const isCustomAmount = latestSub?.amount != null && defaultPrice != null && Math.abs(parseFloat(latestSub.amount) - defaultPrice) > 0.01;
      setSubForm({
        plan_id: latestSub?.plan_id || tenant.plan_id || plans[0]?.id || '',
        billing_cycle: cycle,
        status: latestSub?.status || 'active',
        amount: isCustomAmount ? latestSub.amount : '',
      });
      const modMap = {};
      ALL_MODULES.forEach((m) => {
        const found = tenant.modules?.find((tm) => tm.module === m.key);
        modMap[m.key] = found ? Boolean(found.is_active) : false;
      });
      setModulesState(modMap);
    }
  }, [tenant, plans]);

  const updateUrlMut = useMutation({
    mutationFn: (d) => adminApi.updateTenant(id, d),
    onSuccess: () => { qc.invalidateQueries(['admin-tenant', id]); qc.invalidateQueries(['admin-tenants']); toast.success('URL y estado actualizados'); },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al actualizar URL'),
  });

  const saveSubMut = useMutation({
    mutationFn: (d) => adminApi.upsertSubscription(id, d),
    onSuccess: () => { qc.invalidateQueries(['admin-tenant', id]); qc.invalidateQueries(['admin-tenants']); toast.success('Suscripción actualizada'); },
    onError: (e) => toast.error(e.response?.data?.message || 'Error en suscripción'),
  });

  const pastDueMut = useMutation({
    mutationFn: () => adminApi.markPastDue(id),
    onSuccess: (r) => { qc.invalidateQueries(['admin-tenant', id]); qc.invalidateQueries(['admin-tenants']); toast.success(r.data.message); },
  });

  const paidMut = useMutation({
    mutationFn: () => adminApi.markPaid(id),
    onSuccess: (r) => { qc.invalidateQueries(['admin-tenant', id]); qc.invalidateQueries(['admin-tenants']); toast.success(r.data.message); },
  });

  const saveModulesMut = useMutation({
    mutationFn: () => {
      const list = ALL_MODULES.map((m) => ({ module: m.key, is_active: Boolean(modulesState[m.key]) }));
      return adminApi.updateModules(id, list);
    },
    onSuccess: () => { qc.invalidateQueries(['admin-tenant', id]); toast.success('Módulos actualizados'); },
  });

  if (isLoading) return <div className="p-6 max-w-5xl mx-auto animate-pulse"><div className="h-40 bg-slate-200 rounded-2xl" /></div>;
  if (!tenant) return <div className="p-6">Veterinaria no encontrada.</div>;

  const latestSub = tenant.subscriptions?.[0];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <Link to="/admin/tenants" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={16} /> Volver a veterinarias
      </Link>

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0"><Building2 size={26} /></div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{tenant.name}</h1>
            <p className="text-sm text-slate-500">
              <span className="font-mono text-blue-600">{tenant.subdomain}.vetsaas.com</span>
              {tenant.custom_domain && <> · <span className="font-mono text-purple-600">{tenant.custom_domain}</span></>}
              {' · '}{tenant.email}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${tenant.status === 'active' ? 'bg-emerald-50 text-emerald-700' : tenant.status === 'suspended' ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>
            {tenant.status}
          </span>
          {tenant.status === 'suspended' ? (
            <button onClick={() => paidMut.mutate()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">
              <PlayCircle size={15} /> Registrar Pago y Activar
            </button>
          ) : (
            <button onClick={() => pastDueMut.mutate()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700">
              <PauseCircle size={15} /> Suspender por Mora
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 overflow-x-auto">
        {[
          ['url', 'Control de URL y Dominio', Globe],
          ['subscription', 'Suscripción y Pagos', CreditCard],
          ['modules', 'Módulos Activos', Layers],
          ['info', 'Sucursales y Usuarios', Users],
        ].map(([k, label, Icon]) => (
          <button key={k} onClick={() => setTab(k)} className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap ${tab === k ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'}`}>
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {/* URL & Domain Control */}
      {tab === 'url' && (
        <form onSubmit={(e) => { e.preventDefault(); updateUrlMut.mutate(urlForm); }} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 max-w-2xl">
          <div>
            <h2 className="font-bold text-slate-900">Control de URL y Bloqueo de Acceso</h2>
            <p className="text-xs text-slate-500">Si la veterinaria entra en mora, al cambiar a "Suspendida" todas sus URLs quedan bloqueadas.</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subdominio SaaS *</label>
              <div className="flex items-center">
                <input required value={urlForm.subdomain} onChange={(e) => setUrlForm({ ...urlForm, subdomain: e.target.value })} className="w-full px-3 py-2 rounded-l-xl border border-slate-300 text-sm font-mono" />
                <span className="px-3 py-2 bg-slate-100 border border-l-0 border-slate-300 rounded-r-xl text-xs text-slate-500 font-mono">.vetsaas.com</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Dominio Personalizado (opcional)</label>
              <input value={urlForm.custom_domain} onChange={(e) => setUrlForm({ ...urlForm, custom_domain: e.target.value })} placeholder="www.miveterinaria.com" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Estado de acceso de la URL</label>
            <select value={urlForm.status} onChange={(e) => setUrlForm({ ...urlForm, status: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm">
              <option value="active">Activa (Acceso permitido)</option>
              <option value="trial">Trial (Período de prueba)</option>
              <option value="suspended">Suspendida (Bloqueada por falta de pago)</option>
              <option value="cancelled">Cancelada</option>
            </select>
          </div>
          <button type="submit" disabled={updateUrlMut.isPending} className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700">
            <Save size={15} /> Guardar URL y Estado
          </button>
        </form>
      )}

      {/* Subscriptions */}
      {tab === 'subscription' && (() => {
        const selectedPlan = plans.find((p) => String(p.id) === String(subForm.plan_id));
        const autoPrice = selectedPlan
          ? (subForm.billing_cycle === 'yearly'
              ? parseFloat(selectedPlan.price_yearly ?? selectedPlan.price_monthly * 12)
              : parseFloat(selectedPlan.price_monthly))
          : 0;
        return (
        <div className="grid lg:grid-cols-3 gap-6">
          <form onSubmit={(e) => { e.preventDefault(); saveSubMut.mutate({ ...subForm, amount: subForm.amount === '' ? null : subForm.amount }); }} className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-bold text-slate-900">Configurar Suscripción</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Plan *</label>
                <select required value={subForm.plan_id} onChange={(e) => setSubForm({ ...subForm, plan_id: e.target.value, amount: '' })} className="w-full px-3 py-2 rounded-xl border text-sm">
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Bs {parseFloat(p.price_monthly).toFixed(0)}/mes · Bs {parseFloat(p.price_yearly || 0).toFixed(0)}/año · {p.max_users < 0 ? '∞' : p.max_users} usr)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ciclo de cobro</label>
                <select value={subForm.billing_cycle} onChange={(e) => setSubForm({ ...subForm, billing_cycle: e.target.value, amount: '' })} className="w-full px-3 py-2 rounded-xl border text-sm">
                  <option value="monthly">Mensual</option>
                  <option value="yearly">Anual</option>
                </select>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Estado de Suscripción</label>
                <select value={subForm.status} onChange={(e) => setSubForm({ ...subForm, status: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm">
                  <option value="active">Al día (Activa)</option>
                  <option value="trialing">En Prueba (Trial)</option>
                  <option value="past_due">En Mora (Suspende la URL)</option>
                  <option value="cancelled">Cancelada</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Monto personalizado en Bs (opcional)</label>
                <input type="number" step="0.01" value={subForm.amount} onChange={(e) => setSubForm({ ...subForm, amount: e.target.value })} placeholder={`Automático: Bs ${autoPrice.toFixed(2)}`} className="w-full px-3 py-2 rounded-xl border text-sm" />
              </div>
            </div>
            <button type="submit" disabled={saveSubMut.isPending} className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold">
              <Save size={15} /> Guardar Suscripción
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="font-bold text-slate-900">Estado Actual</h3>
            {latestSub ? (
              <div className="space-y-2 text-sm">
                <p><span className="text-slate-500">Plan:</span> <strong>{latestSub.plan?.name}</strong></p>
                <p><span className="text-slate-500">Límite usuarios:</span> <strong>{latestSub.plan?.max_users < 0 ? 'Ilimitados' : `${latestSub.plan?.max_users} usuarios`}</strong></p>
                <p><span className="text-slate-500">Monto:</span> <strong>Bs {parseFloat(latestSub.amount || 0).toFixed(2)} / {latestSub.billing_cycle === 'yearly' ? 'Anual' : 'Mensual'}</strong></p>
                <p><span className="text-slate-500">Vencimiento:</span> <strong>{latestSub.current_period_end ? new Date(latestSub.current_period_end).toLocaleDateString('es-BO') : '—'}</strong></p>
              </div>
            ) : <p className="text-xs text-slate-400">Sin suscripción registrada aún.</p>}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <button onClick={() => paidMut.mutate()} className="w-full py-2 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100 flex items-center justify-center gap-1.5">
                <CheckCircle2 size={15} /> Marcar Pago Recibido (+1 período)
              </button>
              <button onClick={() => pastDueMut.mutate()} className="w-full py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 flex items-center justify-center gap-1.5">
                <AlertTriangle size={15} /> Marcar Mora y Suspender URL
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Modules / Feature Flags */}
      {tab === 'modules' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900">Módulos Habilitados para {tenant.name}</h2>
              <p className="text-xs text-slate-500">Activa o desactiva módulos específicos que verá esta clínica en su menú</p>
            </div>
            <button onClick={() => saveModulesMut.mutate()} disabled={saveModulesMut.isPending} className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700">
              <Save size={15} /> Guardar Módulos
            </button>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ALL_MODULES.map((m) => {
              const active = Boolean(modulesState[m.key]);
              return (
                <label
                  key={m.key}
                  className={`p-4 rounded-xl border cursor-pointer transition-all flex items-start gap-3 ${active ? 'border-blue-400 bg-blue-50/40' : 'border-slate-200 bg-slate-50/50'}`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setModulesState({ ...modulesState, [m.key]: e.target.checked })}
                    className="mt-0.5 rounded text-blue-600"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{m.label}</p>
                    <p className="text-xs text-slate-500">{m.desc}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Branches & Users */}
      {tab === 'info' && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2">
              <MapPin size={17} className="text-blue-600" /> Sucursales ({tenant.branches?.length || 0} / {tenant.plan?.max_branches < 0 ? '∞' : (tenant.plan?.max_branches ?? '∞')})
            </h2>
            {tenant.branches?.map((b) => (
              <div key={b.id} className="p-3 rounded-xl bg-slate-50 text-sm">
                <p className="font-semibold text-slate-800">{b.name}</p>
                <p className="text-xs text-slate-500">{b.address || 'Sin dirección'}</p>
              </div>
            ))}
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2">
              <Users size={17} className="text-purple-600" /> Usuarios ({tenant.users?.length || 0} / {tenant.plan?.max_users < 0 ? '∞' : (tenant.plan?.max_users ?? '∞')})
            </h2>
            {tenant.users?.map((u) => (
              <div key={u.id} className="p-3 rounded-xl bg-slate-50 text-sm flex justify-between">
                <div>
                  <p className="font-semibold text-slate-800">{u.name}</p>
                  <p className="text-xs text-slate-500">{u.email}</p>
                </div>
                <span className="text-xs font-semibold text-blue-600">{u.roles?.[0]?.name || 'staff'}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
