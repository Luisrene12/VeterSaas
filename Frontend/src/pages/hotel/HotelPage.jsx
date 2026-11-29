import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { hotelApi, petsApi } from '../../api';
import toast from 'react-hot-toast';
import { BedDouble, Plus, Search, Trash2, LogIn, LogOut, X } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const STATUS_MAP = {
  reserved:    { label: 'Reservado',  cls: 'bg-blue-50 text-blue-700' },
  checked_in:  { label: 'Hospedado',  cls: 'bg-emerald-50 text-emerald-700' },
  checked_out: { label: 'Retirado',   cls: 'bg-slate-100 text-slate-600' },
  cancelled:   { label: 'Cancelado',  cls: 'bg-rose-50 text-rose-700' },
};

export default function HotelPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    pet_id: '', room_number: 'H-01',
    check_in_at: new Date().toISOString().slice(0, 16),
    check_out_at: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    daily_rate: '100', feeding_notes: '', special_care: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['hotel', search, statusFilter],
    queryFn: () => hotelApi.list({ search: search || undefined, status: statusFilter || undefined }).then((r) => r.data),
  });

  const { data: petsData } = useQuery({
    queryKey: ['pets-select'],
    queryFn: () => petsApi.list({ per_page: 100 }).then((r) => r.data),
  });
  const pets = petsData?.data || petsData || [];

  const createMut = useMutation({
    mutationFn: (d) => hotelApi.create(d),
    onSuccess: () => {
      qc.invalidateQueries(['hotel']);
      toast.success('Reserva de hotel registrada');
      setModalOpen(false);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al guardar'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }) => hotelApi.update(id, { status }),
    onSuccess: () => { qc.invalidateQueries(['hotel']); toast.success('Estado actualizado'); },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => hotelApi.delete(id),
    onSuccess: () => { qc.invalidateQueries(['hotel']); toast.success('Reserva eliminada'); },
  });

  const items = data?.data || [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
            <BedDouble size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Hotel y Guardería</h1>
            <p className="text-sm text-slate-500">Control de reservas, habitaciones y cuidados diarios</p>
          </div>
        </div>
        {useAuthStore.getState().hasPermission('hotel.create') && (
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Plus size={17} /> Nueva Reserva
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar mascota, dueño o habitación..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
        >
          <option value="">Todos los estados</option>
          <option value="reserved">Reservado</option>
          <option value="checked_in">Hospedado</option>
          <option value="checked_out">Retirado</option>
          <option value="cancelled">Cancelado</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-400">Cargando reservas...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">No hay reservas de hotel registradas.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Habitación</th>
                  <th className="px-4 py-3 text-left">Mascota / Dueño</th>
                  <th className="px-4 py-3 text-left">Check-In</th>
                  <th className="px-4 py-3 text-left">Check-Out</th>
                  <th className="px-4 py-3 text-left">Tarifa/Día</th>
                  <th className="px-4 py-3 text-left">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const st = STATUS_MAP[item.status] || STATUS_MAP.reserved;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-800">{item.room_number || '—'}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{item.pet?.name}</p>
                        <p className="text-xs text-slate-500">{item.client?.first_name} {item.client?.last_name}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        {new Date(item.check_in_at).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        {new Date(item.check_out_at).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">Bs {Number(item.daily_rate || 0).toFixed(2)}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${st.cls}`}>{st.label}</span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        {useAuthStore.getState().hasPermission('hotel.edit') && item.status === 'reserved' && (
                          <button onClick={() => statusMut.mutate({ id: item.id, status: 'checked_in' })} title="Registrar ingreso" className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50">
                            <LogIn size={15} />
                          </button>
                        )}
                        {useAuthStore.getState().hasPermission('hotel.edit') && item.status === 'checked_in' && (
                          <button onClick={() => statusMut.mutate({ id: item.id, status: 'checked_out' })} title="Registrar salida" className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50">
                            <LogOut size={15} />
                          </button>
                        )}
                        {useAuthStore.getState().hasPermission('hotel.delete') && (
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
              <h2 className="text-lg font-bold text-slate-900">Nueva Reserva de Hotel</h2>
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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Habitación / Canil</label>
                <input value={form.room_number} onChange={(e) => setForm({ ...form, room_number: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tarifa diaria (Bs)</label>
                <input type="number" step="0.01" value={form.daily_rate} onChange={(e) => setForm({ ...form, daily_rate: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Check-In *</label>
                <input required type="datetime-local" value={form.check_in_at} onChange={(e) => setForm({ ...form, check_in_at: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Check-Out *</label>
                <input required type="datetime-local" value={form.check_out_at} onChange={(e) => setForm({ ...form, check_out_at: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Indicaciones de alimentación</label>
              <textarea rows={2} value={form.feeding_notes} onChange={(e) => setForm({ ...form, feeding_notes: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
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
