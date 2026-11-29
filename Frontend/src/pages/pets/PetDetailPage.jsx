import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { petsApi, openPdfWithAuth } from '../../api';
import Modal from '../../components/ui/Modal';
import { QRCodeSVG } from 'qrcode.react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import toast from 'react-hot-toast';
import { ArrowLeft, PawPrint, Plus, FileDown, Syringe, AlertTriangle, Edit, Stethoscope } from 'lucide-react';

export default function PetDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [tab, setTab] = useState('history');
  const [vacModal, setVacModal] = useState(false);
  const [vacForm, setVacForm] = useState({ vaccine_name: '', batch_number: '', applied_date: new Date().toISOString().slice(0, 10), next_dose_date: '', notes: '' });

  const { data: pet, isLoading } = useQuery({ queryKey: ['pet', id], queryFn: () => petsApi.get(id).then(r => r.data) });
  const { data: history } = useQuery({ queryKey: ['pet-history', id], queryFn: () => petsApi.medicalHistory(id).then(r => r.data) });
  const { data: weights = [] } = useQuery({ queryKey: ['pet-weights', id], queryFn: () => petsApi.weightHistory(id).then(r => r.data) });
  const { data: vaccinations = [] } = useQuery({ queryKey: ['pet-vacs', id], queryFn: () => petsApi.vaccinations(id).then(r => r.data) });

  const addVacMutation = useMutation({
    mutationFn: (d) => petsApi.addVaccination(id, d),
    onSuccess: () => {
      qc.invalidateQueries(['pet-vacs', id]);
      setVacModal(false);
      setVacForm({ vaccine_name: '', batch_number: '', applied_date: new Date().toISOString().slice(0, 10), next_dose_date: '', notes: '' });
      toast.success('Vacuna registrada');
    },
    onError: () => toast.error('Error al registrar vacuna'),
  });

  if (isLoading) return <div className="p-6 max-w-6xl mx-auto animate-pulse"><div className="h-44 bg-slate-200 rounded-2xl" /></div>;
  if (!pet) return <div className="p-6">Mascota no encontrada.</div>;

  const owner = pet.owners?.[0];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/pets" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft size={16} /> Volver a mascotas
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => openPdfWithAuth(`/v1/pdf/pets/${id}/medical-history`)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <FileDown size={15} className="text-rose-600" /> Exportar Historia PDF
          </button>
          <Link to={`/pets/${id}/edit`} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Edit size={15} /> Editar
          </Link>
          <Link
            to={`/consultations/new?pet_id=${id}&client_id=${owner?.id || ''}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Stethoscope size={15} /> Nueva Consulta
          </Link>
        </div>
      </div>

      {/* Patient Card + QR */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row gap-6 items-start md:items-center">
        <div className="w-20 h-20 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center shrink-0">
          <PawPrint size={36} />
        </div>
        <div className="flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">{pet.name}</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 uppercase">{pet.status}</span>
            {pet.is_neutered && <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700">Esterilizado</span>}
          </div>
          <p className="text-sm text-slate-600">
            {pet.species?.name} · {pet.breed?.name || 'Mestizo'} · {pet.age || 'Edad no registrada'} · Peso actual: <strong>{pet.weight ? `${pet.weight} kg` : '—'}</strong>
          </p>
          {owner && (
            <p className="text-xs text-slate-500">
              Propietario: <Link to={`/clients/${owner.id}`} className="text-blue-600 font-semibold hover:underline">{owner.first_name} {owner.last_name}</Link> ({owner.phone})
            </p>
          )}
          {(pet.allergies || pet.chronic_conditions) && (
            <div className="flex flex-wrap gap-2 pt-1">
              {pet.allergies && <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-medium"><AlertTriangle size={12} /> Alergias: {pet.allergies}</span>}
              {pet.chronic_conditions && <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-xs font-medium"><AlertTriangle size={12} /> Crónico: {pet.chronic_conditions}</span>}
            </div>
          )}
        </div>
        <div className="flex flex-col items-center p-3 rounded-xl bg-slate-50 border border-slate-200">
          <QRCodeSVG value={`${window.location.origin}/pets/${pet.id}`} size={76} />
          <span className="text-[10px] font-mono text-slate-500 mt-1.5">CARNET #{pet.id}</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        {[
          ['history', 'Historia Clínica'],
          ['vaccines', `Vacunas (${vaccinations.length})`],
          ['weight', 'Curva de Peso'],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${tab === key ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'history' && (
        <div className="space-y-4">
          {!history?.data?.length ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 text-sm">
              Sin consultas registradas.
            </div>
          ) : (
            history.data.map((c) => (
              <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono text-slate-400">{new Date(c.consultation_date).toLocaleString('es-BO')}</span>
                    <h3 className="font-bold text-slate-900">{c.reason}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">Dr(a). {c.veterinarian?.name}</span>
                    {c.prescriptions?.length > 0 && (
                      <button onClick={() => openPdfWithAuth(`/v1/pdf/consultations/${c.id}/prescription`)} className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100">
                        Receta PDF
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-xl">
                  <span>Temp: <strong>{c.temperature ?? '—'} °C</strong></span>
                  <span>Peso: <strong>{c.weight ?? '—'} kg</strong></span>
                  <span>FC: <strong>{c.heart_rate ?? '—'} lpm</strong></span>
                  <span>FR: <strong>{c.respiratory_rate ?? '—'} rpm</strong></span>
                </div>
                {(c.definitive_diagnosis || c.presumptive_diagnosis) && (
                  <p className="text-sm text-slate-700"><strong>Diagnóstico:</strong> {c.definitive_diagnosis || c.presumptive_diagnosis}</p>
                )}
                {c.treatment && <p className="text-sm text-slate-600"><strong>Tratamiento:</strong> {c.treatment}</p>}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'vaccines' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><Syringe size={18} className="text-emerald-600" /> Carnet de Vacunación</h2>
            <button onClick={() => setVacModal(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">
              <Plus size={14} /> Registrar Vacuna
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Vacuna</th>
                  <th className="px-4 py-3 text-left">Lote</th>
                  <th className="px-4 py-3 text-left">Aplicada</th>
                  <th className="px-4 py-3 text-left">Próxima dosis</th>
                  <th className="px-4 py-3 text-left">Veterinario</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vaccinations.map((v) => (
                  <tr key={v.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{v.vaccine_name}</td>
                    <td className="px-4 py-3 text-slate-500">{v.batch_number || '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{new Date(v.applied_date).toLocaleDateString('es-BO')}</td>
                    <td className="px-4 py-3 text-amber-700 font-medium">{v.next_dose_date ? new Date(v.next_dose_date).toLocaleDateString('es-BO') : '—'}</td>
                    <td className="px-4 py-3 text-slate-500">{v.veterinarian?.name}</td>
                  </tr>
                ))}
                {!vaccinations.length && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Sin vacunas registradas</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'weight' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="font-semibold text-slate-900 mb-4">Evolución de Peso (kg)</h2>
          {weights.length < 1 ? (
            <p className="text-sm text-slate-400 py-8 text-center">No hay suficientes registros de peso.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weights.map((w) => ({ date: new Date(w.recorded_at).toLocaleDateString('es-BO'), weight: Number(w.weight) }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} unit=" kg" />
                  <Tooltip />
                  <Line type="monotone" dataKey="weight" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      <Modal open={vacModal} onClose={() => setVacModal(false)} title="Registrar Vacuna" size="sm">
        <form onSubmit={(e) => { e.preventDefault(); addVacMutation.mutate(vacForm); }} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre de la vacuna *</label>
            <input required value={vacForm.vaccine_name} onChange={(e) => setVacForm({ ...vacForm, vaccine_name: e.target.value })} placeholder="Séxtuple, Antirrábica..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Lote</label>
            <input value={vacForm.batch_number} onChange={(e) => setVacForm({ ...vacForm, batch_number: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha aplicación *</label>
              <input type="date" required value={vacForm.applied_date} onChange={(e) => setVacForm({ ...vacForm, applied_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Próxima dosis</label>
              <input type="date" value={vacForm.next_dose_date} onChange={(e) => setVacForm({ ...vacForm, next_dose_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setVacModal(false)} className="px-4 py-2 rounded-xl border text-sm">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold">Guardar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
