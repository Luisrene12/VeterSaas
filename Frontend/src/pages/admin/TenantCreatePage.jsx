import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../../api';
import toast from 'react-hot-toast';
import { ArrowLeft, Building2, Save } from 'lucide-react';

export default function TenantCreatePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    name: '', email: '', slug: '', subdomain: '', plan_id: '',
    currency: 'BOB', admin_name: '', admin_email: '', admin_password: '',
  });

  const { data: plans = [] } = useQuery({ queryKey: ['admin-plans'], queryFn: () => adminApi.plans().then(r => r.data) });

  const mutation = useMutation({
    mutationFn: (d) => adminApi.createTenant(d),
    onSuccess: () => {
      qc.invalidateQueries(['admin-tenants']);
      qc.invalidateQueries(['admin-dashboard']);
      toast.success('Veterinaria creada con sucursal y administrador');
      navigate('/admin/tenants');
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al crear veterinaria'),
  });

  const handleNameChange = (val) => {
    const slug = val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    setForm({ ...form, name: val, slug, subdomain: slug });
  };

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <Link to="/admin/tenants" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-4">
        <ArrowLeft size={16} /> Volver a veterinarias
      </Link>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600"><Building2 size={20} /></div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Registrar Nueva Veterinaria</h1>
            <p className="text-xs text-slate-500">Se creará el tenant, su sucursal principal y el primer administrador</p>
          </div>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(form); }} className="p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre de la clínica *</label>
              <input required value={form.name} onChange={(e) => handleNameChange(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email de la clínica *</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border text-sm" />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subdominio *</label>
              <input required value={form.subdomain} onChange={(e) => setForm({ ...form, subdomain: e.target.value, slug: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Plan</label>
              <select value={form.plan_id} onChange={(e) => setForm({ ...form, plan_id: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border text-sm">
                <option value="">Seleccionar plan...</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Bs {parseFloat(p.price_monthly).toFixed(0)}/mes · {p.max_users < 0 ? '∞' : p.max_users} usr)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Moneda</label>
              <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border text-sm">
                <option value="BOB">BOB</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-3">
            <h2 className="text-xs font-bold uppercase text-slate-500">Primer Usuario Administrador</h2>
            <div className="grid sm:grid-cols-3 gap-4">
              <input required placeholder="Nombre Admin *" value={form.admin_name} onChange={(e) => setForm({ ...form, admin_name: e.target.value })} className="px-3.5 py-2 rounded-xl border text-sm" />
              <input required type="email" placeholder="Email Admin *" value={form.admin_email} onChange={(e) => setForm({ ...form, admin_email: e.target.value })} className="px-3.5 py-2 rounded-xl border text-sm" />
              <input required type="password" minLength={8} placeholder="Contraseña (mín. 8) *" value={form.admin_password} onChange={(e) => setForm({ ...form, admin_password: e.target.value })} className="px-3.5 py-2 rounded-xl border text-sm" />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Link to="/admin/tenants" className="px-4 py-2 rounded-xl border text-sm">Cancelar</Link>
            <button type="submit" disabled={mutation.isPending} className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold">
              <Save size={16} /> {mutation.isPending ? 'Creando...' : 'Crear Veterinaria'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
