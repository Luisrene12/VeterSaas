import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { appointmentsApi } from '../../api';
import { Link } from 'react-router-dom';
import { Plus, Calendar, Clock, ChevronLeft, ChevronRight, User, PawPrint, Stethoscope, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { format, startOfWeek, addDays, isToday, isSameDay } from 'date-fns';
import { es } from 'date-fns/locale';
import { useAuthStore } from '../../store/authStore';

const statusConfig = {
  scheduled: { label: 'Programada', color: 'bg-blue-50 text-blue-700 border-blue-200/80' },
  confirmed:  { label: 'Confirmada', color: 'bg-emerald-50 text-emerald-700 border-emerald-200/80' },
  waiting:    { label: 'En espera',  color: 'bg-amber-50 text-amber-700 border-amber-200/80' },
  attending:  { label: 'En consulta',     color: 'bg-purple-50 text-purple-700 border-purple-200/80' },
  attended:   { label: 'Cita realizada ✓',color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  completed:  { label: 'Cita realizada ✓',color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  cancelled:  { label: 'Cancelada',       color: 'bg-rose-50 text-rose-700 border-rose-200/80' },
  no_show:    { label: 'No asistió', color: 'bg-slate-100 text-slate-400 border-slate-100' },
};

function AppointmentItem({ appt, onStatusChange }) {
  const sc = statusConfig[appt.status] || statusConfig.scheduled;
  const time = new Date(appt.scheduled_at).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
  const isDone = appt.status === 'attended' || appt.status === 'completed';
  const canAttend = !isDone && appt.status !== 'cancelled' && appt.status !== 'no_show';

  return (
    <div className={`border rounded-xl p-2.5 shadow-2xs transition-all hover:shadow-sm ${sc.color}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-sm font-semibold">
            {isDone ? <CheckCircle2 size={13} className="shrink-0" /> : <Clock size={13} className="shrink-0" />}
            {time}
            <span className="font-medium truncate">{appt.pet?.name}</span>
          </div>
          <div className="text-xs mt-0.5 opacity-80 truncate">
            {appt.client?.first_name} {appt.client?.last_name}
            {appt.veterinarian && ` · ${appt.veterinarian.name}`}
          </div>
        </div>
        <select
          value={appt.status}
          onChange={(e) => onStatusChange(appt.id, e.target.value)}
          className="text-xs border-0 bg-transparent font-medium cursor-pointer focus:outline-none"
          onClick={(e) => e.stopPropagation()}
        >
          {Object.entries(statusConfig).filter(([k]) => k !== 'completed').map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
      </div>
      {canAttend && (
        <div className="mt-2 pt-1.5 border-t border-black/10 flex justify-end">
          <Link
            to={`/consultations/new?appointment_id=${appt.id}&client_id=${appt.client_id}&pet_id=${appt.pet_id}`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/80 hover:bg-white text-[11px] font-bold text-blue-700 shadow-2xs"
          >
            <Stethoscope size={11} /> Atender en Historia Clínica
          </Link>
        </div>
      )}
    </div>
  );
}

export default function AppointmentsPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const qc = useQueryClient();

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays  = [...Array(7)].map((_, i) => addDays(weekStart, i));

  const from = format(weekStart, 'yyyy-MM-dd');
  const to   = format(addDays(weekStart, 6), 'yyyy-MM-dd');

  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ['appointments', from, to],
    queryFn: () => appointmentsApi.list({ from, to, per_page: 200 }).then(r => r.data.data),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }) => appointmentsApi.update(id, { status }),
    onSuccess: () => { qc.invalidateQueries(['appointments']); toast.success('Estado actualizado'); },
    onError: () => toast.error('Error al actualizar'),
  });

  const getApptForDay = (day) =>
    appointments.filter(a => isSameDay(new Date(a.scheduled_at), day));

  return (
    <div className="vet-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Agenda Semanal</h1>
          <p className="text-sm text-slate-500">Control de citas, confirmaciones y sala de espera</p>
        </div>
        {useAuthStore.getState().hasPermission('appointments.create') && (
          <Link to="/appointments/new" className="vet-btn-primary">
            <Plus size={18} /> Nueva cita
          </Link>
        )}
      </div>

      {/* Week navigator */}
      <div className="vet-card p-3 flex items-center gap-3">
        <button onClick={() => setCurrentDate(d => addDays(d, -7))} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors">
          <ChevronLeft size={18} />
        </button>
        <h2 className="text-base font-bold text-slate-800 flex-1 text-center capitalize">
          {format(weekStart, "d 'de' MMMM", { locale: es })} – {format(addDays(weekStart, 6), "d 'de' MMMM yyyy", { locale: es })}
        </h2>
        <button onClick={() => setCurrentDate(d => addDays(d, 7))} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors">
          <ChevronRight size={18} />
        </button>
        <button onClick={() => setCurrentDate(new Date())} className="vet-btn-secondary py-2 px-3.5 text-xs">
          Hoy
        </button>
      </div>

      {/* Week grid */}
      <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
        {weekDays.map((day) => {
          const dayAppts = getApptForDay(day);
          return (
            <div
              key={day.toString()}
              className={`min-h-[240px] rounded-2xl border p-3 transition-all ${
                isToday(day) ? 'border-blue-400 bg-blue-50/40 ring-2 ring-blue-500/15 shadow-xs' : 'border-slate-200/80 bg-white/95 shadow-2xs'
              }`}
            >
              <div className={`text-center pb-2.5 mb-2.5 border-b ${isToday(day) ? 'border-blue-200 text-blue-700' : 'border-slate-100 text-slate-600'}`}>
                <div className="text-[11px] font-bold uppercase tracking-wider">
                  {format(day, 'EEE', { locale: es })}
                </div>
                <div className={`text-lg font-extrabold ${isToday(day) ? 'text-blue-600' : 'text-slate-900'}`}>
                  {format(day, 'd')}
                </div>
              </div>
              <div className="space-y-2">
                {dayAppts.map(a => (
                  <AppointmentItem
                    key={a.id}
                    appt={a}
                    onStatusChange={(id, status) => updateMutation.mutate({ id, status })}
                  />
                ))}
                {dayAppts.length === 0 && (
                  <p className="text-xs text-center text-slate-300 pt-8">Sin citas</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
