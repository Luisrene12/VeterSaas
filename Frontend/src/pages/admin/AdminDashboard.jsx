import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../../api';
import { Link } from 'react-router-dom';
import { Plus, Building2, Users, AlertCircle, CheckCircle, PauseCircle } from 'lucide-react';

const statusConfig = {
  active:    { label: 'Activa',    color: 'bg-green-100 text-green-700', icon: CheckCircle },
  trial:     { label: 'Trial',     color: 'bg-blue-100 text-blue-700',   icon: AlertCircle },
  suspended: { label: 'Suspendida',color: 'bg-red-100 text-red-700',     icon: PauseCircle },
  cancelled: { label: 'Cancelada', color: 'bg-gray-100 text-gray-500',   icon: AlertCircle },
};

export default function AdminDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => adminApi.dashboard().then(r => r.data),
  });

  const { data: tenants } = useQuery({
    queryKey: ['admin-tenants'],
    queryFn: () => adminApi.tenants({ per_page: 50 }).then(r => r.data),
  });

  if (isLoading) return (
    <div className="p-6 animate-pulse space-y-4">
      <div className="h-8 bg-gray-200 rounded w-1/3" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-gray-200 rounded-xl" />)}
      </div>
    </div>
  );

  return (
    <div className="vet-page">
      <div className="vet-card p-5 sm:p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border-0 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Panel Super Admin</h1>
          <p className="text-slate-300 text-sm mt-0.5">Gestión global de la plataforma VetSaaS</p>
        </div>
        <Link to="/admin/tenants/new" className="vet-btn-primary">
          <Plus size={18} /> Nueva veterinaria
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total veterinarias', value: data?.total_tenants, icon: Building2, color: 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-blue-500/25' },
          { label: 'Activas', value: data?.active_tenants, icon: CheckCircle, color: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/25' },
          { label: 'En trial', value: data?.trial_tenants, icon: AlertCircle, color: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/25' },
          { label: 'Total usuarios', value: data?.total_users, icon: Users, color: 'bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white shadow-purple-500/25' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="vet-card-hover p-5 flex items-center gap-4">
            <div className={`p-3 rounded-xl shadow-md ${color}`}><Icon size={22} /></div>
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{label}</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-0.5">{value ?? '—'}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tenants list */}
      <div className="vet-table-wrap">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h2 className="font-bold text-slate-900">Veterinarias registradas</h2>
          <Link to="/admin/tenants" className="text-xs font-semibold text-blue-600 hover:underline">Ver todas →</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="vet-table">
            <thead className="vet-thead">
              <tr>
                <th className="px-4 py-3 text-left">Nombre</th>
                <th className="px-4 py-3 text-left">Plan</th>
                <th className="px-4 py-3 text-left">Estado</th>
                <th className="px-4 py-3 text-left">Usuarios</th>
                <th className="px-4 py-3 text-left">Sucursales</th>
                <th className="px-4 py-3 text-left">Acciones</th>
              </tr>
            </thead>
            <tbody className="vet-tbody">
              {tenants?.data?.map((t) => {
                const sc = statusConfig[t.status] || statusConfig.trial;
                const StatusIcon = sc.icon;
                return (
                  <tr key={t.id} className="vet-tr">
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{t.name}</div>
                      <div className="text-xs text-gray-400">{t.subdomain}.vetsaas.com</div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{t.plan?.name || 'Sin plan'}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${sc.color}`}>
                        <StatusIcon size={12} /> {sc.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{t.users_count}</td>
                    <td className="px-4 py-3 text-gray-600">{t.branches_count}</td>
                    <td className="px-4 py-3">
                      <Link to={`/admin/tenants/${t.id}`} className="text-blue-600 text-xs font-semibold hover:underline">
                        Gestionar
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
