import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { hospitalizationApi, petsApi } from '../../api';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import {
  HeartPulse, Plus, Search, Trash2, CheckCircle2, Save,
  Activity, Stethoscope, Clock, ClipboardList
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const STATUS_MAP = {
  active:     { label: 'Internado',   cls: 'bg-rose-50 text-rose-700 border-rose-200',       dot: 'bg-rose-500 animate-pulse' },
  discharged: { label: 'Alta Médica', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
};

const FILTER_TABS = [
  { key: '', label: 'Todos' },
  { key: 'active', label: 'Internados' },
  { key: 'discharged', label: 'Alta Médica' },
];

export default function HospitalizationPage() {
  const qc = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canCreate = hasPermission('hospitalization.create');
  const canEdit = hasPermission('hospitalization.edit');
  const canDelete = hasPermission('hospitalization.delete');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    pet_id: '', reason: '', admission_notes: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['hospitalization', search, statusFilter],
    queryFn: () => hospitalizationApi.list({ search: search || undefined, status: statusFilter || undefined }).then((r) => r.data),
  });

  const { data: petsData } = useQuery({
    queryKey: ['pets-select'],
    queryFn: () => petsApi.list({ per_page: 100 }).then((r) => r.data),
  });
  const pets = petsData?.data || petsData || [];

  const createMut = useMutation({
    mutationFn: (d) => hospitalizationApi.create(d),
    onSuccess: () => {
      qc.invalidateQueries(['hospitalization']);
      toast.success('Internación registrada');
      setForm({ pet_id: '', reason: '', admission_notes: '' });
      setModalOpen(false);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al registrar'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }) => hospitalizationApi.update(id, { status }),
    onSuccess: () => { qc.invalidateQueries(['hospitalization']); toast.success('Estado actualizado'); },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => hospitalizationApi.delete(id),
    onSuccess: () => { qc.invalidateQueries(['hospitalization']); toast.success('Registro eliminado'); },
  });

  const items = data?.data || [];

  const stats = useMemo(() => {
    const active = items.filter((i) => i.status === 'active').length;
    const discharged = items.filter((i) => i.status === 'discharged').length;
    return { active, discharged, total: items.length };
  }, [items]);

  return (
    <div className="vet-page">
      {/* Hero Header */}
      <div className="vet-hero">
        <div className="pointer-events-none absolute -right-10 -top-10 w-44 h-44 rounded-full bg-rose-400/15 blur-2xl" />
        <div className="pointer-events-none absolute right-24 -bottom-10 w-36 h-36 rounded-full bg-pink-400/15 blur-2xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center shadow-lg shadow-rose-500/25 shrink-0">
              <HeartPulse size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Hospitalización</h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100/90 text-rose-800 border border-rose-200">
                  <Activity size={11} /> Monitoreo Clínico
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-0.5">Control de pacientes internados, evolución médica y altas hospitalarias</p>
            </div>
          </div>

          {canCreate && (
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white text-sm font-semibold shadow-md shadow-rose-500/25 hover:shadow-lg active:scale-[0.98] transition-all cursor-pointer"
            >
              <Plus size={17} /> Ingresar Paciente
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50/90 to-pink-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <HeartPulse size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Internados Actualmente</p>
            <p className="text-2xl font-extrabold text-slate-900">{stats.active}</p>
            <p className="text-[11px] font-medium text-rose-700">bajo observación activa</p>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-teal-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Altas Médicas</p>
            <p className="text-2xl font-extrabold text-slate-900">{stats.discharged}</p>
            <p className="text-[11px] font-medium text-emerald-700">pacientes recuperados</p>
          </div>
        </div>

        <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50/90 to-sky-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <ClipboardList size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Total Ingresos</p>
            <p className="text-2xl font-extrabold text-slate-900">{stats.total}</p>
            <p className="text-[11px] font-medium text-blue-700">registros hospitalarios</p>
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
            placeholder="Buscar mascota, propietario o motivo..."
            className="vet-input pl-10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl">
          {FILTER_TABS.map((t) => (
            <button
              key={t.key || 'all'}
              onClick={() => setStatusFilter(t.key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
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

      {/* Tabla de Hospitalización */}
      <div className="vet-table-wrap">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[...Array(4)].map((_, idx) => (
              <div key={idx} className="h-14 rounded-xl bg-slate-100/80 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center border border-rose-100">
              <HeartPulse size={26} />
            </div>
            <div>
              <p className="text-base font-bold text-slate-800">Sin pacientes hospitalizados</p>
              <p className="text-xs text-slate-500 mt-1">
                {search || statusFilter ? 'No hay resultados con los filtros actuales.' : 'Registra el ingreso de un paciente para seguimiento clínico.'}
              </p>
            </div>
            {canCreate && !search && !statusFilter && (
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold shadow-xs cursor-pointer"
              >
                <Plus size={15} /> Ingresar Paciente
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="vet-table">
              <thead className="vet-thead">
                <tr>
                  <th className="px-4 py-3.5">Paciente / Propietario</th>
                  <th className="px-4 py-3.5">Motivo / Diagnóstico</th>
                  <th className="px-4 py-3.5">Veterinario</th>
                  <th className="px-4 py-3.5">Fecha de Ingreso</th>
                  <th className="px-4 py-3.5">Estado</th>
                  <th className="px-4 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="vet-tbody">
                {items.map((item) => {
                  const st = STATUS_MAP[item.status] || STATUS_MAP.active;
                  const petInitial = (item.pet?.name || 'P')[0].toUpperCase();

                  return (
                    <tr key={item.id} className="vet-tr">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-100 to-pink-100 text-rose-700 font-bold text-sm flex items-center justify-center shrink-0">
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
                        <p className="font-semibold text-slate-800">{item.reason}</p>
                        {item.admission_notes && (
                          <p className="text-xs text-slate-500 truncate max-w-xs mt-0.5">{item.admission_notes}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                          <Stethoscope size={13} className="text-rose-500" />
                          {item.veterinarian?.name || 'Sin asignar'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={13} className="text-slate-400" />
                          {new Date(item.admitted_at).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${st.cls}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-1.5">
                        {canEdit && item.status !== 'discharged' && (
                          <button
                            onClick={() => statusMut.mutate({ id: item.id, status: 'discharged' })}
                            title="Dar de alta médica"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <CheckCircle2 size={14} /> Dar Alta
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

      {/* Modal Ingreso */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Ingresar a Hospitalización" size="md">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(form); }} className="space-y-4">
          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-rose-50 via-pink-50 to-orange-50 border border-rose-100">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <HeartPulse size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Ingreso de Paciente Internado</p>
              <p className="text-xs text-slate-500">Registra el motivo clínico y notas de monitoreo</p>
            </div>
          </div>
          <div>
            <label className="vet-label">Paciente *</label>
            <select required value={form.pet_id} onChange={(e) => setForm({ ...form, pet_id: e.target.value })} className="vet-input">
              <option value="">Seleccionar mascota...</option>
              {pets.map((p) => {
                const owner = p.owners?.[0] || p.client;
                return <option key={p.id} value={p.id}>{p.name}{owner ? ` (${owner.first_name} ${owner.last_name})` : ''}</option>;
              })}
            </select>
          </div>
          <div>
            <label className="vet-label">Motivo / Diagnóstico *</label>
            <input required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="vet-input" placeholder="Ej. Observación post-operatoria" />
          </div>
          <div>
            <label className="vet-label">Notas de ingreso</label>
            <textarea rows={3} value={form.admission_notes} onChange={(e) => setForm({ ...form, admission_notes: e.target.value })} className="vet-input" placeholder="Medicación, fluidoterapia, dieta..." />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="vet-btn-secondary">Cancelar</button>
            <button type="submit" disabled={createMut.isPending} className="vet-btn-primary">
              <Save size={16} /> {createMut.isPending ? 'Ingresando...' : 'Ingresar Paciente'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
