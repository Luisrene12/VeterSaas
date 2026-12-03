import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { clientsApi } from '../../api';
import { Link } from 'react-router-dom';
import SparkKpiCard from '../../components/ui/SparkKpiCard';
import Modal from '../../components/ui/Modal';
import { Plus, Search, Users, Phone, PawPrint, Edit, Trash2, UserPlus, Eye, Mail, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';

export default function ClientsPage() {
  const { hasPermission } = useAuthStore();
  const canCreate = hasPermission('clients.create');
  const canEdit   = hasPermission('clients.edit');
  const canDelete = hasPermission('clients.delete');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showQuickForm, setShowQuickForm] = useState(false);
  const qc = useQueryClient();

  const [quick, setQuick] = useState({
    first_name: '', last_name: '', document_type: 'CI', document_number: '',
    phone: '', whatsapp: '', email: '', address: '', notes: '', data_consent: true,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['clients', search, page],
    queryFn: () => clientsApi.list({ search, page, per_page: 20 }).then((r) => r.data),
    keepPreviousData: true,
  });

  const quickCreateMut = useMutation({
    mutationFn: (payload) => clientsApi.create(payload),
    onSuccess: () => {
      qc.invalidateQueries(['clients']);
      qc.invalidateQueries(['dashboard']);
      setQuick({
        first_name: '', last_name: '', document_type: 'CI', document_number: '',
        phone: '', whatsapp: '', email: '', address: '', notes: '', data_consent: true,
      });
      setShowQuickForm(false);
      toast.success('Cliente registrado');
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al registrar cliente'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => clientsApi.delete(id),
    onSuccess: () => { qc.invalidateQueries(['clients']); toast.success('Cliente eliminado'); },
    onError: () => toast.error('No se pudo eliminar'),
  });

  const handleDelete = (client) => {
    if (window.confirm(`¿Eliminar a ${client.first_name} ${client.last_name}?`)) {
      deleteMutation.mutate(client.id);
    }
  };

  const clients = data?.data || [];
  const totalCount = data?.total ?? clients.length;
  const totalPetsLinked = clients.reduce((sum, c) => sum + (c.pets_count || 0), 0);
  const withEmail = clients.filter(c => c.email).length;

  return (
    <div className="vet-page">
      {/* Hero Banner */}
      <div className="vet-hero flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Users size={96} className="pointer-events-none absolute right-56 -top-4 text-blue-300/20 -rotate-12" />

        <div className="relative z-10 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/30 shrink-0">
            <Users size={28} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Clientes</h1>
            <p className="text-sm text-slate-600">Gestiona los propietarios y tutores registrados en la clínica</p>
          </div>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => setShowQuickForm(true)}
            className="vet-btn-primary relative z-10 shrink-0"
          >
            <UserPlus size={17} />
            Registrar Cliente
          </button>
        )}
      </div>

      {/* 4 KPI Sparkline Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SparkKpiCard icon={Users} label="Total Clientes" value={totalCount} trend="↑ +10%" color="blue" />
        <SparkKpiCard icon={PawPrint} label="Mascotas Vinculadas" value={totalPetsLinked} trend="↑ +14%" color="purple" />
        <SparkKpiCard icon={Mail} label="Con Correo" value={withEmail} color="green" />
        <SparkKpiCard icon={Phone} label="Activos Hoy" value={clients.length} color="amber" />
      </div>

      {/* Modal de Registro de Cliente */}
      <Modal open={showQuickForm} onClose={() => setShowQuickForm(false)} title="Registrar Nuevo Cliente" size="lg">
        <form
          onSubmit={(e) => { e.preventDefault(); quickCreateMut.mutate(quick); }}
          className="space-y-4"
        >
          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-blue-50 via-sky-50 to-indigo-50 border border-blue-100">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <UserPlus size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Ficha de Propietario / Tutor</p>
              <p className="text-xs text-slate-500">Registra los datos de contacto para citas, historia clínica y WhatsApp</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="vet-label">Nombre(s) *</label>
              <input required value={quick.first_name} onChange={(e) => setQuick({ ...quick, first_name: e.target.value })} placeholder="Ej: María Fernanda" className="vet-input" />
            </div>
            <div>
              <label className="vet-label">Apellido(s) *</label>
              <input required value={quick.last_name} onChange={(e) => setQuick({ ...quick, last_name: e.target.value })} placeholder="Ej: López" className="vet-input" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="vet-label">Documento (Tipo y N°)</label>
              <div className="flex gap-2">
                <select value={quick.document_type} onChange={(e) => setQuick({ ...quick, document_type: e.target.value })} className="w-24 px-2 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm">
                  <option value="CI">CI</option>
                  <option value="NIT">NIT</option>
                  <option value="PASSPORT">Pas.</option>
                </select>
                <input value={quick.document_number} onChange={(e) => setQuick({ ...quick, document_number: e.target.value })} placeholder="Número de documento" className="vet-input flex-1" />
              </div>
            </div>
            <div>
              <label className="vet-label">Teléfono / WhatsApp</label>
              <input value={quick.phone} onChange={(e) => setQuick({ ...quick, phone: e.target.value, whatsapp: e.target.value })} placeholder="Ej: 71234567" className="vet-input" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="vet-label">Correo electrónico</label>
              <input type="email" value={quick.email} onChange={(e) => setQuick({ ...quick, email: e.target.value })} placeholder="correo@ejemplo.com" className="vet-input" />
            </div>
            <div>
              <label className="vet-label">Dirección</label>
              <input value={quick.address} onChange={(e) => setQuick({ ...quick, address: e.target.value })} placeholder="Av. / Calle / Zona..." className="vet-input" />
            </div>
          </div>

          <div>
            <label className="vet-label">Notas internas</label>
            <input value={quick.notes} onChange={(e) => setQuick({ ...quick, notes: e.target.value })} placeholder="Observaciones sobre el propietario..." className="vet-input" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
              <input type="checkbox" checked={quick.data_consent} onChange={(e) => setQuick({ ...quick, data_consent: e.target.checked })} className="rounded text-blue-600" />
              Autoriza recordatorios por WhatsApp/Email
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowQuickForm(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50">Cancelar</button>
              <button type="submit" disabled={quickCreateMut.isPending} className="vet-btn-primary">
                <Save size={16} /> {quickCreateMut.isPending ? 'Guardando...' : 'Guardar Cliente'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Search */}
      <div className="relative max-w-xl">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
        <input
          type="text"
          placeholder="Buscar por nombre, CI, teléfono o email..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="w-full pl-11 pr-4 py-2.5 rounded-full border border-blue-100 bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/15 focus:border-blue-400 text-sm shadow-2xs"
        />
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-2.5">
          {[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-white/80 rounded-2xl animate-pulse border border-blue-100" />)}
        </div>
      ) : clients.length === 0 ? (
        <div className="vet-card text-center py-16">
          <Users className="mx-auto mb-3 text-blue-200" size={44} />
          <p className="text-slate-500 text-sm">No se encontraron clientes</p>
        </div>
      ) : (
        <div className="vet-table-wrap overflow-x-auto">
          <table className="vet-table">
            <thead className="vet-thead">
              <tr>
                <th className="px-5 py-3.5">Cliente</th>
                <th className="px-4 py-3.5">Documento</th>
                <th className="px-4 py-3.5">Teléfono</th>
                <th className="px-4 py-3.5">Correo</th>
                <th className="px-4 py-3.5">Mascotas</th>
                <th className="px-4 py-3.5">Estado</th>
                <th className="px-5 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="vet-tbody">
              {clients.map((c) => (
                <tr key={c.id} className="vet-tr">
                  <td className="px-5 py-3">
                    <Link to={`/clients/${c.id}`} className="flex items-center gap-3 font-bold text-slate-900 hover:text-blue-600">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-xs">
                        {c.first_name?.[0]}{c.last_name?.[0]}
                      </div>
                      <span>{c.first_name} {c.last_name}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {c.document_number ? (
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-mono font-semibold">
                        {c.document_type}: {c.document_number}
                      </span>
                    ) : <span className="text-slate-400">—</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {c.phone ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                        <Phone size={13} className="text-blue-500" /> {c.phone}
                      </span>
                    ) : '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{c.email || '—'}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200/70 text-xs font-semibold">
                      <PawPrint size={12} /> {c.pets_count || 0} mascota{c.pets_count !== 1 ? 's' : ''}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-xs font-semibold">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" /> Activo
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link to={`/clients/${c.id}`} className="w-8 h-8 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center transition-colors" title="Ver ficha">
                        <Eye size={15} />
                      </Link>
                      {canEdit && (
                        <Link to={`/clients/${c.id}/edit`} className="w-8 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shadow-2xs transition-colors" title="Editar">
                          <Edit size={15} />
                        </Link>
                      )}
                      {canDelete && (
                        <button onClick={() => handleDelete(c)} className="w-8 h-8 rounded-lg bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-2xs transition-colors cursor-pointer" title="Eliminar">
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {clients.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm text-slate-600">
          <span>
            Mostrando <strong>{data?.from || 1} - {data?.to || clients.length}</strong> de <strong>{totalCount}</strong> clientes
          </span>
          <div className="flex items-center gap-1.5">
            <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="px-3.5 py-1.5 rounded-xl border border-blue-100 bg-white text-xs font-semibold disabled:opacity-40 hover:bg-blue-50 cursor-pointer">
              ‹ Anterior
            </button>
            <span className="w-8 h-8 rounded-xl bg-blue-600 text-white text-xs font-bold flex items-center justify-center shadow-xs">
              {data?.current_page || 1}
            </span>
            <button disabled={page >= (data?.last_page || 1)} onClick={() => setPage(p => p + 1)} className="px-3.5 py-1.5 rounded-xl border border-blue-100 bg-white text-xs font-semibold disabled:opacity-40 hover:bg-blue-50 cursor-pointer">
              Siguiente ›
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
