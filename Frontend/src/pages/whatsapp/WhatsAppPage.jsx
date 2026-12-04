import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { whatsappApi, clientsApi } from '../../api';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import {
  MessageCircle, Plus, Send, Trash2, QrCode, Smartphone,
  CheckCircle2, Unplug, RefreshCw, AlertCircle, Search, Clock,
  AlertTriangle, Sparkles, Phone
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const STATUS_MAP = {
  sent:    { label: 'Enviado',   cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  pending: { label: 'Pendiente', cls: 'bg-amber-50 text-amber-700 border-amber-200',       dot: 'bg-amber-500' },
  failed:  { label: 'Fallido',   cls: 'bg-rose-50 text-rose-700 border-rose-200',         dot: 'bg-rose-500' },
};

const TYPE_LABELS = {
  appointment_reminder: 'Recordatorio de Cita',
  vaccine_reminder:     'Recordatorio de Vacuna',
  custom:               'Personalizado',
};

const FILTER_TABS = [
  { key: '', label: 'Todos' },
  { key: 'sent', label: 'Enviados' },
  { key: 'pending', label: 'Pendientes' },
  { key: 'failed', label: 'Fallidos' },
];

export default function WhatsAppPage() {
  const qc = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canCreate = hasPermission('whatsapp.create');
  const canDelete = hasPermission('whatsapp.delete');

  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [clinicPhone, setClinicPhone] = useState('');
  const [form, setForm] = useState({
    client_id: '', recipient_name: '', phone: '',
    type: 'appointment_reminder',
    message: 'Hola, le recordamos su próxima cita en nuestra clínica veterinaria.',
    send_now: true,
  });

  // ── Sesión WhatsApp QR ────────────────────────────────────────────────────
  const { data: sessionRes, isLoading: loadingSession, refetch: refetchSession } = useQuery({
    queryKey: ['whatsapp-session'],
    queryFn: () => whatsappApi.sessionStatus().then((r) => r.data),
    refetchInterval: (query) => {
      const st = query.state.data?.session?.status;
      return (st === 'qr' || st === 'connecting') ? 2500 : false;
    },
  });

  const session = sessionRes?.session;
  const qrImage = sessionRes?.qr;
  const gwError = sessionRes?.last_error;
  const isConnected = session?.status === 'connected';
  const isWaitingQr = session?.status === 'qr' || session?.status === 'connecting';

  useEffect(() => {
    if (session?.registered_phone && !clinicPhone) {
      setClinicPhone(session.registered_phone);
    } else if (session?.connected_phone && !clinicPhone) {
      setClinicPhone(session.connected_phone);
    }
  }, [session?.registered_phone, session?.connected_phone]);

  const connectMut = useMutation({
    mutationFn: (d) => whatsappApi.connectSession(d).then((r) => r.data),
    onSuccess: (res) => {
      qc.setQueryData(['whatsapp-session'], res);
      if (res?.session?.status === 'connected') {
        toast.success('WhatsApp conectado correctamente');
      } else if (res?.qr) {
        toast.success('Escanea el código QR desde tu celular');
      } else if (res?.last_error) {
        toast.error(res.last_error);
      }
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al generar QR'),
  });

  const disconnectMut = useMutation({
    mutationFn: () => whatsappApi.disconnectSession().then((r) => r.data),
    onSuccess: (res) => {
      qc.setQueryData(['whatsapp-session'], res);
      toast.success('WhatsApp desvinculado');
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al desvincular'),
  });

  // ── Lista de mensajes y clientes ──────────────────────────────────────────
  const { data, isLoading } = useQuery({
    queryKey: ['whatsapp'],
    queryFn: () => whatsappApi.list().then((r) => r.data),
  });

  const { data: clientsData } = useQuery({
    queryKey: ['clients-select'],
    queryFn: () => clientsApi.list({ per_page: 100 }).then((r) => r.data),
  });
  const clients = clientsData?.data || clientsData || [];

  const createMut = useMutation({
    mutationFn: (d) => whatsappApi.create(d),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries(['whatsapp']);
      toast.success(vars.send_now ? 'Mensaje enviado por WhatsApp' : 'Guardado como pendiente');
      setModalOpen(false);
    },
    onError: (e) => {
      qc.invalidateQueries(['whatsapp']);
      toast.error(e.response?.data?.message || 'Error al enviar mensaje');
    },
  });

  const sendMut = useMutation({
    mutationFn: (id) => whatsappApi.send(id),
    onSuccess: () => { qc.invalidateQueries(['whatsapp']); toast.success('Mensaje enviado por WhatsApp'); },
    onError: (e) => {
      qc.invalidateQueries(['whatsapp']);
      toast.error(e.response?.data?.message || 'No se pudo enviar');
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => whatsappApi.delete(id),
    onSuccess: () => { qc.invalidateQueries(['whatsapp']); toast.success('Eliminado'); },
  });

  const handleClientChange = (cid) => {
    const found = clients.find((c) => String(c.id) === String(cid));
    setForm({
      ...form,
      client_id: cid,
      recipient_name: found ? `${found.first_name} ${found.last_name}` : form.recipient_name,
      phone: found?.whatsapp || found?.phone || form.phone,
    });
  };

  const handleConnect = (e) => {
    e.preventDefault();
    connectMut.mutate({ registered_phone: clinicPhone });
  };

  const items = data?.data || [];

  const stats = useMemo(() => {
    const sent = items.filter((i) => i.status === 'sent').length;
    const pending = items.filter((i) => i.status === 'pending').length;
    const failed = items.filter((i) => i.status === 'failed').length;
    return { sent, pending, failed };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (statusFilter && i.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (i.recipient_name || '').toLowerCase().includes(q) ||
        (i.phone || '').toLowerCase().includes(q) ||
        (i.message || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  return (
    <div className="vet-page">
      {/* Hero Header */}
      <div className="vet-hero">
        <div className="pointer-events-none absolute -right-10 -top-10 w-44 h-44 rounded-full bg-emerald-400/15 blur-2xl" />
        <div className="pointer-events-none absolute right-24 -bottom-10 w-36 h-36 rounded-full bg-teal-400/15 blur-2xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25 shrink-0">
              <MessageCircle size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Recordatorios WhatsApp</h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100/90 text-emerald-800 border border-emerald-200">
                  <Sparkles size={11} /> Mensajería Directa
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-0.5">Vincula el WhatsApp de la clínica por QR y envía recordatorios automáticos o directos</p>
            </div>
          </div>

          {canCreate && (
            <button
              onClick={() => setModalOpen(true)}
              className="vet-btn-emerald"
            >
              <Plus size={17} /> Nuevo Mensaje
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`rounded-2xl border p-4 flex items-center gap-3.5 shadow-2xs ${
          isConnected
            ? 'border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-teal-50/70'
            : isWaitingQr
              ? 'border-amber-200/80 bg-gradient-to-br from-amber-50/90 to-yellow-50/70'
              : 'border-slate-200/80 bg-gradient-to-br from-slate-50/90 to-blue-50/40'
        }`}>
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
            isConnected ? 'bg-emerald-100 text-emerald-600' : isWaitingQr ? 'bg-amber-100 text-amber-600' : 'bg-slate-200/80 text-slate-600'
          }`}>
            <Smartphone size={21} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-600">Sesión Clínica</p>
            <p className="text-lg font-extrabold text-slate-900 truncate">
              {loadingSession ? 'Verificando...' : isConnected ? 'Vinculado' : isWaitingQr ? 'Esperando QR' : 'Sin vincular'}
            </p>
            <p className="text-[11px] font-medium text-slate-500 truncate">
              {isConnected && session?.connected_phone ? `+${session.connected_phone}` : 'escaneo por código QR'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-green-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Enviados</p>
            <p className="text-2xl font-extrabold text-slate-900">{stats.sent}</p>
            <p className="text-[11px] font-medium text-emerald-700">entregados al cliente</p>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/90 to-orange-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <Clock size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Pendientes</p>
            <p className="text-2xl font-extrabold text-slate-900">{stats.pending}</p>
            <p className="text-[11px] font-medium text-amber-700">en cola de envío</p>
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50/90 to-pink-50/70 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle size={21} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Fallidos</p>
            <p className="text-2xl font-extrabold text-slate-900">{stats.failed}</p>
            <p className="text-[11px] font-medium text-rose-700">requieren reintento</p>
          </div>
        </div>
      </div>

      {/* Tarjeta de vinculación QR */}
      <div className="vet-card p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Smartphone size={18} />
              </span>
              <h2 className="font-extrabold text-slate-900 text-base">Conexión WhatsApp de la Clínica</h2>
              {loadingSession ? (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-500 border border-slate-200">Verificando...</span>
              ) : isConnected ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 size={13} /> Vinculado
                </span>
              ) : isWaitingQr ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                  <RefreshCw size={12} className="animate-spin" /> Esperando escaneo QR
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                  <AlertCircle size={13} /> Sin vincular
                </span>
              )}
            </div>

            {isConnected ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">
                  Tu WhatsApp está conectado y listo para enviar mensajes directos y recordatorios a tus clientes.
                </p>
                <div className="flex flex-wrap gap-2.5 text-xs">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                    <Phone size={13} /> Número vinculado: +{session.connected_phone} {session.push_name ? `(${session.push_name})` : ''}
                  </div>
                  {session.registered_phone && (
                    <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 font-medium">
                      Número guardado: {session.registered_phone}
                    </div>
                  )}
                </div>
                {canCreate && (
                  <div className="pt-1">
                    <button
                      onClick={() => disconnectMut.mutate()}
                      disabled={disconnectMut.isPending}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 transition-colors cursor-pointer"
                    >
                      <Unplug size={14} /> {disconnectMut.isPending ? 'Desvinculando...' : 'Desvincular número'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleConnect} className="space-y-3">
                <p className="text-xs text-slate-500 leading-relaxed">
                  1. Ingresa el número de celular de la clínica (ej. <span className="font-mono font-semibold text-slate-700">70000000</span> o <span className="font-mono font-semibold text-slate-700">59170000000</span>).
                  {' '}2. Presiona <strong>Guardar y Generar QR</strong> y escanéalo desde WhatsApp (<em>Dispositivos vinculados → Vincular dispositivo</em>).
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    required
                    value={clinicPhone}
                    onChange={(e) => setClinicPhone(e.target.value)}
                    placeholder="Ej: 59170000000"
                    className="vet-input font-mono w-56"
                  />
                  {canCreate && (
                    <button
                      type="submit"
                      disabled={connectMut.isPending}
                      className="vet-btn-emerald"
                    >
                      <QrCode size={16} />
                      {connectMut.isPending ? 'Generando QR...' : isWaitingQr ? 'Actualizar QR' : 'Guardar y Generar QR'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => refetchSession()}
                    className="vet-btn-secondary"
                  >
                    <RefreshCw size={14} /> Verificar estado
                  </button>
                </div>
                {gwError && (
                  <p className="text-xs text-rose-600 font-medium">{gwError}</p>
                )}
              </form>
            )}
          </div>

          {/* Código QR */}
          {!isConnected && qrImage && (
            <div className="flex flex-col items-center p-4 rounded-2xl bg-gradient-to-br from-emerald-50/70 to-teal-50/70 border border-emerald-200 shrink-0 shadow-xs">
              <img src={qrImage} alt="Código QR WhatsApp" className="w-44 h-44 rounded-xl bg-white p-2 border border-emerald-100 shadow-2xs" />
              <span className="text-[11px] font-bold text-emerald-800 mt-2.5 flex items-center gap-1">
                <QrCode size={12} /> Escanea con tu celular
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Filtros de Historial */}
      <div className="vet-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar destinatario, teléfono o mensaje..."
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

      {/* Tabla de mensajes */}
      <div className="vet-table-wrap">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[...Array(4)].map((_, idx) => (
              <div key={idx} className="h-14 rounded-xl bg-slate-100/80 animate-pulse" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
              <MessageCircle size={26} />
            </div>
            <div>
              <p className="text-base font-bold text-slate-800">Sin mensajes registrados</p>
              <p className="text-xs text-slate-500 mt-1">
                {search || statusFilter ? 'No hay mensajes que coincidan con tu búsqueda.' : 'Envía tu primer recordatorio por WhatsApp a un cliente.'}
              </p>
            </div>
            {canCreate && !search && !statusFilter && (
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
              >
                <Plus size={15} /> Nuevo Mensaje
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="vet-table">
              <thead className="vet-thead">
                <tr>
                  <th className="px-4 py-3.5">Destinatario</th>
                  <th className="px-4 py-3.5">Teléfono</th>
                  <th className="px-4 py-3.5">Mensaje</th>
                  <th className="px-4 py-3.5">Estado</th>
                  <th className="px-4 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="vet-tbody">
                {filteredItems.map((item) => {
                  const st = STATUS_MAP[item.status] || STATUS_MAP.pending;
                  const initial = (item.recipient_name || 'C')[0].toUpperCase();

                  return (
                    <tr key={item.id} className="vet-tr">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-700 font-bold text-sm flex items-center justify-center shrink-0">
                            {initial}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">{item.recipient_name || 'Cliente'}</p>
                            {item.type && (
                              <p className="text-[11px] font-medium text-slate-500">{TYPE_LABELS[item.type] || item.type}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
                          <Phone size={12} className="text-slate-400" /> {item.phone}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 max-w-md">
                        <p className="truncate font-medium">{item.message}</p>
                        {item.status === 'failed' && item.error_message && (
                          <p className="text-xs text-rose-600 mt-0.5 truncate">{item.error_message}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${st.cls}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-1.5">
                        {canCreate && item.status !== 'sent' && (
                          <button
                            onClick={() => sendMut.mutate(item.id)}
                            disabled={sendMut.isPending}
                            title="Enviar ahora por WhatsApp"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Send size={13} /> Enviar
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

      {/* Modal Nuevo Mensaje */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Enviar Recordatorio WhatsApp" size="md">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(form); }} className="space-y-4">
          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 via-green-50 to-teal-50 border border-emerald-100">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <MessageCircle size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Mensaje Directo al Celular</p>
              <p className="text-xs text-slate-500">Envía recordatorios de citas, vacunas o avisos personalizados</p>
            </div>
          </div>

          {!isConnected && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium">
              Tu WhatsApp aún no está vinculado. Puedes guardarlo como pendiente o vincular tu QR arriba antes de enviar.
            </div>
          )}

          <div>
            <label className="vet-label">Cliente (opcional)</label>
            <select value={form.client_id} onChange={(e) => handleClientChange(e.target.value)} className="vet-input">
              <option value="">Seleccionar cliente...</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name} ({c.whatsapp || c.phone})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="vet-label">Nombre</label>
              <input value={form.recipient_name} onChange={(e) => setForm({ ...form, recipient_name: e.target.value })} className="vet-input" placeholder="Ej. María López" />
            </div>
            <div>
              <label className="vet-label">Teléfono *</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="59170000000" className="vet-input font-mono" />
            </div>
          </div>
          <div>
            <label className="vet-label">Tipo de recordatorio</label>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="vet-input">
              <option value="appointment_reminder">Recordatorio de Cita</option>
              <option value="vaccine_reminder">Recordatorio de Vacuna</option>
              <option value="custom">Mensaje Personalizado</option>
            </select>
          </div>
          <div>
            <label className="vet-label">Mensaje *</label>
            <textarea required rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="vet-input" />
          </div>
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.send_now}
              onChange={(e) => setForm({ ...form, send_now: e.target.checked })}
              className="rounded text-emerald-600 focus:ring-emerald-500"
            />
            Enviar inmediatamente al celular por WhatsApp
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="vet-btn-secondary">Cancelar</button>
            <button type="submit" disabled={createMut.isPending} className="vet-btn-emerald">
              <Send size={15} /> {createMut.isPending ? 'Procesando...' : form.send_now ? 'Enviar por WhatsApp' : 'Guardar pendiente'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
