import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { clientsApi } from '../../api';
import toast from 'react-hot-toast';
import { ArrowLeft, Save, UserCheck } from 'lucide-react';

export default function ClientFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [form, setForm] = useState({
    first_name: '', last_name: '', document_type: 'CI', document_number: '',
    email: '', phone: '', whatsapp: '', address: '', notes: '', data_consent: true,
  });

  const { data: existing } = useQuery({
    queryKey: ['client', id],
    queryFn: () => clientsApi.get(id).then((r) => r.data),
    enabled: isEdit,
  });

  useEffect(() => {
    if (existing) {
      setForm({
        first_name: existing.first_name || '',
        last_name: existing.last_name || '',
        document_type: existing.document_type || 'CI',
        document_number: existing.document_number || '',
        email: existing.email || '',
        phone: existing.phone || '',
        whatsapp: existing.whatsapp || '',
        address: existing.address || '',
        notes: existing.notes || '',
        data_consent: Boolean(existing.data_consent),
      });
    }
  }, [existing]);

  const mutation = useMutation({
    mutationFn: (payload) => isEdit ? clientsApi.update(id, payload) : clientsApi.create(payload),
    onSuccess: (res) => {
      qc.invalidateQueries(['clients']);
      toast.success(isEdit ? 'Cliente actualizado' : 'Cliente registrado');
      navigate(`/clients/${res.data.id || id}`);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Error al guardar cliente'),
  });

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <Link to="/clients" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-4">
        <ArrowLeft size={16} /> Volver a clientes
      </Link>

      <div className="vet-card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3 bg-slate-50/70">
          <div className="p-2.5 rounded-xl bg-blue-600 text-white shadow-xs"><UserCheck size={18} /></div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">{isEdit ? 'Editar Cliente' : 'Registrar Cliente'}</h1>
            <p className="text-xs text-slate-500">Formulario compacto en línea para propietario</p>
          </div>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(form); }} className="p-6 space-y-4">
          {/* Row 1: 4 fields in one line */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="vet-label">Nombre(s) *</label>
              <input required value={form.first_name} onChange={set('first_name')} className="vet-input" />
            </div>
            <div>
              <label className="vet-label">Apellido(s) *</label>
              <input required value={form.last_name} onChange={set('last_name')} className="vet-input" />
            </div>
            <div>
              <label className="vet-label">Documento (Tipo y N°)</label>
              <div className="flex gap-1.5">
                <select value={form.document_type} onChange={set('document_type')} className="w-24 px-2 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm">
                  <option value="CI">CI</option>
                  <option value="NIT">NIT</option>
                  <option value="PASSPORT">Pas.</option>
                </select>
                <input value={form.document_number} onChange={set('document_number')} placeholder="Número" className="vet-input" />
              </div>
            </div>
            <div>
              <label className="vet-label">Teléfono / WhatsApp</label>
              <input value={form.phone} onChange={set('phone')} placeholder="71234567" className="vet-input" />
            </div>
          </div>

          {/* Row 2: Email, Address, Notes in one line */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="vet-label">Correo electrónico</label>
              <input type="email" value={form.email} onChange={set('email')} placeholder="correo@ejemplo.com" className="vet-input" />
            </div>
            <div>
              <label className="vet-label">Dirección</label>
              <input value={form.address} onChange={set('address')} placeholder="Av. / Calle..." className="vet-input" />
            </div>
            <div>
              <label className="vet-label">Notas internas</label>
              <input value={form.notes} onChange={set('notes')} placeholder="Observaciones..." className="vet-input" />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
              <input type="checkbox" checked={form.data_consent} onChange={set('data_consent')} className="rounded text-blue-600" />
              Autoriza tratamiento de datos y recordatorios por WhatsApp/Email
            </label>
            <div className="flex gap-2">
              <Link to="/clients" className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50">Cancelar</Link>
              <button type="submit" disabled={mutation.isPending} className="vet-btn-primary">
                <Save size={16} /> {mutation.isPending ? 'Guardando...' : 'Guardar cliente'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
