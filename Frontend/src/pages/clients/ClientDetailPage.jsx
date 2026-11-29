import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { clientsApi } from '../../api';
import Modal from '../../components/ui/Modal';
import toast from 'react-hot-toast';
import { ArrowLeft, Phone, Mail, MapPin, PawPrint, Plus, Edit, Trash2, ShoppingBag, ShieldAlert } from 'lucide-react';

export default function ClientDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [contactModal, setContactModal] = useState(false);
  const [contactForm, setContactForm] = useState({ name: '', relationship: '', phone: '', email: '', is_emergency: true });

  const { data: client, isLoading } = useQuery({
    queryKey: ['client', id],
    queryFn: () => clientsApi.get(id).then((r) => r.data),
  });

  const addContactMutation = useMutation({
    mutationFn: (d) => clientsApi.addContact(id, d),
    onSuccess: () => {
      qc.invalidateQueries(['client', id]);
      setContactModal(false);
      setContactForm({ name: '', relationship: '', phone: '', email: '', is_emergency: true });
      toast.success('Contacto agregado');
    },
    onError: () => toast.error('Error al agregar contacto'),
  });

  const delContactMutation = useMutation({
    mutationFn: (cid) => clientsApi.deleteContact(id, cid),
    onSuccess: () => { qc.invalidateQueries(['client', id]); toast.success('Contacto eliminado'); },
  });

  if (isLoading) return <div className="p-6 max-w-6xl mx-auto animate-pulse"><div className="h-40 bg-slate-200 rounded-2xl" /></div>;
  if (!client) return <div className="p-6">Cliente no encontrado.</div>;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/clients" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft size={16} /> Volver a clientes
        </Link>
        <div className="flex gap-2">
          <Link to={`/clients/${id}/edit`} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Edit size={15} /> Editar
          </Link>
          <Link to={`/pets/new?owner_id=${id}`} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700">
            <Plus size={15} /> Agregar Mascota
          </Link>
        </div>
      </div>

      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row md:items-center gap-6">
        <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-2xl font-bold shrink-0">
          {client.first_name?.[0]}{client.last_name?.[0]}
        </div>
        <div className="flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{client.first_name} {client.last_name}</h1>
            {client.document_number && (
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-xs font-medium text-slate-600">
                {client.document_type}: {client.document_number}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-slate-600 pt-1">
            {client.phone && <span className="flex items-center gap-1.5"><Phone size={14} className="text-slate-400" /> {client.phone}</span>}
            {client.email && <span className="flex items-center gap-1.5"><Mail size={14} className="text-slate-400" /> {client.email}</span>}
            {client.address && <span className="flex items-center gap-1.5"><MapPin size={14} className="text-slate-400" /> {client.address}</span>}
          </div>
          {client.notes && <p className="text-xs text-slate-500 pt-1">{client.notes}</p>}
        </div>
        <div className="bg-slate-50 rounded-xl p-4 text-right border border-slate-100">
          <p className="text-xs text-slate-500">Mascotas</p>
          <p className="text-2xl font-bold text-slate-900">{client.pets_count ?? client.pets?.length ?? 0}</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Pets */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><PawPrint size={18} className="text-purple-600" /> Mascotas</h2>
            <Link to={`/pets/new?owner_id=${id}`} className="text-xs font-semibold text-blue-600 hover:underline">+ Nueva mascota</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {!client.pets?.length ? (
              <p className="p-6 text-sm text-slate-400 text-center">Este cliente aún no tiene mascotas registradas.</p>
            ) : (
              client.pets.map((pet) => (
                <Link key={pet.id} to={`/pets/${pet.id}`} className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center"><PawPrint size={18} /></div>
                    <div>
                      <p className="font-semibold text-slate-900">{pet.name}</p>
                      <p className="text-xs text-slate-500">{pet.species?.name} · {pet.breed?.name || 'Mestizo'} · {pet.weight ? `${pet.weight} kg` : 'Sin peso'}</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-blue-600">Ver ficha →</span>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Emergency Contacts */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><ShieldAlert size={17} className="text-amber-500" /> Contactos</h2>
            <button onClick={() => setContactModal(true)} className="text-xs font-semibold text-blue-600 hover:underline">+ Agregar</button>
          </div>
          <div className="p-4 space-y-3">
            {!client.contacts?.length ? (
              <p className="text-xs text-slate-400 text-center py-4">Sin contactos adicionales</p>
            ) : (
              client.contacts.map((ct) => (
                <div key={ct.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{ct.name}</p>
                    <p className="text-xs text-slate-500">{ct.relationship || 'Contacto'} · {ct.phone}</p>
                  </div>
                  <button onClick={() => delContactMutation.mutate(ct.id)} className="text-slate-400 hover:text-red-500 p-1"><Trash2 size={14} /></button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Sales History */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <ShoppingBag size={18} className="text-emerald-600" />
          <h2 className="font-semibold text-slate-900">Historial de Compras y Pagos</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {!client.sales?.length ? (
            <p className="p-6 text-sm text-slate-400 text-center">No hay ventas registradas para este cliente.</p>
          ) : (
            client.sales.map((s) => (
              <div key={s.id} className="px-6 py-3 flex items-center justify-between text-sm">
                <div>
                  <span className="font-mono font-semibold text-slate-800">{s.invoice_number}</span>
                  <span className="ml-3 text-xs text-slate-400">{new Date(s.created_at).toLocaleDateString('es-BO')}</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-semibold text-slate-900">Bs {Number(s.total).toFixed(2)}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${s.payment_status === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                    {s.payment_status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <Modal open={contactModal} onClose={() => setContactModal(false)} title="Nuevo contacto de emergencia" size="sm">
        <form onSubmit={(e) => { e.preventDefault(); addContactMutation.mutate(contactForm); }} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre completo *</label>
            <input required value={contactForm.name} onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Parentesco / Relación</label>
              <input value={contactForm.relationship} onChange={(e) => setContactForm({ ...contactForm, relationship: e.target.value })} placeholder="Familiar, vecino..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Teléfono *</label>
              <input required value={contactForm.phone} onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setContactModal(false)} className="px-4 py-2 rounded-xl border text-sm">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold">Guardar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
