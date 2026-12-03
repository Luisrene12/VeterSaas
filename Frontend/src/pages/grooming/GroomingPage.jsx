import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { groomingApi, petsApi } from '../../api';
import toast from 'react-hot-toast';
import SparkKpiCard from '../../components/ui/SparkKpiCard';
import Modal from '../../components/ui/Modal';
import {
  Scissors, Plus, Search, Trash2, CheckCircle2, Clock, Play,
  Calendar, DollarSign, PawPrint, Save, QrCode, Banknote, CreditCard, Wallet
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const PAYMENT_MAP = {
  cash:     { label: 'Efectivo',      cls: 'bg-blue-50 text-blue-700 border-blue-200/70',     icon: Banknote },
  qr:       { label: 'QR',            cls: 'bg-purple-50 text-purple-700 border-purple-200/70', icon: QrCode },
  card:     { label: 'Tarjeta',       cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/70', icon: CreditCard },
  transfer: { label: 'Transferencia', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200/70', icon: Wallet },
};

const SERVICE_OPTIONS = [
  'Baño y Corte',
  'Baño Medicado',
  'Baño Premium',
  'Corte de Uñas',
  'Deslanado',
  'Limpieza de Oídos',
];

const STATUS_MAP = {
  scheduled:   { label: 'Programada',  cls: 'bg-blue-50 text-blue-700 border-blue-200/70' },
  in_progress: { label: 'En espera',   cls: 'bg-amber-50 text-amber-700 border-amber-200/70' },
  completed:   { label: 'Completada',  cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/70' },
  cancelled:   { label: 'Cancelada',   cls: 'bg-rose-50 text-rose-700 border-rose-200/70' },
};

const toLocalDateTime = (d = new Date()) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function GroomingPage() {
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission } = useAuthStore();
  const canCreate = hasPermission('grooming.create');
  const canEdit   = hasPermission('grooming.edit');
  const canDelete = hasPermission('grooming.delete');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');
  const [period, setPeriod] = useState('all'); // all, today, week, month
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    appointment_id: '', pet_id: '', service_type: 'Baño y Corte', groomer_name: '',
    scheduled_at: toLocalDateTime(), price: '80', payment_method: 'cash', notes: '',
  });

  useEffect(() => {
    const apptId = searchParams.get('appointment_id');
    const petId  = searchParams.get('pet_id');
    if (apptId || petId) {
      setForm((prev) => ({
        ...prev,
        appointment_id: apptId || '',
        pet_id: petId || prev.pet_id,
      }));
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const { data, isLoading } = useQuery({
    queryKey: ['grooming', search, statusFilter, serviceFilter],
    queryFn: () => groomingApi.list({
      search: search || undefined,
      status: statusFilter || undefined,
      service_type: serviceFilter || undefined,
    }).then((r) => r.data),
  });

  const { data: petsData } = useQuery({
    queryKey: ['pets-select'],
    queryFn: () => petsApi.list({ per_page: 100 }).then((r) => r.data),
  });
  const pets = petsData?.data || petsData || [];

  const createMut = useMutation({
    mutationFn: (d) => {
      const payload = { ...d };
      if (!payload.appointment_id) delete payload.appointment_id;
      return groomingApi.create(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries(['grooming']);
      qc.invalidateQueries(['appointments']);
      qc.invalidateQueries(['dashboard']);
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

  const allItems = data?.data || [];

  // KPI calculations from real data
  const now = new Date();
  const isSameDay = (d1, d2) =>
    d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();

  // Period filter for table
  const items = allItems.filter((item) => {
    if (period === 'all') return true;
    const dt = new Date(item.scheduled_at);
    if (period === 'today') return isSameDay(dt, now);
    if (period === 'week') {
      const diff = (dt - now) / (1000 * 60 * 60 * 24);
      return diff >= -7 && diff <= 7;
    }
    if (period === 'month') {
      return dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear();
    }
    return true;
  });

  // KPI calculations based on active filter (period)
  const citasHoy = allItems.filter((i) => isSameDay(new Date(i.scheduled_at), now)).length;
  const serviciosRealizados = items.filter((i) => i.status === 'completed').length;
  const ingresosTotales = items
    .filter((i) => i.status !== 'cancelled')
    .reduce((sum, i) => sum + Number(i.price || 0), 0);
  const ingresosHoy = allItems
    .filter((i) => isSameDay(new Date(i.scheduled_at), now) && i.status !== 'cancelled')
    .reduce((sum, i) => sum + Number(i.price || 0), 0);
  const mascotasAtendidas = new Set(items.map((i) => i.pet_id).filter(Boolean)).size;
  const availableServices = Array.from(new Set([...SERVICE_OPTIONS, ...allItems.map((i) => i.service_type).filter(Boolean)]));

  return (
    <div className="vet-page">
      {/* Hero Banner */}
      <div className="vet-hero flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PawPrint size={96} className="pointer-events-none absolute right-64 -top-4 text-blue-300/25 -rotate-12" />
        <PawPrint size={56} className="pointer-events-none absolute left-1/2 bottom-0 text-blue-300/20 rotate-12" />

        <div className="relative z-10 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 text-white flex items-center justify-center shadow-lg shadow-purple-500/30 shrink-0">
            <Scissors size={26} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Peluquería (Grooming)</h1>
            <p className="text-sm text-slate-600">Agenda y control de servicios de estética animal</p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-4">
          <img
            src="/images/pets-hero.jpg"
            alt="Peluquería"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="hidden lg:block h-24 w-auto object-contain mix-blend-multiply -my-5 select-none pointer-events-none rounded-xl"
          />
          {canCreate && (
            <button onClick={() => setModalOpen(true)} className="vet-btn-primary shrink-0">
              <Plus size={17} /> Nueva Cita de Peluquería
            </button>
          )}
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar mascota, dueño o servicio..."
            className="w-full pl-11 pr-4 py-2.5 rounded-full border border-blue-100 bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/15 focus:border-blue-400 text-sm shadow-2xs"
          />
        </div>
        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className="px-4 py-2.5 rounded-full border border-blue-100 bg-white text-sm font-medium text-slate-700 shadow-2xs"
        >
          <option value="">Todos los servicios</option>
          {availableServices.map((srv) => (
            <option key={srv} value={srv}>{srv}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-full border border-blue-100 bg-white text-sm font-medium text-slate-700 shadow-2xs"
        >
          <option value="">Todos los estados</option>
          <option value="scheduled">Programada</option>
          <option value="in_progress">En espera</option>
          <option value="completed">Completada</option>
          <option value="cancelled">Cancelada</option>
        </select>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SparkKpiCard icon={Calendar} label="Citas Hoy" value={citasHoy} trend="↑ Hoy" color="blue" />
        <SparkKpiCard icon={Scissors} label="Servicios Realizados" value={serviciosRealizados} trend="↑ Completados" color="purple" />
        <SparkKpiCard icon={DollarSign} label="Ingresos Totales" value={`Bs ${ingresosTotales.toFixed(2)}`} trend={`Hoy: Bs ${ingresosHoy.toFixed(2)}`} color="green" />
        <SparkKpiCard icon={PawPrint} label="Mascotas Atendidas" value={mascotasAtendidas} trend="↑ Registradas" color="amber" />
      </div>

      {/* Agenda de Peluquería Table */}
      <div className="vet-table-wrap overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-2.5">
            <Calendar size={18} className="text-blue-600" />
            <h2 className="font-bold text-slate-900 text-base">Agenda de Peluquería</h2>
          </div>
          <div className="inline-flex bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            {[
              ['all',   'Todas'],
              ['week',  'Semana'],
              ['month', 'Mes'],
              ['today', 'Hoy'],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPeriod(k)}
                className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                  period === k ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-400">Cargando citas...</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400">
            <Scissors className="mx-auto mb-2 text-blue-200" size={36} />
            No hay citas de peluquería registradas.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="vet-table">
              <thead className="vet-thead">
                <tr>
                  <th className="px-5 py-3.5">Fecha / Hora</th>
                  <th className="px-4 py-3.5">Mascota / Dueño</th>
                  <th className="px-4 py-3.5">Servicio</th>
                  <th className="px-4 py-3.5">Estilista</th>
                  <th className="px-4 py-3.5">Precio</th>
                  <th className="px-4 py-3.5">Pago</th>
                  <th className="px-4 py-3.5">Estado</th>
                  <th className="px-5 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="vet-tbody">
                {items.map((item) => {
                  const st = STATUS_MAP[item.status] || STATUS_MAP.scheduled;
                  const pm = PAYMENT_MAP[item.payment_method] || PAYMENT_MAP.cash;
                  const PmIcon = pm.icon;
                  return (
                    <tr key={item.id} className="vet-tr">
                      <td className="px-5 py-3 whitespace-nowrap text-xs font-medium text-slate-600">
                        {new Date(item.scheduled_at).toLocaleString('es-BO', {
                          weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
                        })}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                            {item.pet?.name?.[0] || 'M'}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">{item.pet?.name}</p>
                            <p className="text-xs text-slate-500">{item.client?.first_name} {item.client?.last_name}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200/70 text-xs font-semibold">
                          <Scissors size={12} /> {item.service_type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700 text-xs font-medium">{item.groomer_name || '—'}</td>
                      <td className="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">Bs {Number(item.price || 0).toFixed(2)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-semibold ${pm.cls}`}>
                          <PmIcon size={11} /> {pm.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-semibold ${st.cls}`}>
                          <Clock size={11} /> {st.label}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {canEdit && item.status === 'scheduled' && (
                            <button
                              onClick={() => statusMut.mutate({ id: item.id, status: 'in_progress' })}
                              title="Iniciar"
                              className="w-8 h-8 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-600 flex items-center justify-center transition-colors"
                            >
                              <Play size={14} />
                            </button>
                          )}
                          {canEdit && (item.status === 'scheduled' || item.status === 'in_progress') && (
                            <button
                              onClick={() => statusMut.mutate({ id: item.id, status: 'completed' })}
                              title="Completar"
                              className="w-8 h-8 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-600 flex items-center justify-center transition-colors"
                            >
                              <CheckCircle2 size={14} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => deleteMut.mutate(item.id)}
                              title="Eliminar"
                              className="w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 bg-slate-50/40">
          <span className="inline-flex items-center gap-1.5">
            <PawPrint size={13} className="text-blue-500" /> Mostrando <strong>{items.length}</strong> de <strong>{allItems.length}</strong> citas
          </span>
        </div>
      </div>

      {/* Modal Nueva Cita de Peluquería */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nueva Cita de Peluquería" size="lg">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(form); }} className="space-y-5">
          {/* Encabezado visual */}
          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-violet-50 via-purple-50 to-blue-50 border border-purple-100">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Scissors size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Programar Servicio de Estética</p>
              <p className="text-xs text-slate-500">Selecciona la mascota, el servicio rápido y el método de pago</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="vet-label">Mascota / Propietario *</label>
              <select required value={form.pet_id} onChange={(e) => setForm({ ...form, pet_id: e.target.value })} className="vet-input">
                <option value="">Seleccionar mascota...</option>
                {pets.map((p) => {
                  const owner = p.owners?.[0] || p.client;
                  return <option key={p.id} value={p.id}>{p.name}{owner ? ` (${owner.first_name} ${owner.last_name})` : ''}</option>;
                })}
              </select>
            </div>
            <div>
              <label className="vet-label">Estilista / Groomer</label>
              <input value={form.groomer_name} onChange={(e) => setForm({ ...form, groomer_name: e.target.value })} className="vet-input" placeholder="Ej. Ana García" />
            </div>
          </div>

          {/* Servicio con chips rápidos */}
          <div className="space-y-2">
            <label className="vet-label">Servicio *</label>
            <div className="flex flex-wrap gap-1.5">
              {SERVICE_OPTIONS.map((srv) => (
                <button
                  key={srv}
                  type="button"
                  onClick={() => setForm({ ...form, service_type: srv })}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                    form.service_type === srv
                      ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-violet-50 hover:border-violet-200'
                  }`}
                >
                  {srv}
                </button>
              ))}
            </div>
            <input required value={form.service_type} onChange={(e) => setForm({ ...form, service_type: e.target.value })} className="vet-input" placeholder="O escribe un servicio personalizado..." />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="vet-label">Fecha y Hora *</label>
              <input required type="datetime-local" value={form.scheduled_at} onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })} className="vet-input" />
            </div>
            <div>
              <label className="vet-label">Precio (Bs) *</label>
              <input required type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="vet-input font-bold text-slate-900" />
            </div>
          </div>

          {/* Selector visual de Método de Pago */}
          <div>
            <label className="vet-label">Método de Pago</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.entries(PAYMENT_MAP).map(([key, cfg]) => {
                const PIcon = cfg.icon;
                const active = form.payment_method === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setForm({ ...form, payment_method: key })}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? `${cfg.cls} ring-2 ring-offset-1 ring-blue-500/30 shadow-xs`
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <PIcon size={15} /> {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="vet-label">Notas / Indicaciones</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="vet-input" placeholder="Ej. Alergia a shampoo fuerte, corte bajo..." />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="text-xs text-slate-500">
              Total a cobrar: <strong className="text-base text-slate-900 ml-1">Bs {Number(form.price || 0).toFixed(2)}</strong>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50">Cancelar</button>
              <button type="submit" disabled={createMut.isPending} className="vet-btn-primary">
                <Save size={16} /> {createMut.isPending ? 'Guardando...' : 'Guardar Cita'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
