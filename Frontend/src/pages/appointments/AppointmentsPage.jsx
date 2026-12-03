import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { appointmentsApi } from '../../api';
import { Link } from 'react-router-dom';
import { Plus, Calendar, Clock, ChevronLeft, ChevronRight, User, PawPrint, Stethoscope, CheckCircle2, Scissors } from 'lucide-react';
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
  const time = new Date(appt.scheduled_at).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', hour12: false });
  const isDone = appt.status === 'attended' || appt.status === 'completed';
  const canAttend = !isDone && appt.status !== 'cancelled' && appt.status !== 'no_show';
  const typeName = (appt.appointment_type?.name || '').toLowerCase();
  const isGrooming = typeName.includes('peluquer') || typeName.includes('grooming');

  return (
    <div className={`border rounded-xl p-2.5 shadow-2xs transition-all hover:shadow-md space-y-2 ${sc.color}`}>
      {/* Hora + Tipo */}
      <div className="flex items-center justify-between gap-1">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 text-[11px] font-bold text-slate-800 shadow-2xs">
          {isDone ? <CheckCircle2 size={11} className="text-emerald-600 shrink-0" /> : <Clock size={11} className="text-blue-600 shrink-0" />}
          {time}
        </span>
        {appt.appointment_type?.name && (
          <span className="text-[10px] font-semibold opacity-75 truncate">{appt.appointment_type.name}</span>
        )}
      </div>

      {/* Mascota y Dueño */}
      <div className="min-w-0">
        <p className="text-xs font-extrabold text-slate-900 truncate flex items-center gap-1">
          <PawPrint size={11} className="shrink-0 opacity-70" /> {appt.pet?.name || 'Mascota'}
        </p>
        <p className="text-[11px] opacity-85 truncate">
          {appt.client?.first_name} {appt.client?.last_name}
        </p>
        {appt.veterinarian && (
          <p className="text-[10px] opacity-70 truncate mt-0.5">{appt.veterinarian.name}</p>
        )}
      </div>

      {/* Selector de Estado (ancho completo, sin encimarse) */}
      <select
        value={appt.status}
        onChange={(e) => onStatusChange(appt.id, e.target.value)}
        onClick={(e) => e.stopPropagation()}
        className="w-full text-[11px] font-bold px-2 py-1 rounded-lg bg-white/80 border border-black/10 cursor-pointer focus:outline-none"
      >
        {Object.entries(statusConfig).filter(([k]) => k !== 'completed').map(([k, v]) => (
          <option key={k} value={k}>{v.label}</option>
        ))}
      </select>

      {/* Botón Atender según categoría de cita */}
      {canAttend && (
        isGrooming ? (
          <Link
            to={`/grooming?appointment_id=${appt.id}&pet_id=${appt.pet_id}`}
            className="w-full inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold shadow-xs transition-colors"
          >
            <Scissors size={11} /> Ir a Peluquería
          </Link>
        ) : (
          <Link
            to={`/consultations/new?appointment_id=${appt.id}&client_id=${appt.client_id}&pet_id=${appt.pet_id}`}
            className="w-full inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-xs transition-colors"
          >
            <Stethoscope size={11} /> Atender
          </Link>
        )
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
