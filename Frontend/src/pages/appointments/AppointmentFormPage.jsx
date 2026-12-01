import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { appointmentsApi, clientsApi, settingsApi } from '../../api';
import toast from 'react-hot-toast';
import { ArrowLeft, Calendar, Save } from 'lucide-react';

const toLocalDateTime = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function AppointmentFormPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const defaultDate = toLocalDateTime(new Date(Date.now() + 3600000));
  const [form, setForm] = useState({
    branch_id: '', client_id: '', pet_id: '', veterinarian_id: '',
    appointment_type_id: '', scheduled_at: defaultDate, duration_minutes: 30, notes: '',
  });

  const { data: branches = [] } = useQuery({ queryKey: ['branches'], queryFn: () => settingsApi.branches().then(r => r.data) });
  const { data: clients = [] }  = useQuery({ queryKey: ['clients-select'], queryFn: () => clientsApi.list({ per_page: 200 }).then(r => r.data.data) });
  const { data: vets = [] }     = useQuery({ queryKey: ['vets'], queryFn: () => settingsApi.veterinarians().then(r => r.data) });
  const { data: types = [] }    = useQuery({ queryKey: ['appt-types'], queryFn: () => settingsApi.appointmentTypes().then(r => r.data) });
  const { data: clientPets = [] } = useQuery({
    queryKey: ['client-pets', form.client_id],
    queryFn: () => clientsApi.pets(form.client_id).then(r => r.data),
    enabled: Boolean(form.client_id),
  });

  const mutation = useMutation({
    mutationFn: (d) => appointmentsApi.create(d),
    onSuccess: () => {
      qc.invalidateQueries(['appointments']);
      qc.invalidateQueries(['dashboard']);
      toast.success('Cita programada correctamente');
      navigate('/appointments');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'No se pudo agendar la cita'),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      branch_id: form.branch_id || branches[0]?.id,
    };
    if (!payload.veterinarian_id) delete payload.veterinarian_id;
    if (!payload.appointment_type_id) delete payload.appointment_type_id;
    mutation.mutate(payload);
  };

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <Link to="/appointments" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-4">
        <ArrowLeft size={16} /> Volver a agenda
      </Link>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600"><Calendar size={20} /></div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Agendar Nueva Cita</h1>
            <p className="text-xs text-slate-500">Programa una consulta, vacuna, cirugía o control</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Sucursal *</label>
              <select required value={form.branch_id || branches[0]?.id || ''} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo de cita</label>
              <select
                value={form.appointment_type_id}
                onChange={(e) => {
                  const t = types.find(x => String(x.id) === e.target.value);
                  setForm({ ...form, appointment_type_id: e.target.value, duration_minutes: t?.duration_minutes || 30 });
                }}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              >
                <option value="">Consulta general</option>
                {types.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.duration_minutes} min)</option>)}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cliente *</label>
              <select required value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value, pet_id: '' })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
                <option value="">Seleccionar cliente...</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mascota *</label>
              <select required disabled={!form.client_id} value={form.pet_id} onChange={(e) => setForm({ ...form, pet_id: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-50">
                <option value="">Seleccionar mascota...</option>
                {clientPets.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.species?.name})</option>)}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha y hora *</label>
              <input type="datetime-local" required value={form.scheduled_at} onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Duración (min)</label>
              <input type="number" min={5} step={5} value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Veterinario</label>
            <select value={form.veterinarian_id} onChange={(e) => setForm({ ...form, veterinarian_id: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
              <option value="">Cualquier profesional disponible</option>
              {vets.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Motivo / Notas</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <Link to="/appointments" className="px-4 py-2 rounded-xl border text-sm font-medium text-slate-600">Cancelar</Link>
            <button type="submit" disabled={mutation.isPending} className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold">
              <Save size={16} /> {mutation.isPending ? 'Agendando...' : 'Agendar cita'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
