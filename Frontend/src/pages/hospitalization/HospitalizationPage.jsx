import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { hospitalizationApi, petsApi } from '../../api';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import { HeartPulse, Plus, Search, Trash2, CheckCircle2, Save } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const STATUS_MAP = {
  active:     { label: 'Internado',   cls: 'bg-rose-50 text-rose-700' },
  discharged: { label: 'Alta Médica', cls: 'bg-emerald-50 text-emerald-700' },
};

export default function HospitalizationPage() {
  const qc = useQueryClient();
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

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-rose-600 text-white flex items-center justify-center shadow-sm">
            <HeartPulse size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Hospitalización</h1>
            <p className="text-sm text-slate-500">Pacientes internados, monitoreo y evolución clínica</p>
          </div>
        </div>
        {useAuthStore.getState().hasPermission('hospitalization.create') && (
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Plus size={17} /> Ingresar Paciente
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar mascota o motivo..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
        >
          <option value="">Todos los estados</option>
          <option value="active">Internado</option>
          <option value="discharged">Alta Médica</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-400">Cargando internaciones...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">No hay pacientes hospitalizados.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Paciente / Dueño</th>
                  <th className="px-4 py-3 text-left">Motivo / Diagnóstico</th>
                  <th className="px-4 py-3 text-left">Veterinario</th>
                  <th className="px-4 py-3 text-left">Ingreso</th>
                  <th className="px-4 py-3 text-left">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const st = STATUS_MAP[item.status] || STATUS_MAP.active;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{item.pet?.name}</p>
                        <p className="text-xs text-slate-500">{item.client?.first_name} {item.client?.last_name}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{item.reason}</td>
                      <td className="px-4 py-3 text-slate-600">{item.veterinarian?.name || '—'}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        {new Date(item.admitted_at).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${st.cls}`}>{st.label}</span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        {useAuthStore.getState().hasPermission('hospitalization.edit') && item.status !== 'discharged' && (
                          <button onClick={() => statusMut.mutate({ id: item.id, status: 'discharged' })} title="Dar de alta" className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50">
                            <CheckCircle2 size={15} />
                          </button>
                        )}
                        {useAuthStore.getState().hasPermission('hospitalization.delete') && (
                          <button onClick={() => deleteMut.mutate(item.id)} title="Eliminar" className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50">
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
