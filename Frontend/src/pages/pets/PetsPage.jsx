import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { petsApi, speciesApi, clientsApi } from '../../api';
import { Link } from 'react-router-dom';
import SparkKpiCard from '../../components/ui/SparkKpiCard';
import Modal from '../../components/ui/Modal';
import {
  Plus, Search, PawPrint, Trash2, Edit, Eye, Calendar, Heart,
  User, Scale, LayoutGrid, List, SlidersHorizontal, Save
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';

const sexIcon = { male: '♂', female: '♀', unknown: '•' };
const sexColor = { male: 'text-blue-500', female: 'text-pink-500', unknown: 'text-slate-400' };

const statusBadge = {
  active:      { label: 'Activa',         cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/70', dot: 'bg-emerald-500' },
  treatment:   { label: 'En Tratamiento', cls: 'bg-amber-50 text-amber-700 border-amber-200/70',       dot: 'bg-amber-500' },
  transferred: { label: 'Transferida',    cls: 'bg-amber-50 text-amber-700 border-amber-200/70',       dot: 'bg-amber-500' },
  deceased:    { label: 'Fallecida',      cls: 'bg-slate-100 text-slate-600 border-slate-200',         dot: 'bg-slate-400' },
};

function getSpeciesPill(name = '') {
  const n = name.toLowerCase();
  if (n.includes('perro') || n.includes('can')) return 'bg-blue-50 text-blue-700 border-blue-200/70';
  if (n.includes('gato') || n.includes('fel')) return 'bg-purple-50 text-purple-700 border-purple-200/70';
  if (n.includes('ave')) return 'bg-emerald-50 text-emerald-700 border-emerald-200/70';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

export default function PetsPage() {
  const [search, setSearch] = useState('');
  const [speciesFilter, setSpeciesFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [viewMode, setViewMode] = useState('list');
  const [showQuickForm, setShowQuickForm] = useState(false);
  const [page, setPage] = useState(1);
  const qc = useQueryClient();

  const [quick, setQuick] = useState({
    owner_id: '', name: '', species_id: '', breed_id: '', sex: 'male',
    weight: '', color: '', birth_date: '', microchip: '', is_neutered: false, allergies: '',
  });

  const { data: speciesList = [] } = useQuery({
    queryKey: ['species'],
    queryFn: () => speciesApi.list().then(r => r.data),
  });

  const { data: clientsList = [] } = useQuery({
    queryKey: ['clients-select'],
    queryFn: () => clientsApi.list({ per_page: 200 }).then(r => r.data.data || []),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['pets', search, speciesFilter, statusFilter, page],
    queryFn: () => petsApi.list({
      search,
      species_id: speciesFilter,
      status: statusFilter || undefined,
      page,
      per_page: 20,
    }).then(r => r.data),
    keepPreviousData: true,
  });

  const selectedSpecies = speciesList.find((s) => String(s.id) === String(quick.species_id));
  const breeds = selectedSpecies?.breeds || [];

  const quickCreateMut = useMutation({
    mutationFn: (payload) => {
      const body = { ...payload };
      if (!body.breed_id) delete body.breed_id;
      if (!body.weight) delete body.weight;
      return petsApi.create(body);
    },
    onSuccess: () => {
      qc.invalidateQueries(['pets']);
      qc.invalidateQueries(['dashboard']);
      setQuick({
        owner_id: '', name: '', species_id: '', breed_id: '', sex: 'male',
        weight: '', color: '', birth_date: '', microchip: '', is_neutered: false, allergies: '',
      });
      setShowQuickForm(false);
      toast.success('Mascota registrada');
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al registrar mascota'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => petsApi.delete(id),
    onSuccess: () => { qc.invalidateQueries(['pets']); toast.success('Mascota eliminada'); },
    onError: () => toast.error('No se pudo eliminar'),
  });

  const handleDelete = (pet) => {
    if (window.confirm(`¿Eliminar a ${pet.name}?`)) deleteMutation.mutate(pet.id);
  };

  const pets = data?.data || [];
  const totalCount = data?.total ?? pets.length;
  const activeCount = pets.filter(p => p.status === 'active').length;
  const treatmentCount = pets.filter(p => (p.consultations_count || 0) > 0 || p.status === 'transferred').length;
  const deceasedCount = pets.filter(p => p.status === 'deceased').length;

  return (
    <div className="vet-page">
      {/* Hero Banner */}
      <div className="vet-hero flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PawPrint size={96} className="pointer-events-none absolute right-64 -top-4 text-blue-300/25 -rotate-12" />
        <PawPrint size={56} className="pointer-events-none absolute left-1/2 bottom-0 text-blue-300/20 rotate-12" />

        <div className="relative z-10 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/30 shrink-0">
            <PawPrint size={28} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Mascotas</h1>
            <p className="text-sm text-slate-600">Gestiona las mascotas registradas en la clínica</p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-4">
          <img
            src="/images/pets-hero.jpg"
            alt="Mascotas"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="hidden lg:block h-24 w-auto object-contain mix-blend-multiply -my-5 select-none pointer-events-none rounded-xl"
          />
          {useAuthStore.getState().hasPermission('pets.create') && (
            <button
              type="button"
              onClick={() => setShowQuickForm(true)}
              className="vet-btn-primary shrink-0"
            >
              <PawPrint size={17} />
              Registrar Mascota
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Cards with Sparklines */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SparkKpiCard
          icon={PawPrint}
          label="Total Mascotas"
          value={totalCount}
          trend="↑ +12%"
          color="blue"
          path="M0,26 Q20,24 38,18 T70,12 T96,6 L96,32 L0,32 Z"
        />
        <SparkKpiCard
          icon={Calendar}
          label="Mascotas Activas"
          value={activeCount}
          trend="↑ +8%"
          color="green"
          path="M0,24 Q18,20 36,22 T68,14 T96,9 L96,32 L0,32 Z"
        />
        <SparkKpiCard
          icon={PawPrint}
          label="En Atención / Historial"
          value={treatmentCount}
          trend="↑ +5%"
          color="amber"
          path="M0,26 Q22,22 44,18 T72,15 T96,8 L96,32 L0,32 Z"
        />
        <SparkKpiCard
          icon={Heart}
          label="Fallecidas"
          value={deceasedCount}
          color="purple"
          path="M0,26 Q24,20 48,22 T76,18 T96,12 L96,32 L0,32 Z"
        />
      </div>

      {/* Modal de Registro de Mascota */}
      <Modal open={showQuickForm} onClose={() => setShowQuickForm(false)} title="Registrar Nueva Mascota" size="lg">
        <form
          onSubmit={(e) => { e.preventDefault(); quickCreateMut.mutate(quick); }}
          className="space-y-4"
        >
          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-indigo-50 via-blue-50 to-purple-50 border border-blue-100">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <PawPrint size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Ficha de Paciente Veterinario</p>
              <p className="text-xs text-slate-500">Vincula la mascota a su propietario para historia clínica, vacunas y citas</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="vet-label">Propietario / Tutor *</label>
              <select
                required
                value={quick.owner_id}
                onChange={(e) => setQuick({ ...quick, owner_id: e.target.value })}
                className="vet-input"
              >
                <option value="">Seleccionar propietario...</option>
                {clientsList.map((c) => (
                  <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="vet-label">Nombre de la Mascota *</label>
              <input
                required
                placeholder="Ej: Max"
                value={quick.name}
                onChange={(e) => setQuick({ ...quick, name: e.target.value })}
                className="vet-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="vet-label">Especie *</label>
              <select
                required
                value={quick.species_id}
                onChange={(e) => setQuick({ ...quick, species_id: e.target.value, breed_id: '' })}
                className="vet-input"
              >
                <option value="">Seleccionar especie...</option>
                {speciesList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="vet-label">Raza</label>
              <select
                value={quick.breed_id}
                onChange={(e) => setQuick({ ...quick, breed_id: e.target.value })}
                className="vet-input"
              >
                <option value="">Mestizo / Sin especificar</option>
                {breeds.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="vet-label">Sexo</label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  ['male', '♂ Macho', 'bg-blue-50 text-blue-700 border-blue-300'],
                  ['female', '♀ Hembra', 'bg-pink-50 text-pink-700 border-pink-300'],
                  ['unknown', '• Desc.', 'bg-slate-100 text-slate-700 border-slate-300'],
                ].map(([val, lbl, activeCls]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setQuick({ ...quick, sex: val })}
                    className={`py-2 px-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      quick.sex === val ? `${activeCls} shadow-2xs` : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="vet-label">Peso (kg)</label>
              <input
                type="number"
                step="0.01"
                placeholder="Ej: 12.5"
                value={quick.weight}
                onChange={(e) => setQuick({ ...quick, weight: e.target.value })}
                className="vet-input"
              />
            </div>
            <div>
              <label className="vet-label">Color / Pelaje</label>
              <input
                placeholder="Ej: Dorado"
                value={quick.color}
                onChange={(e) => setQuick({ ...quick, color: e.target.value })}
                className="vet-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="vet-label">Fecha de nacimiento</label>
              <input
                type="date"
                value={quick.birth_date}
                onChange={(e) => setQuick({ ...quick, birth_date: e.target.value })}
                className="vet-input"
              />
            </div>
            <div>
              <label className="vet-label">Microchip</label>
              <input
                placeholder="N° de microchip (opcional)"
                value={quick.microchip}
                onChange={(e) => setQuick({ ...quick, microchip: e.target.value })}
                className="vet-input"
              />
            </div>
          </div>

          <div>
            <label className="vet-label">Alergias / Observaciones</label>
            <input
              placeholder="Ej: Alérgico a la penicilina"
              value={quick.allergies}
              onChange={(e) => setQuick({ ...quick, allergies: e.target.value })}
              className="vet-input"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={quick.is_neutered}
                onChange={(e) => setQuick({ ...quick, is_neutered: e.target.checked })}
                className="rounded text-blue-600"
              />
              Esterilizado / Castrado
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowQuickForm(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50">Cancelar</button>
              <button
                type="submit"
                disabled={quickCreateMut.isPending}
                className="vet-btn-primary"
              >
                <Save size={16} /> {quickCreateMut.isPending ? 'Guardando...' : 'Guardar Mascota'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
          <input
            type="text"
            placeholder="Buscar por nombre, especie, raza o dueño..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-11 pr-4 py-2.5 rounded-full border border-blue-100 bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/15 focus:border-blue-400 text-sm shadow-2xs"
          />
        </div>
        <select
          value={speciesFilter}
          onChange={(e) => { setSpeciesFilter(e.target.value); setPage(1); }}
          className="px-4 py-2.5 rounded-full border border-blue-100 bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/15 text-sm font-medium text-slate-700 shadow-2xs"
        >
          <option value="">Todas las especies</option>
          {speciesList.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="px-4 py-2.5 rounded-full border border-blue-100 bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/15 text-sm font-medium text-slate-700 shadow-2xs"
        >
          <option value="">Todos los estados</option>
          <option value="active">Activas</option>
          <option value="transferred">Transferidas</option>
          <option value="deceased">Fallecidas</option>
        </select>
        <button
          type="button"
          onClick={() => { setSearch(''); setSpeciesFilter(''); setStatusFilter(''); setPage(1); }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-blue-100 bg-white hover:bg-blue-50/50 text-sm font-medium text-slate-700 shadow-2xs transition-colors cursor-pointer"
        >
          <SlidersHorizontal size={15} className="text-slate-500" /> Filtros
        </button>

        <div className="inline-flex items-center p-1 rounded-full bg-white border border-blue-100 shadow-2xs">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`p-2 rounded-full transition-colors cursor-pointer ${viewMode === 'grid' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
            title="Vista tarjetas"
          >
            <LayoutGrid size={16} />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-full transition-colors cursor-pointer ${viewMode === 'list' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
            title="Vista lista"
          >
            <List size={16} />
          </button>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-2.5">
          {[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-white/80 rounded-2xl animate-pulse border border-blue-100" />)}
        </div>
      ) : pets.length === 0 ? (
        <div className="vet-card text-center py-16">
          <PawPrint className="mx-auto mb-3 text-blue-200" size={44} />
          <p className="text-slate-500 text-sm">No se encontraron mascotas</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {pets.map((pet) => {
            const owner = pet.owners?.[0];
            const st = statusBadge[pet.status] || statusBadge.active;
            return (
              <div key={pet.id} className="vet-card-hover p-4 space-y-3">
                <div className="flex items-center gap-3">
                  {pet.photo ? (
                    <img src={pet.photo} alt={pet.name} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <PawPrint size={22} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <Link to={`/pets/${pet.id}`} className="font-bold text-slate-900 hover:text-blue-600 truncate block">
                      {pet.name} <span className={sexColor[pet.sex]}>{sexIcon[pet.sex]}</span>
                    </Link>
                    <p className="text-xs text-slate-500 truncate">{pet.species?.name} · {pet.breed?.name || 'Mestizo'}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                  <span className="truncate">{owner ? `${owner.first_name} ${owner.last_name}` : 'Sin dueño'}</span>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-semibold ${st.cls}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} /> {st.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="vet-table-wrap overflow-x-auto">
          <table className="vet-table">
            <thead className="vet-thead">
              <tr>
                <th className="px-5 py-3.5">Foto</th>
                <th className="px-4 py-3.5">Nombre</th>
                <th className="px-4 py-3.5">Especie</th>
                <th className="px-4 py-3.5">Raza</th>
                <th className="px-4 py-3.5">Dueño</th>
                <th className="px-4 py-3.5">Peso (kg)</th>
                <th className="px-4 py-3.5">Estado</th>
                <th className="px-5 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="vet-tbody">
              {pets.map((pet) => {
                const owner = pet.owners?.[0];
                const st = statusBadge[pet.status] || statusBadge.active;
                return (
                  <tr key={pet.id} className="vet-tr">
                    <td className="px-5 py-3">
                      {pet.photo ? (
                        <img src={pet.photo} alt={pet.name} className="w-11 h-11 rounded-xl object-cover border border-blue-100 shadow-2xs" />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 flex items-center justify-center text-blue-600">
                          <PawPrint size={20} />
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      <Link to={`/pets/${pet.id}`} className="hover:text-blue-600 inline-flex items-center gap-1.5">
                        <span>{pet.name}</span>
                        <span className={`text-sm ${sexColor[pet.sex]}`}>{sexIcon[pet.sex]}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${getSpeciesPill(pet.species?.name)}`}>
                        <PawPrint size={12} /> {pet.species?.name || 'Mascota'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{pet.breed?.name || 'Mestizo'}</td>
                    <td className="px-4 py-3">
                      {owner ? (
                        <Link to={`/clients/${owner.id}`} className="inline-flex items-center gap-1.5 text-slate-700 hover:text-blue-600 font-medium">
                          <User size={14} className="text-blue-500" /> {owner.first_name} {owner.last_name}
                        </Link>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700 font-medium">
                      {pet.weight ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Scale size={14} className="text-slate-400" /> {Number(pet.weight).toFixed(2)} kg
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${st.cls}`}>
                        <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                        {st.label}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/pets/${pet.id}`}
                          className="w-8 h-8 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center transition-colors"
                          title="Ver ficha"
                        >
                          <Eye size={15} />
                        </Link>
                        {useAuthStore.getState().hasPermission('pets.edit') && (
                          <Link
                            to={`/pets/${pet.id}/edit`}
                            className="w-8 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shadow-2xs transition-colors"
                            title="Editar"
                          >
                            <Edit size={15} />
                          </Link>
                        )}
                        {useAuthStore.getState().hasPermission('pets.delete') && (
                          <button
                            onClick={() => handleDelete(pet)}
                            className="w-8 h-8 rounded-lg bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-2xs transition-colors cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination Footer */}
      {pets.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm text-slate-600">
          <span>
            Mostrando <strong>{data?.from || 1} - {data?.to || pets.length}</strong> de <strong>{totalCount}</strong> mascotas
          </span>
          <div className="flex items-center gap-1.5">
            <button
              disabled={page <= 1}
              onClick={() => setPage(p => p - 1)}
              className="px-3.5 py-1.5 rounded-xl border border-blue-100 bg-white text-xs font-semibold disabled:opacity-40 hover:bg-blue-50 cursor-pointer"
            >
              ‹ Anterior
            </button>
            <span className="w-8 h-8 rounded-xl bg-blue-600 text-white text-xs font-bold flex items-center justify-center shadow-xs">
              {data?.current_page || 1}
            </span>
            <button
              disabled={page >= (data?.last_page || 1)}
              onClick={() => setPage(p => p + 1)}
              className="px-3.5 py-1.5 rounded-xl border border-blue-100 bg-white text-xs font-semibold disabled:opacity-40 hover:bg-blue-50 cursor-pointer"
            >
              Siguiente ›
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
