import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { adminApi } from '../../api';
import toast from 'react-hot-toast';
import { Plus, Search, Building2, PauseCircle, PlayCircle, LogIn } from 'lucide-react';

export default function TenantsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['admin-tenants', search, status],
    queryFn: () => adminApi.tenants({ search, status }).then((r) => r.data),
  });

  const suspendMut = useMutation({
    mutationFn: (id) => adminApi.suspend(id),
    onSuccess: () => { qc.invalidateQueries(['admin-tenants']); toast.success('Veterinaria suspendida'); },
  });

  const reactivateMut = useMutation({
    mutationFn: (id) => adminApi.reactivate(id),
    onSuccess: () => { qc.invalidateQueries(['admin-tenants']); toast.success('Veterinaria reactivada'); },
  });

  const handleImpersonate = async (id) => {
    const reason = window.prompt('Motivo de impersonación (obligatorio):', 'Soporte técnico');
    if (!reason || !reason.trim()) return;
    try {
      const { data: res } = await adminApi.impersonate(id, { reason: reason.trim() });
      localStorage.setItem('impersonator_token', localStorage.getItem('token') || '');
      localStorage.setItem('token', res.token);
      toast.success('Ingresando como administrador de la clínica...');
      window.location.href = '/dashboard';
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo impersonar');
    }
  };

  return (
    <div className="vet-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Veterinarias (Tenants)</h1>
          <p className="text-sm text-slate-500">Administra clínicas registradas, planes y accesos</p>
        </div>
        <Link to="/admin/tenants/new" className="vet-btn-primary">
          <Plus size={18} /> Nueva Veterinaria
        </Link>
      </div>

      <div className="vet-card p-3 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nombre o email..." className="vet-input pl-10" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="vet-input w-auto">
          <option value="">Todos los estados</option>
          <option value="active">Activas</option>
          <option value="trial">Trial</option>
          <option value="suspended">Suspendidas</option>
        </select>
      </div>

      <div className="vet-table-wrap overflow-x-auto">
        <table className="vet-table">
          <thead className="vet-thead">
            <tr>
              <th className="px-4 py-3.5 text-left">Veterinaria</th>
              <th className="px-4 py-3.5 text-left">Plan</th>
              <th className="px-4 py-3.5 text-left">Estado</th>
              <th className="px-4 py-3.5 text-left">Usuarios</th>
              <th className="px-4 py-3.5 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="vet-tbody">
            {isLoading ? (
              <tr><td colSpan={5} className="p-8 text-center text-slate-400">Cargando...</td></tr>
            ) : data?.data?.map((t) => (
              <tr key={t.id} className="vet-tr">
                <td className="px-4 py-3">
                  <Link to={`/admin/tenants/${t.id}`} className="font-semibold text-slate-900 hover:text-blue-600 flex items-center gap-2">
                    <Building2 size={16} className="text-blue-600" /> {t.name}
                  </Link>
                  <div className="text-xs text-slate-400">{t.subdomain}.vetsaas.com · {t.email}</div>
                </td>
                <td className="px-4 py-3 font-medium text-slate-700">{t.plan?.name || '—'}</td>
                <td className="px-4 py-3">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${t.status === 'active' ? 'bg-emerald-50 text-emerald-700' : t.status === 'suspended' ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>
                    {t.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-600">{t.users_count}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button onClick={() => handleImpersonate(t.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200">
                    <LogIn size={13} /> Entrar
                  </button>
                  {t.status === 'suspended' ? (
                    <button onClick={() => reactivateMut.mutate(t.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100">
                      <PlayCircle size={13} /> Reactivar
                    </button>
                  ) : (
                    <button onClick={() => suspendMut.mutate(t.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100">
                      <PauseCircle size={13} /> Suspender
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
