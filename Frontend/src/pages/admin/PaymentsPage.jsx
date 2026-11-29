import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../../api';
import toast from 'react-hot-toast';
import { Plus, CheckCircle, XCircle, Clock } from 'lucide-react';

const statusConfig = {
  pending:  { label: 'Pendiente', color: 'bg-amber-50 text-amber-700'  },
  approved: { label: 'Aprobado',  color: 'bg-emerald-50 text-emerald-700' },
  rejected: { label: 'Rechazado', color: 'bg-red-50 text-red-700'      },
  refunded: { label: 'Reembolsado',color:'bg-slate-100 text-slate-500' },
};

export default function PaymentsPage() {
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [rejectId, setRejectId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [form, setForm] = useState({ tenant_id: '', amount: '', method: 'transfer', reference: '', notes: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-payments', status],
    queryFn: () => adminApi.payments({ status }).then(r => r.data),
  });

  const approveMut = useMutation({
    mutationFn: (id) => adminApi.approvePayment(id),
    onSuccess: () => { qc.invalidateQueries(['admin-payments']); toast.success('Pago aprobado y suscripción reactivada ✅'); },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al aprobar'),
  });

  const rejectMut = useMutation({
    mutationFn: ({ id, reason }) => adminApi.rejectPayment(id, { reason }),
    onSuccess: () => { qc.invalidateQueries(['admin-payments']); setRejectId(null); toast.success('Pago rechazado'); },
  });

  const createMut = useMutation({
    mutationFn: (data) => adminApi.createPayment(data),
    onSuccess: () => { qc.invalidateQueries(['admin-payments']); setShowForm(false); toast.success('Pago registrado'); },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al registrar'),
  });

  return (
    <div className="vet-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Pagos SaaS</h1>
          <p className="text-sm text-slate-500">Cola de aprobación y registro de pagos de suscripción</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="vet-btn-primary">
          <Plus size={18} /> Registrar pago
        </button>
      </div>

      {/* Filtros */}
      <div className="vet-card p-3 flex gap-3">
        <select value={status} onChange={e => setStatus(e.target.value)} className="vet-input w-auto">
          <option value="">Todos los estados</option>
          <option value="pending">Pendientes</option>
          <option value="approved">Aprobados</option>
          <option value="rejected">Rechazados</option>
        </select>
      </div>

      {/* Formulario rápido */}
      {showForm && (
        <div className="vet-card p-5 space-y-4">
          <h2 className="font-bold text-slate-800">Nuevo pago manual</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 block">ID Tenant</label>
              <input value={form.tenant_id} onChange={e => setForm(f => ({...f, tenant_id: e.target.value}))}
                className="vet-input" placeholder="ID de la veterinaria" type="number" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 block">Monto (BOB)</label>
              <input value={form.amount} onChange={e => setForm(f => ({...f, amount: e.target.value}))}
                className="vet-input" placeholder="0.00" type="number" step="0.01" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 block">Método</label>
              <select value={form.method} onChange={e => setForm(f => ({...f, method: e.target.value}))} className="vet-input">
                <option value="transfer">Transferencia</option>
                <option value="qr">QR</option>
                <option value="cash">Efectivo</option>
                <option value="card">Tarjeta</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 block">Referencia</label>
              <input value={form.reference} onChange={e => setForm(f => ({...f, reference: e.target.value}))}
                className="vet-input" placeholder="Nro. de comprobante" />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => createMut.mutate(form)} disabled={createMut.isPending} className="vet-btn-primary">
              Registrar
            </button>
            <button onClick={() => setShowForm(false)} className="vet-btn-secondary">Cancelar</button>
          </div>
        </div>
      )}

      {/* Tabla */}
      <div className="vet-table-wrap">
        <table className="vet-table">
          <thead className="vet-thead">
            <tr>
              <th className="px-4 py-3 text-left">Veterinaria</th>
              <th className="px-4 py-3 text-left">Monto</th>
              <th className="px-4 py-3 text-left">Método</th>
              <th className="px-4 py-3 text-left">Referencia</th>
              <th className="px-4 py-3 text-left">Estado</th>
              <th className="px-4 py-3 text-left">Fecha</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="vet-tbody">
            {isLoading ? (
              <tr><td colSpan={7} className="p-8 text-center text-slate-400">Cargando...</td></tr>
            ) : data?.data?.map((p) => {
              const sc = statusConfig[p.status] ?? statusConfig.pending;
              return (
                <tr key={p.id} className="vet-tr">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{p.tenant?.name ?? `Tenant #${p.tenant_id}`}</div>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-slate-800">
                    {parseFloat(p.amount).toFixed(2)} {p.currency ?? 'BOB'}
                  </td>
                  <td className="px-4 py-3 text-slate-600 capitalize">{p.method}</td>
                  <td className="px-4 py-3 text-slate-500 font-mono text-xs">{p.reference ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${sc.color}`}>{sc.label}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-500 text-sm">
                    {new Date(p.created_at).toLocaleDateString('es-BO')}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1">
                    {p.status === 'pending' && (
                      <>
                        <button
                          onClick={() => { if (confirm('¿Aprobar este pago y reactivar la suscripción?')) approveMut.mutate(p.id); }}
                          disabled={approveMut.isPending}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                        >
                          <CheckCircle size={13} /> Aprobar
                        </button>
                        <button
                          onClick={() => setRejectId(p.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
                        >
                          <XCircle size={13} /> Rechazar
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Modal de rechazo */}
      {rejectId && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4 shadow-2xl">
            <h3 className="font-bold text-slate-900 text-lg">Motivo de rechazo</h3>
            <textarea
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              rows={3} placeholder="Describe el motivo..."
              className="vet-input w-full"
            />
            <div className="flex gap-2">
              <button
                onClick={() => rejectMut.mutate({ id: rejectId, reason: rejectReason })}
                disabled={!rejectReason.trim() || rejectMut.isPending}
                className="vet-btn-primary bg-red-600 hover:bg-red-700"
              >Rechazar</button>
              <button onClick={() => { setRejectId(null); setRejectReason(''); }} className="vet-btn-secondary">Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
