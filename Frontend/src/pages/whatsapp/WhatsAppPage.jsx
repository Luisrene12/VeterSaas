import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { whatsappApi, clientsApi } from '../../api';
import toast from 'react-hot-toast';
import { MessageCircle, Plus, Send, Trash2, X } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const STATUS_MAP = {
  sent:    { label: 'Enviado',   cls: 'bg-emerald-50 text-emerald-700' },
  pending: { label: 'Pendiente', cls: 'bg-amber-50 text-amber-700' },
  failed:  { label: 'Fallido',   cls: 'bg-rose-50 text-rose-700' },
};

export default function WhatsAppPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    client_id: '', recipient_name: '', phone: '',
    type: 'appointment_reminder',
    message: 'Hola, le recordamos su próxima cita en nuestra clínica veterinaria.',
    send_now: true,
  });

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
    onSuccess: () => {
      qc.invalidateQueries(['whatsapp']);
      toast.success('Recordatorio registrado');
      setModalOpen(false);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al enviar'),
  });

  const sendMut = useMutation({
    mutationFn: (id) => whatsappApi.send(id),
    onSuccess: () => { qc.invalidateQueries(['whatsapp']); toast.success('Mensaje marcado como enviado'); },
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
      phone: found?.phone || form.phone,
    });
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
            <p className="text-sm text-slate-500">Avisos automáticos y manuales de citas y vacunas</p>
          </div>
        </div>
        {useAuthStore.getState().hasPermission('whatsapp.create') && (
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
          >
            <Plus size={17} /> Nuevo Mensaje
          </button>
        )}
      </div>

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
                      <td className="px-4 py-3 text-slate-700 max-w-md truncate">{item.message}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${st.cls}`}>{st.label}</span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        {useAuthStore.getState().hasPermission('whatsapp.create') && item.status !== 'sent' && (
                          <button onClick={() => sendMut.mutate(item.id)} title="Enviar ahora" className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50">
                            <Send size={15} />
                          </button>
                        )}
                        {useAuthStore.getState().hasPermission('whatsapp.delete') && (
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
              <h2 className="text-lg font-bold text-slate-900">Enviar Recordatorio WhatsApp</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cliente (opcional)</label>
              <select value={form.client_id} onChange={(e) => handleClientChange(e.target.value)} className="w-full px-3 py-2 rounded-xl border text-sm">
                <option value="">Seleccionar cliente...</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name} ({c.phone})</option>)}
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
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border text-sm">Cancelar</button>
              <button type="submit" disabled={createMut.isPending} className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700">
                Enviar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
