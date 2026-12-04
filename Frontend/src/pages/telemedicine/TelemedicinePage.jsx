import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { telemedicineApi, petsApi } from '../../api';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import {
  Video, Plus, ExternalLink, CheckCircle2, Trash2, Search,
  Calendar, Clock, Sparkles, Save, PlayCircle, Link2
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const STATUS_MAP = {
  scheduled:   { label: 'Programada', cls: 'bg-blue-50 text-blue-700 border-blue-200',       dot: 'bg-blue-500' },
  in_progress: { label: 'En Curso',   cls: 'bg-amber-50 text-amber-700 border-amber-200',     dot: 'bg-amber-500 animate-pulse' },
  completed:   { label: 'Finalizada', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  cancelled:   { label: 'Cancelada',  cls: 'bg-rose-50 text-rose-700 border-rose-200',       dot: 'bg-rose-500' },
};

const FILTER_TABS = [
  { key: '', label: 'Todas' },
  { key: 'scheduled', label: 'Programadas' },
  { key: 'in_progress', label: 'En Curso' },
  { key: 'completed', label: 'Finalizadas' },
];

export default function TelemedicinePage() {
  const qc = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canCreate = hasPermission('telemedicine.create');
  const canEdit = hasPermission('telemedicine.edit');
  const canDelete = hasPermission('telemedicine.delete');

  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState({
    pet_id: '', title: 'Control Veterinario Online',
    scheduled_at: new Date().toISOString().slice(0, 16), notes: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['telemedicine'],
    queryFn: () => telemedicineApi.list().then((r) => r.data),
  });

  const { data: petsData } = useQuery({
    queryKey: ['pets-select'],
    queryFn: () => petsApi.list({ per_page: 100 }).then((r) => r.data),
  });
  const pets = petsData?.data || petsData || [];

  const createMut = useMutation({
    mutationFn: (d) => telemedicineApi.create(d),
    onSuccess: () => {
      qc.invalidateQueries(['telemedicine']);
      toast.success('Videoconsulta programada');
      setModalOpen(false);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al crear'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }) => telemedicineApi.update(id, { status }),
    onSuccess: () => { qc.invalidateQueries(['telemedicine']); toast.success('Estado actualizado'); },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => telemedicineApi.delete(id),
    onSuccess: () => { qc.invalidateQueries(['telemedicine']); toast.success('Eliminada'); },
  });

  const items = data?.data || [];

  const stats = useMemo(() => {
    const scheduled = items.filter((i) => i.status === 'scheduled').length;
    const inProgress = items.filter((i) => i.status === 'in_progress').length;
    const completed = items.filter((i) => i.status === 'completed').length;
    return { scheduled, inProgress, completed, total: items.length };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (statusFilter && i.status !== statusFilter) return false;
      if (!q) return true;
      const ownerName = `${i.client?.first_name || ''} ${i.client?.last_name || ''}`.toLowerCase();
      return (
        (i.title || '').toLowerCase().includes(q) ||
        (i.pet?.name || '').toLowerCase().includes(q) ||
        ownerName.includes(q)
      );
    });
  }, [items, search, statusFilter]);

  return (
    <div className="vet-page">
      {/* Hero Header */}
      <div className="vet-hero">
        <div className="pointer-events-none absolute -right-10 -top-10 w-44 h-44 rounded-full bg-violet-400/15 blur-2xl" />
        <div className="pointer-events-none absolute right-24 -bottom-10 w-36 h-36 rounded-full bg-purple-400/15 blur-2xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 text-white flex items-center justify-center shadow-lg shadow-violet-500/25 shrink-0">
              <Video size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Telemedicina</h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-violet-100/90 text-violet-800 border border-violet-200">
                  <Sparkles size={11} /> Consultas Online
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-0.5">Videoconsultas remotas, enlaces de sala virtual y seguimiento con propietarios</p>
            </div>
          </div>

          {canCreate && (
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white text-sm font-semibold shadow-md shadow-violet-500/25 hover:shadow-lg active:scale-[0.98] transition-all cursor-pointer"
            >
              <Plus size={17} /> Nueva Videoconsulta
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50/90 to-sky-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <Calendar size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Programadas</p>
            <p className="text-2xl font-extrabold text-slate-900">{stats.scheduled}</p>
            <p className="text-[11px] font-medium text-blue-700">próximas videollamadas</p>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/90 to-orange-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <PlayCircle size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">En Curso</p>
            <p className="text-2xl font-extrabold text-slate-900">{stats.inProgress}</p>
            <p className="text-[11px] font-medium text-amber-700">salas activas ahora</p>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-teal-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Finalizadas</p>
            <p className="text-2xl font-extrabold text-slate-900">{stats.completed}</p>
            <p className="text-[11px] font-medium text-emerald-700">atenciones completadas</p>
          </div>
        </div>

        <div className="rounded-2xl border border-violet-200/80 bg-gradient-to-br from-violet-50/90 to-purple-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-violet-100 text-violet-600 flex items-center justify-center shrink-0">
            <Video size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Total Sesiones</p>
            <p className="text-2xl font-extrabold text-slate-900">{stats.total}</p>
            <p className="text-[11px] font-medium text-violet-700">historial de telemedicina</p>
          </div>
        </div>
      </div>

      {/* Filtros y Búsqueda */}
      <div className="vet-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título, mascota o propietario..."
            className="vet-input pl-10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl">
          {FILTER_TABS.map((t) => (
            <button
              key={t.key || 'all'}
              onClick={() => setStatusFilter(t.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                statusFilter === t.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabla de Sesiones */}
      <div className="vet-table-wrap">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[...Array(4)].map((_, idx) => (
              <div key={idx} className="h-14 rounded-xl bg-slate-100/80 animate-pulse" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center border border-violet-100">
              <Video size={26} />
            </div>
            <div>
              <p className="text-base font-bold text-slate-800">Sin sesiones de telemedicina</p>
              <p className="text-xs text-slate-500 mt-1">
                {search || statusFilter ? 'No hay sesiones que coincidan con tu búsqueda.' : 'Programa tu primera videoconsulta con un propietario.'}
              </p>
            </div>
            {canCreate && !search && !statusFilter && (
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
              >
                <Plus size={15} /> Nueva Videoconsulta
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="vet-table">
              <thead className="vet-thead">
                <tr>
                  <th className="px-4 py-3.5">Fecha / Hora</th>
                  <th className="px-4 py-3.5">Título / Notas</th>
                  <th className="px-4 py-3.5">Mascota / Propietario</th>
                  <th className="px-4 py-3.5">Sala Virtual</th>
                  <th className="px-4 py-3.5">Estado</th>
                  <th className="px-4 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="vet-tbody">
                {filteredItems.map((item) => {
                  const st = STATUS_MAP[item.status] || STATUS_MAP.scheduled;
                  const petInitial = (item.pet?.name || 'V')[0].toUpperCase();

                  return (
                    <tr key={item.id} className="vet-tr">
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <Clock size={13} className="text-violet-500" />
                          {new Date(item.scheduled_at).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-slate-900">{item.title}</p>
                        {item.notes && <p className="text-xs text-slate-500 truncate max-w-xs mt-0.5">{item.notes}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-100 to-purple-100 text-violet-700 font-bold text-sm flex items-center justify-center shrink-0">
                            {petInitial}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">{item.pet?.name}</p>
                            <p className="text-xs text-slate-500 truncate">
                              {item.client?.first_name} {item.client?.last_name}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {item.meeting_url ? (
                          <a
                            href={item.meeting_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-50 text-violet-700 hover:bg-violet-100 border border-violet-200/80 text-xs font-bold transition-colors"
                          >
                            <Link2 size={13} /> Unirse <ExternalLink size={12} />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${st.cls}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-1.5">
                        {canEdit && item.status !== 'completed' && (
                          <button
                            onClick={() => statusMut.mutate({ id: item.id, status: 'completed' })}
                            title="Finalizar videoconsulta"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <CheckCircle2 size={14} /> Finalizar
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => deleteMut.mutate(item.id)}
                            title="Eliminar"
                            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Nueva Videoconsulta */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nueva Videoconsulta" size="md">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(form); }} className="space-y-4">
          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-violet-50 via-purple-50 to-fuchsia-50 border border-violet-100">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Video size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Programar Consulta Online</p>
              <p className="text-xs text-slate-500">Se generará automáticamente el enlace de sala virtual</p>
            </div>
          </div>

          <div>
            <label className="vet-label">Mascota *</label>
            <select required value={form.pet_id} onChange={(e) => setForm({ ...form, pet_id: e.target.value })} className="vet-input">
              <option value="">Seleccionar mascota...</option>
              {pets.map((p) => {
                const owner = p.owners?.[0] || p.client;
                return <option key={p.id} value={p.id}>{p.name}{owner ? ` (${owner.first_name} ${owner.last_name})` : ''}</option>;
              })}
            </select>
          </div>
          <div>
            <label className="vet-label">Título *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="vet-input" />
          </div>
          <div>
            <label className="vet-label">Fecha y Hora *</label>
            <input required type="datetime-local" value={form.scheduled_at} onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })} className="vet-input" />
          </div>
          <div>
            <label className="vet-label">Notas previas</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="vet-input" placeholder="Motivo de la consulta o indicaciones..." />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="vet-btn-secondary">Cancelar</button>
            <button
              type="submit"
              disabled={createMut.isPending}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white text-sm font-semibold shadow-md shadow-violet-500/25 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
            >
              <Save size={16} /> {createMut.isPending ? 'Programando...' : 'Programar'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
