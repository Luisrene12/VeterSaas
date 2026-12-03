import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { whatsappApi, clientsApi } from '../../api';
import toast from 'react-hot-toast';
import {
  MessageCircle, Plus, Send, Trash2, X, QrCode, Smartphone,
  CheckCircle2, Unplug, RefreshCw, AlertCircle
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const STATUS_MAP = {
  sent:    { label: 'Enviado',   cls: 'bg-emerald-50 text-emerald-700' },
  pending: { label: 'Pendiente', cls: 'bg-amber-50 text-amber-700' },
  failed:  { label: 'Fallido',   cls: 'bg-rose-50 text-rose-700' },
};

export default function WhatsAppPage() {
  const qc = useQueryClient();
  const { hasPermission } = useAuthStore();
  const canCreate = hasPermission('whatsapp.create');
  const canDelete = hasPermission('whatsapp.delete');

  const [modalOpen, setModalOpen] = useState(false);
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

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
            <MessageCircle size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Recordatorios WhatsApp</h1>
            <p className="text-sm text-slate-500">Vincula el WhatsApp de la clínica por QR y envía recordatorios directos</p>
          </div>
        </div>
        {canCreate && (
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
          >
            <Plus size={17} /> Nuevo Mensaje
          </button>
        )}
      </div>

      {/* Tarjeta de vinculación QR */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <Smartphone size={19} className="text-emerald-600" />
              <h2 className="font-bold text-slate-900">Conexión WhatsApp de la Clínica</h2>
              {loadingSession ? (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-500">Verificando...</span>
              ) : isConnected ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                  <CheckCircle2 size={13} /> Vinculado
                </span>
              ) : isWaitingQr ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
                  <RefreshCw size={12} className="animate-spin" /> Esperando escaneo QR
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
                  <AlertCircle size={13} /> Sin vincular
                </span>
              )}
            </div>

            {isConnected ? (
              <div className="space-y-2">
                <p className="text-sm text-slate-600">
                  Tu WhatsApp está conectado y listo para enviar mensajes directos a tus clientes.
                </p>
                <div className="flex flex-wrap gap-3 text-xs">
                  <div className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 font-semibold">
                    Número vinculado: +{session.connected_phone} {session.push_name ? `(${session.push_name})` : ''}
                  </div>
                  {session.registered_phone && (
                    <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-medium">
                      Número guardado: {session.registered_phone}
                    </div>
                  )}
                </div>
                {canCreate && (
                  <div className="pt-2">
                    <button
                      onClick={() => disconnectMut.mutate()}
                      disabled={disconnectMut.isPending}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100"
                    >
                      <Unplug size={14} /> {disconnectMut.isPending ? 'Desvinculando...' : 'Desvincular número'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleConnect} className="space-y-3">
                <p className="text-xs text-slate-500">
                  1. Ingresa el número de celular de la clínica (ej. <span className="font-mono">70000000</span> o <span className="font-mono">59170000000</span>) para guardarlo.
                  2. Presiona <strong>Generar QR</strong> y escanéalo desde tu WhatsApp (<em>Dispositivos vinculados → Vincular dispositivo</em>).
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    required
                    value={clinicPhone}
                    onChange={(e) => setClinicPhone(e.target.value)}
                    placeholder="Ej: 59170000000"
                    className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono w-56"
                  />
                  {canCreate && (
                    <button
                      type="submit"
                      disabled={connectMut.isPending}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <QrCode size={16} />
                      {connectMut.isPending ? 'Generando QR...' : isWaitingQr ? 'Actualizar QR' : 'Guardar y Generar QR'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => refetchSession()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50"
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
            <div className="flex flex-col items-center p-4 rounded-2xl bg-slate-50 border border-slate-200 shrink-0">
              <img src={qrImage} alt="Código QR WhatsApp" className="w-48 h-48 rounded-xl bg-white p-2 border border-slate-200" />
              <span className="text-[11px] font-semibold text-slate-600 mt-2">Escanea con tu celular</span>
            </div>
          )}
        </div>
      </div>

      {/* Tabla de mensajes */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-400">Cargando mensajes...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">No hay mensajes de WhatsApp registrados.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Destinatario</th>
                  <th className="px-4 py-3 text-left">Teléfono</th>
                  <th className="px-4 py-3 text-left">Mensaje</th>
                  <th className="px-4 py-3 text-left">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const st = STATUS_MAP[item.status] || STATUS_MAP.pending;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">{item.recipient_name || 'Cliente'}</td>
                      <td className="px-4 py-3 font-mono text-slate-600">{item.phone}</td>
                      <td className="px-4 py-3 text-slate-700 max-w-md">
                        <p className="truncate">{item.message}</p>
                        {item.status === 'failed' && item.error_message && (
                          <p className="text-xs text-rose-600 mt-0.5 truncate">{item.error_message}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${st.cls}`}>{st.label}</span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        {canCreate && item.status !== 'sent' && (
                          <button
                            onClick={() => sendMut.mutate(item.id)}
                            disabled={sendMut.isPending}
                            title="Enviar ahora por WhatsApp"
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                          >
                            <Send size={15} />
                          </button>
                        )}
                        {canDelete && (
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

      {/* Modal Nuevo Mensaje */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => { e.preventDefault(); createMut.mutate(form); }}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-100"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Enviar Recordatorio WhatsApp</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-gradient-to-r from-emerald-50 via-green-50 to-teal-50 border border-emerald-100">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-green-600 text-white flex items-center justify-center shadow-sm shrink-0">
                <MessageCircle size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">Mensaje Directo al Celular</p>
                <p className="text-[11px] text-slate-500">Envía recordatorios de citas, vacunas o avisos</p>
              </div>
            </div>

            {!isConnected && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                Tu WhatsApp aún no está vinculado. Puedes guardarlo como pendiente o vincular tu QR arriba antes de enviar.
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cliente (opcional)</label>
              <select value={form.client_id} onChange={(e) => handleClientChange(e.target.value)} className="w-full px-3 py-2 rounded-xl border text-sm">
                <option value="">Seleccionar cliente...</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name} ({c.whatsapp || c.phone})</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre</label>
                <input value={form.recipient_name} onChange={(e) => setForm({ ...form, recipient_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Teléfono *</label>
                <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="59170000000" className="w-full px-3 py-2 rounded-xl border text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm">
                <option value="appointment_reminder">Recordatorio de Cita</option>
                <option value="vaccine_reminder">Recordatorio de Vacuna</option>
                <option value="custom">Mensaje Personalizado</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mensaje *</label>
              <textarea required rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.send_now}
                onChange={(e) => setForm({ ...form, send_now: e.target.checked })}
                className="rounded text-emerald-600"
              />
              Enviar inmediatamente al celular por WhatsApp
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border text-sm">Cancelar</button>
              <button type="submit" disabled={createMut.isPending} className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700">
                {createMut.isPending ? 'Procesando...' : form.send_now ? 'Enviar por WhatsApp' : 'Guardar pendiente'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
