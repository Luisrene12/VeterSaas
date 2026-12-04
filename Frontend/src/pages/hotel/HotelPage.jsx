import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { hotelApi, petsApi } from '../../api';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import {
  BedDouble, Hotel, Plus, Search, Trash2, LogIn, LogOut, Save,
  Calendar, Clock, PawPrint, CheckCircle2, Wallet, Sparkles
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const STATUS_MAP = {
  reserved:    { label: 'Reservado',  cls: 'bg-blue-50 text-blue-700 border-blue-200',       dot: 'bg-blue-500' },
  checked_in:  { label: 'Hospedado',  cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  checked_out: { label: 'Retirado',   cls: 'bg-slate-100 text-slate-600 border-slate-200',   dot: 'bg-slate-400' },
  cancelled:   { label: 'Cancelado',  cls: 'bg-rose-50 text-rose-700 border-rose-200',       dot: 'bg-rose-500' },
};

const FILTER_TABS = [
  { key: '', label: 'Todos' },
  { key: 'reserved', label: 'Reservado' },
  { key: 'checked_in', label: 'Hospedado' },
  { key: 'checked_out', label: 'Retirado' },
  { key: 'cancelled', label: 'Cancelado' },
];

function calcNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 1;
  const diff = Math.ceil((new Date(checkOut) - new Date(checkIn)) / 86400000);
  return Math.max(1, diff);
}

export default function HotelPage() {
  const qc = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canCreate = hasPermission('hotel.create');
  const canEdit = hasPermission('hotel.edit');
  const canDelete = hasPermission('hotel.delete');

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

  const stats = useMemo(() => {
    const checkedIn = items.filter((i) => i.status === 'checked_in').length;
    const reserved = items.filter((i) => i.status === 'reserved').length;
    const checkedOut = items.filter((i) => i.status === 'checked_out').length;
    const estRevenue = items
      .filter((i) => i.status !== 'cancelled')
      .reduce((acc, i) => acc + calcNights(i.check_in_at, i.check_out_at) * Number(i.daily_rate || 0), 0);
    return { checkedIn, reserved, checkedOut, estRevenue };
  }, [items]);

  const previewNights = calcNights(form.check_in_at, form.check_out_at);
  const previewTotal = previewNights * Number(form.daily_rate || 0);

  return (
    <div className="vet-page">
      {/* Hero Header */}
      <div className="vet-hero">
        <div className="pointer-events-none absolute -right-10 -top-10 w-44 h-44 rounded-full bg-amber-400/15 blur-2xl" />
        <div className="pointer-events-none absolute right-24 -bottom-10 w-36 h-36 rounded-full bg-orange-400/15 blur-2xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-lg shadow-amber-500/25 shrink-0">
              <BedDouble size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Hotel y Guardería</h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100/90 text-amber-800 border border-amber-200">
                  <Sparkles size={11} /> Estadías
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-0.5">Control de reservas, habitaciones, alimentación y cuidados diarios</p>
            </div>
          </div>

          {canCreate && (
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white text-sm font-semibold shadow-md shadow-amber-500/25 hover:shadow-lg active:scale-[0.98] transition-all cursor-pointer"
            >
              <Plus size={17} /> Nueva Reserva
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-teal-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <PawPrint size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Hospedados Ahora</p>
            <p className="text-2xl font-extrabold text-slate-900">{stats.checkedIn}</p>
            <p className="text-[11px] font-medium text-emerald-700">en caniles / habitaciones</p>
          </div>
        </div>

        <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50/90 to-sky-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <Calendar size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Reservas Activas</p>
            <p className="text-2xl font-extrabold text-slate-900">{stats.reserved}</p>
            <p className="text-[11px] font-medium text-blue-700">pendientes de check-in</p>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/90 to-orange-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <Wallet size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Ingresos Estimados</p>
            <p className="text-2xl font-extrabold text-slate-900">Bs {stats.estRevenue.toFixed(2)}</p>
            <p className="text-[11px] font-medium text-amber-700">estadías vigentes</p>
          </div>
        </div>

        <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/90 to-slate-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <CheckCircle2 size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Retirados</p>
            <p className="text-2xl font-extrabold text-slate-900">{stats.checkedOut}</p>
            <p className="text-[11px] font-medium text-indigo-700">check-out completados</p>
          </div>
        </div>
      </div>

      {/* Filtros y Búsqueda */}
      <div className="vet-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar mascota, propietario o habitación..."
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

      {/* Tabla de Reservas */}
      <div className="vet-table-wrap">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[...Array(4)].map((_, idx) => (
              <div key={idx} className="h-14 rounded-xl bg-slate-100/80 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center border border-amber-100">
              <Hotel size={26} />
            </div>
            <div>
              <p className="text-base font-bold text-slate-800">Sin reservas registradas</p>
              <p className="text-xs text-slate-500 mt-1">
                {search || statusFilter ? 'No hay resultados con los filtros aplicados.' : 'Registra la primera estadía de hotel o guardería.'}
              </p>
            </div>
            {canCreate && !search && !statusFilter && (
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-xs cursor-pointer"
              >
                <Plus size={15} /> Nueva Reserva
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="vet-table">
              <thead className="vet-thead">
                <tr>
                  <th className="px-4 py-3.5">Habitación</th>
                  <th className="px-4 py-3.5">Mascota / Propietario</th>
                  <th className="px-4 py-3.5">Check-In</th>
                  <th className="px-4 py-3.5">Check-Out</th>
                  <th className="px-4 py-3.5">Tarifa / Total Est.</th>
                  <th className="px-4 py-3.5">Estado</th>
                  <th className="px-4 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="vet-tbody">
                {items.map((item) => {
                  const st = STATUS_MAP[item.status] || STATUS_MAP.reserved;
                  const nights = calcNights(item.check_in_at, item.check_out_at);
                  const totalEst = nights * Number(item.daily_rate || 0);
                  const petInitial = (item.pet?.name || 'M')[0].toUpperCase();

                  return (
                    <tr key={item.id} className="vet-tr">
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200/70 font-mono text-xs font-bold">
                          <BedDouble size={13} /> {item.room_number || '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-700 font-bold text-sm flex items-center justify-center shrink-0">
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
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={13} className="text-slate-400" />
                          {new Date(item.check_in_at).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={13} className="text-slate-400" />
                          {new Date(item.check_out_at).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="font-extrabold text-slate-900">Bs {Number(item.daily_rate || 0).toFixed(2)}<span className="text-[11px] font-medium text-slate-400">/día</span></p>
                        <p className="text-[11px] font-semibold text-amber-700">{nights} {nights === 1 ? 'día' : 'días'} · Bs {totalEst.toFixed(2)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${st.cls}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-1.5">
                        {canEdit && item.status === 'reserved' && (
                          <button
                            onClick={() => statusMut.mutate({ id: item.id, status: 'checked_in' })}
                            title="Registrar ingreso"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <LogIn size={14} /> Check-In
                          </button>
                        )}
                        {canEdit && item.status === 'checked_in' && (
                          <button
                            onClick={() => statusMut.mutate({ id: item.id, status: 'checked_out' })}
                            title="Registrar salida"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <LogOut size={14} /> Check-Out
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

      {/* Modal Nueva Reserva */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nueva Reserva de Hotel" size="md">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(form); }} className="space-y-4">
          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-yellow-50 border border-amber-100">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Hotel size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Reserva de Guardería / Hotel</p>
              <p className="text-xs text-slate-500">Asigna habitación, fechas de ingreso/salida y tarifa diaria</p>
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="vet-label">Habitación / Canil</label>
              <input value={form.room_number} onChange={(e) => setForm({ ...form, room_number: e.target.value })} className="vet-input" placeholder="Ej. Canil 3" />
            </div>
            <div>
              <label className="vet-label">Tarifa diaria (Bs)</label>
              <input type="number" step="0.01" value={form.daily_rate} onChange={(e) => setForm({ ...form, daily_rate: e.target.value })} className="vet-input" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="vet-label">Check-In *</label>
              <input required type="datetime-local" value={form.check_in_at} onChange={(e) => setForm({ ...form, check_in_at: e.target.value })} className="vet-input" />
            </div>
            <div>
              <label className="vet-label">Check-Out *</label>
              <input required type="datetime-local" value={form.check_out_at} onChange={(e) => setForm({ ...form, check_out_at: e.target.value })} className="vet-input" />
            </div>
          </div>

          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-amber-50/70 border border-amber-100 text-xs">
            <span className="font-semibold text-slate-600">Estadía estimada ({previewNights} {previewNights === 1 ? 'día' : 'días'})</span>
            <span className="font-extrabold text-amber-800 text-sm">Bs {previewTotal.toFixed(2)}</span>
          </div>

          <div>
            <label className="vet-label">Indicaciones de alimentación</label>
            <textarea rows={2} value={form.feeding_notes} onChange={(e) => setForm({ ...form, feeding_notes: e.target.value })} className="vet-input" placeholder="Horario, porciones, cuidados..." />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="vet-btn-secondary">Cancelar</button>
            <button type="submit" disabled={createMut.isPending} className="vet-btn-primary">
              <Save size={16} /> {createMut.isPending ? 'Guardando...' : 'Guardar Reserva'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
