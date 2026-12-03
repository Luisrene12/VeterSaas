import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { consultationsApi, clientsApi, openPdfWithAuth } from '../../api';
import toast from 'react-hot-toast';
import { ArrowLeft, Stethoscope, Plus, Trash2, Save, Syringe, Pill } from 'lucide-react';

const toLocalDateTime = (d = new Date()) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function ConsultationFormPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [form, setForm] = useState({
    client_id: searchParams.get('client_id') || '',
    pet_id: searchParams.get('pet_id') || '',
    appointment_id: searchParams.get('appointment_id') || '',
    consultation_date: toLocalDateTime(),
    reason: '', anamnesis: '',
    temperature: '', weight: '', heart_rate: '', respiratory_rate: '',
    mucous_membranes: 'Rosadas', hydration: 'Normal', body_condition: 5,
    physical_exam_notes: '', presumptive_diagnosis: '', definitive_diagnosis: '',
    treatment: '', internal_notes: '',
  });

  const [prescriptions, setPrescriptions] = useState([]);
  const [addVaccine, setAddVaccine] = useState(false);
  const [vaccine, setVaccine] = useState({
    vaccine_name: '', batch_number: '',
    applied_date: toLocalDateTime().slice(0, 10), next_dose_date: '',
  });

  const { data: clients = [] } = useQuery({ queryKey: ['clients-select'], queryFn: () => clientsApi.list({ per_page: 200 }).then(r => r.data.data) });
  const { data: clientPets = [] } = useQuery({
    queryKey: ['client-pets', form.client_id],
    queryFn: () => clientsApi.pets(form.client_id).then(r => r.data),
    enabled: Boolean(form.client_id),
  });

  const mutation = useMutation({
    mutationFn: (payload) => consultationsApi.create(payload),
    onSuccess: (res) => {
      qc.invalidateQueries(['consultations']);
      qc.invalidateQueries(['appointments']);
      qc.invalidateQueries(['dashboard']);
      toast.success('Consulta guardada en historia clínica');
      if (prescriptions.length > 0 && window.confirm('¿Deseas abrir la receta en PDF?')) {
        openPdfWithAuth(`/v1/pdf/consultations/${res.data.id}/prescription`);
      }
      navigate(`/pets/${res.data.pet_id}`);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Error al registrar consulta'),
  });

  const addPrescription = () => setPrescriptions([...prescriptions, { medication_name: '', dose: '', frequency: '', duration: '', instructions: '' }]);
  const updateRx = (i, k, v) => setPrescriptions(prescriptions.map((r, idx) => idx === i ? { ...r, [k]: v } : r));
  const removeRx = (i) => setPrescriptions(prescriptions.filter((_, idx) => idx !== i));

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = { ...form };
    if (!payload.appointment_id) delete payload.appointment_id;
    ['temperature', 'weight', 'heart_rate', 'respiratory_rate'].forEach((k) => {
      if (payload[k] === '') delete payload[k];
    });
    if (prescriptions.length > 0) {
      payload.prescriptions = prescriptions.filter((p) => p.medication_name.trim() !== '');
    }
    if (addVaccine && vaccine.vaccine_name.trim()) {
      payload.vaccination = vaccine;
    }
    mutation.mutate(payload);
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="vet-page max-w-5xl mx-auto">
      <Link to="/consultations" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft size={16} /> Volver a historia clínica
      </Link>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="vet-card p-6 space-y-5">
          <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 border border-emerald-100">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Stethoscope size={22} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">Nueva Consulta Médica</h1>
              <p className="text-xs text-slate-600">Registro clínico inmutable con signos vitales, diagnóstico, receta PDF y vacunas</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Propietario *</label>
              <select required value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value, pet_id: '' })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm">
                <option value="">Seleccionar...</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mascota *</label>
              <select required disabled={!form.client_id} value={form.pet_id} onChange={set('pet_id')} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-50">
                <option value="">Seleccionar...</option>
                {clientPets.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.species?.name})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha y hora *</label>
              <input type="datetime-local" required value={form.consultation_date} onChange={set('consultation_date')} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Motivo de consulta *</label>
            <input required value={form.reason} onChange={set('reason')} placeholder="Vómitos, control post-operatorio, vacunación..." className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Anamnesis / Relato del propietario</label>
            <textarea rows={2} value={form.anamnesis} onChange={set('anamnesis')} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>

          {/* Vitals */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/70 space-y-3">
            <h2 className="text-xs font-bold uppercase text-slate-500 tracking-wider">Examen Físico y Signos Vitales</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Temperatura (°C)</label>
                <input type="number" step="0.1" value={form.temperature} onChange={set('temperature')} placeholder="38.5" className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-sm" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Peso (kg)</label>
                <input type="number" step="0.01" value={form.weight} onChange={set('weight')} placeholder="12.4" className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-sm" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Frec. Cardíaca (lpm)</label>
                <input type="number" value={form.heart_rate} onChange={set('heart_rate')} placeholder="110" className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-sm" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Frec. Resp. (rpm)</label>
                <input type="number" value={form.respiratory_rate} onChange={set('respiratory_rate')} placeholder="24" className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-sm" />
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Diagnóstico Presuntivo</label>
              <input value={form.presumptive_diagnosis} onChange={set('presumptive_diagnosis')} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Diagnóstico Definitivo</label>
              <input value={form.definitive_diagnosis} onChange={set('definitive_diagnosis')} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Plan de Tratamiento / Indicaciones</label>
            <textarea rows={2} value={form.treatment} onChange={set('treatment')} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
        </div>

        {/* Prescriptions */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><Pill size={18} className="text-blue-600" /> Receta Médica</h2>
            <button type="button" onClick={addPrescription} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100">
              <Plus size={14} /> Agregar medicamento
            </button>
          </div>
          {prescriptions.map((rx, i) => (
            <div key={i} className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid sm:grid-cols-5 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Medicamento *</label>
                <input value={rx.medication_name} onChange={(e) => updateRx(i, 'medication_name', e.target.value)} placeholder="Amoxicilina + Clavulánico" className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Dosis</label>
                <input value={rx.dose} onChange={(e) => updateRx(i, 'dose', e.target.value)} placeholder="1 comp." className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Frecuencia</label>
                <input value={rx.frequency} onChange={(e) => updateRx(i, 'frequency', e.target.value)} placeholder="c/12h" className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm" />
              </div>
              <div className="flex gap-2">
                <input value={rx.duration} onChange={(e) => updateRx(i, 'duration', e.target.value)} placeholder="7 días" className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm" />
                <button type="button" onClick={() => removeRx(i)} className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </div>

        {/* Optional Vaccine */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <label className="flex items-center gap-2 font-semibold text-slate-900 cursor-pointer">
            <input type="checkbox" checked={addVaccine} onChange={(e) => setAddVaccine(e.target.checked)} className="rounded text-emerald-600" />
            <Syringe size={18} className="text-emerald-600" /> Registrar aplicación de vacuna en esta consulta
          </label>
          {addVaccine && (
            <div className="grid sm:grid-cols-4 gap-3 pt-2">
              <input value={vaccine.vaccine_name} onChange={(e) => setVaccine({ ...vaccine, vaccine_name: e.target.value })} placeholder="Nombre vacuna *" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input value={vaccine.batch_number} onChange={(e) => setVaccine({ ...vaccine, batch_number: e.target.value })} placeholder="Lote" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input type="date" value={vaccine.applied_date} onChange={(e) => setVaccine({ ...vaccine, applied_date: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input type="date" value={vaccine.next_dose_date} onChange={(e) => setVaccine({ ...vaccine, next_dose_date: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3">
          <Link to="/consultations" className="px-4 py-2.5 rounded-xl border text-sm font-medium text-slate-600">Cancelar</Link>
          <button type="submit" disabled={mutation.isPending} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm">
            <Save size={16} /> {mutation.isPending ? 'Guardando...' : 'Guardar Consulta'}
          </button>
        </div>
      </form>
    </div>
  );
}
