import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { petsApi, speciesApi, clientsApi } from '../../api';
import toast from 'react-hot-toast';
import { ArrowLeft, Save, PawPrint } from 'lucide-react';

export default function PetFormPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [form, setForm] = useState({
    owner_id: searchParams.get('owner_id') || '',
    species_id: '', breed_id: '', name: '', sex: 'male',
    birth_date: '', color: '', markings: '', weight: '',
    microchip: '', is_neutered: false, allergies: '', chronic_conditions: '',
    status: 'active',
  });

  const { data: speciesList = [] } = useQuery({ queryKey: ['species'], queryFn: () => speciesApi.list().then(r => r.data) });
  const { data: clientsData } = useQuery({ queryKey: ['clients-select'], queryFn: () => clientsApi.list({ per_page: 200 }).then(r => r.data.data) });
  const { data: existing } = useQuery({ queryKey: ['pet', id], queryFn: () => petsApi.get(id).then(r => r.data), enabled: isEdit });

  useEffect(() => {
    if (existing) {
      setForm({
        owner_id: existing.owners?.[0]?.id || '',
        species_id: existing.species_id || '',
        breed_id: existing.breed_id || '',
        name: existing.name || '',
        sex: existing.sex || 'male',
        birth_date: existing.birth_date ? existing.birth_date.slice(0, 10) : '',
        color: existing.color || '',
        markings: existing.markings || '',
        weight: existing.weight || '',
        microchip: existing.microchip || '',
        is_neutered: Boolean(existing.is_neutered),
        allergies: existing.allergies || '',
        chronic_conditions: existing.chronic_conditions || '',
        status: existing.status || 'active',
      });
    }
  }, [existing]);

  const selectedSpecies = speciesList.find((s) => String(s.id) === String(form.species_id));
  const breeds = selectedSpecies?.breeds || [];

  const mutation = useMutation({
    mutationFn: (payload) => isEdit ? petsApi.update(id, payload) : petsApi.create(payload),
    onSuccess: (res) => {
      qc.invalidateQueries(['pets']);
      toast.success(isEdit ? 'Mascota actualizada' : 'Mascota registrada');
      navigate(`/pets/${res.data.id || id}`);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Error al guardar mascota'),
  });

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = { ...form };
    if (!payload.breed_id) delete payload.breed_id;
    if (!payload.birth_date) delete payload.birth_date;
    if (!payload.weight) delete payload.weight;
    mutation.mutate(payload);
  };

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <Link to="/pets" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-4">
        <ArrowLeft size={16} /> Volver a mascotas
      </Link>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600"><PawPrint size={20} /></div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">{isEdit ? 'Editar Mascota' : 'Registrar Nueva Mascota'}</h1>
            <p className="text-xs text-slate-500">Ficha clínica base e identificación del paciente</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {!isEdit && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Propietario *</label>
              <select required value={form.owner_id} onChange={set('owner_id')} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
                <option value="">Seleccionar cliente...</option>
                {clientsData?.map((c) => (
                  <option key={c.id} value={c.id}>{c.first_name} {c.last_name} {c.document_number ? `(${c.document_number})` : ''}</option>
                ))}
              </select>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre de la mascota *</label>
              <input required value={form.name} onChange={set('name')} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Sexo *</label>
              <select value={form.sex} onChange={set('sex')} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
                <option value="male">Macho</option>
                <option value="female">Hembra</option>
                <option value="unknown">Desconocido</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Especie *</label>
              <select required value={form.species_id} onChange={(e) => setForm({ ...form, species_id: e.target.value, breed_id: '' })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
                <option value="">Seleccionar especie...</option>
                {speciesList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Raza</label>
              <select value={form.breed_id} onChange={set('breed_id')} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
                <option value="">Mestizo / Sin especificar</option>
                {breeds.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha nacimiento</label>
              <input type="date" value={form.birth_date} onChange={set('birth_date')} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Peso (kg)</label>
              <input type="number" step="0.01" value={form.weight} onChange={set('weight')} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Color</label>
              <input value={form.color} onChange={set('color')} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Microchip</label>
              <input value={form.microchip} onChange={set('microchip')} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Alergias</label>
              <textarea rows={2} value={form.allergies} onChange={set('allergies')} placeholder="Penicilina, pollo..." className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Condiciones crónicas</label>
              <textarea rows={2} value={form.chronic_conditions} onChange={set('chronic_conditions')} placeholder="Diabetes, cardiopatía..." className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={form.is_neutered} onChange={set('is_neutered')} className="rounded text-blue-600" />
            Paciente esterilizado / castrado
          </label>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <Link to="/pets" className="px-4 py-2 rounded-xl border text-sm font-medium text-slate-600">Cancelar</Link>
            <button type="submit" disabled={mutation.isPending} className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold">
              <Save size={16} /> {mutation.isPending ? 'Guardando...' : 'Guardar mascota'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
