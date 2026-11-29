import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { groomingApi, petsApi } from '../../api';
import toast from 'react-hot-toast';
import { Scissors, Plus, Search, Trash2, CheckCircle2, Clock, Play, X } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const STATUS_MAP = {
  scheduled:   { label: 'Programada',  cls: 'bg-blue-50 text-blue-700' },
  in_progress: { label: 'En Proceso',  cls: 'bg-amber-50 text-amber-700' },
  completed:   { label: 'Completada',  cls: 'bg-emerald-50 text-emerald-700' },
  cancelled:   { label: 'Cancelada',   cls: 'bg-rose-50 text-rose-700' },
};

export default function GroomingPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    pet_id: '', service_type: 'Baño y Corte', groomer_name: '',
    scheduled_at: new Date().toISOString().slice(0, 16), price: '80', notes: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['grooming', search, statusFilter],
    queryFn: () => groomingApi.list({ search: search || undefined, status: statusFilter || undefined }).then((r) => r.data),
  });

  const { data: petsData } = useQuery({
    queryKey: ['pets-select'],
    queryFn: () => petsApi.list({ per_page: 100 }).then((r) => r.data),
  });
  const pets = petsData?.data || petsData || [];

  const createMut = useMutation({
    mutationFn: (d) => groomingApi.create(d),
    onSuccess: () => {
      qc.invalidateQueries(['grooming']);
      toast.success('Cita de peluquería registrada');
      setModalOpen(false);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al guardar'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }) => groomingApi.update(id, { status }),
    onSuccess: () => { qc.invalidateQueries(['grooming']); toast.success('Estado actualizado'); },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => groomingApi.delete(id),
    onSuccess: () => { qc.invalidateQueries(['grooming']); toast.success('Eliminado'); },
  });

  const items = data?.data || [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-pink-600 text-white flex items-center justify-center shadow-sm">
            <Scissors size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Peluquería (Grooming)</h1>
            <p className="text-sm text-slate-500">Agenda y control de servicios de estética animal</p>
          </div>
        </div>
        {useAuthStore.getState().hasPermission('grooming.create') && (
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Plus size={17} /> Nueva Cita de Peluquería
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar mascota, dueño o servicio..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
        >
          <option value="">Todos los estados</option>
          <option value="scheduled">Programada</option>
          <option value="in_progress">En Proceso</option>
          <option value="completed">Completada</option>
          <option value="cancelled">Cancelada</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-400">Cargando citas...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">No hay citas de peluquería registradas.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Fecha / Hora</th>
                  <th className="px-4 py-3 text-left">Mascota / Dueño</th>
                  <th className="px-4 py-3 text-left">Servicio</th>
                  <th className="px-4 py-3 text-left">Estilista</th>
                  <th className="px-4 py-3 text-left">Precio</th>
                  <th className="px-4 py-3 text-left">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const st = STATUS_MAP[item.status] || STATUS_MAP.scheduled;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {new Date(item.scheduled_at).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{item.pet?.name}</p>
                        <p className="text-xs text-slate-500">{item.client?.first_name} {item.client?.last_name}</p>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{item.service_type}</td>
                      <td className="px-4 py-3 text-slate-600">{item.groomer_name || '—'}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">Bs {Number(item.price || 0).toFixed(2)}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${st.cls}`}>{st.label}</span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        {useAuthStore.getState().hasPermission('grooming.edit') && item.status === 'scheduled' && (
                          <button onClick={() => statusMut.mutate({ id: item.id, status: 'in_progress' })} title="Iniciar" className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50">
                            <Play size={15} />
                          </button>
                        )}
                        {useAuthStore.getState().hasPermission('grooming.edit') && (item.status === 'scheduled' || item.status === 'in_progress') && (
                          <button onClick={() => statusMut.mutate({ id: item.id, status: 'completed' })} title="Completar" className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50">
                            <CheckCircle2 size={15} />
                          </button>
                        )}
                        {useAuthStore.getState().hasPermission('grooming.delete') && (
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => { e.preventDefault(); createMut.mutate(form); }}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Nueva Cita de Peluquería</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mascota *</label>
              <select required value={form.pet_id} onChange={(e) => setForm({ ...form, pet_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm">
                <option value="">Seleccionar mascota...</option>
                {pets.map((p) => {
                  const owner = p.owners?.[0] || p.client;
                  return <option key={p.id} value={p.id}>{p.name}{owner ? ` (${owner.first_name} ${owner.last_name})` : ''}</option>;
                })}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Servicio *</label>
              <input required value={form.service_type} onChange={(e) => setForm({ ...form, service_type: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" placeholder="Ej. Baño medicado + corte" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha y Hora *</label>
                <input required type="datetime-local" value={form.scheduled_at} onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Precio (Bs)</label>
                <input type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Estilista / Groomer</label>
              <input value={form.groomer_name} onChange={(e) => setForm({ ...form, groomer_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" placeholder="Nombre del estilista" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notas</label>
              <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border text-sm">Cancelar</button>
              <button type="submit" disabled={createMut.isPending} className="px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700">
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
