import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { consultationsApi, openPdfWithAuth } from '../../api';
import { Plus, FileText, FileDown, Stethoscope, PawPrint } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

export default function ConsultationsPage() {
  const { hasPermission } = useAuthStore();
  const canCreate = hasPermission('consultations.create');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['consultations', page],
    queryFn: () => consultationsApi.list({ page, per_page: 20 }).then((r) => r.data),
  });

  return (
    <div className="vet-page max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Historia Clínica</h1>
          <p className="text-sm text-slate-500">Registro inmutable de atenciones médicas ({data?.total ?? 0})</p>
        </div>
        {canCreate && (
          <Link to="/consultations/new" className="vet-btn-primary">
            <Plus size={18} /> Nueva Consulta
          </Link>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="h-24 bg-slate-200 rounded-2xl animate-pulse" />)}</div>
      ) : !data?.data?.length ? (
        <div className="vet-card p-16 text-center">
          <Stethoscope className="mx-auto text-slate-300 mb-3" size={44} />
          <p className="text-slate-500 text-sm">Aún no hay consultas registradas</p>
          <Link to="/consultations/new" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline">
            <Plus size={15} /> Registrar primera consulta
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {data.data.map((c) => (
            <div key={c.id} className="vet-card-hover p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 shrink-0"><FileText size={20} /></div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/pets/${c.pet_id}`} className="font-bold text-slate-900 hover:text-blue-600 flex items-center gap-1">
                        <PawPrint size={14} className="text-purple-500" /> {c.pet?.name}
                      </Link>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-600">{c.client?.first_name} {c.client?.last_name}</span>
                      <span className="text-xs font-mono text-slate-400">· {new Date(c.consultation_date).toLocaleString('es-BO')}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-800 mt-1">{c.reason}</p>
                    {(c.definitive_diagnosis || c.presumptive_diagnosis) && (
                      <p className="text-xs text-slate-500 mt-0.5">
                        <strong>Dx:</strong> {c.definitive_diagnosis || c.presumptive_diagnosis}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-slate-500 mr-2">Dr(a). {c.veterinarian?.name}</span>
                  {c.prescriptions?.length > 0 && (
                    <button
                      onClick={() => openPdfWithAuth(`/v1/pdf/consultations/${c.id}/prescription`)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100"
                    >
                      <FileDown size={14} /> Receta PDF
                    </button>
                  )}
                  <Link
                    to={`/pets/${c.pet_id}`}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Ver ficha
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
