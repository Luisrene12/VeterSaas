import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { reportsApi, salesApi } from '../../api';
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis,
  Tooltip, CartesianGrid, PieChart, Pie, Cell
} from 'recharts';
import {
  TrendingUp, ShoppingCart, Stethoscope, Package, AlertCircle,
  Download, FileDown, Calendar, Trophy, Clock, CreditCard,
  QrCode, Banknote, PawPrint, Pill, Syringe, ArrowRight, Scissors
} from 'lucide-react';

function ItemIcon({ item }) {
  const n = (item.name || '').toLowerCase();
  if (n.includes('vacuna')) return <Syringe size={18} className="text-sky-600" />;
  if (item.type === 'medication') return <Pill size={18} className="text-blue-600" />;
  if (item.type === 'service') return <Stethoscope size={18} className="text-indigo-600" />;
  return <Package size={18} className="text-amber-600" />;
}

const toLocalDate = (d = new Date()) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export default function ReportsPage() {
  const [from, setFrom] = useState(() => toLocalDate(new Date(Date.now() - 29 * 86400000)));
  const [to, setTo] = useState(() => toLocalDate());
  const [periodMode, setPeriodMode] = useState('daily');

  const { data, isLoading } = useQuery({
    queryKey: ['reports', from, to],
    queryFn: () => reportsApi.summary({ from, to }).then((r) => r.data),
    refetchOnMount: 'always',
  });

  const { data: recentSales } = useQuery({
    queryKey: ['reports-recent-sales'],
    queryFn: () => salesApi.list({ per_page: 5 }).then((r) => r.data.data || []),
    refetchOnMount: 'always',
  });

  const exportCsv = () => {
    if (!data?.top_items) return;
    const rows = [['Concepto', 'Tipo', 'Cantidad', 'Ingresos'], ...data.top_items.map(i => [i.name, i.type, i.qty, i.revenue])];
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `reporte-vetsaas-${from}-${to}.csv`;
    a.click();
  };

  const rawMethods = data?.payments_by_method || [];
  const cashTotal = Number(rawMethods.find(m => m.method === 'cash')?.total || 0);
  const qrTotal = Number(rawMethods.find(m => m.method === 'qr')?.total || 0);
  const cardTotal = Number(rawMethods.find(m => m.method === 'card')?.total || 0);
  const transferTotal = Number(rawMethods.find(m => m.method === 'transfer')?.total || 0);
  const methodsTotal = cashTotal + qrTotal + cardTotal + transferTotal;

  const paymentChartData = [
    { name: 'Efectivo',      value: cashTotal,     color: '#2563eb' },
    { name: 'QR',            value: qrTotal,       color: '#9333ea' },
    ...(cardTotal > 0 ? [{ name: 'Tarjeta', value: cardTotal, color: '#16a34a' }] : []),
    ...(transferTotal > 0 ? [{ name: 'Transferencia', value: transferTotal, color: '#6366f1' }] : []),
  ];

  const chartSeries = (data?.revenue_by_day || []).map(d => ({
    date: d.date?.slice(5) || d.date,
    total: Number(d.total || 0),
    qr: Number(d.qr || 0),
  }));

  return (
    <div className="vet-page">
      {/* Hero Banner */}
      <div className="vet-hero flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <PawPrint size={96} className="pointer-events-none absolute left-1/2 -top-4 text-blue-300/20 -rotate-12" />

        <div className="relative z-10 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/30 shrink-0">
            <TrendingUp size={27} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Reportes y Estadísticas</h1>
            <p className="text-sm text-slate-600">Análisis financiero, clínico y de inventario</p>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5">
          <img
            src="/images/pets-hero.jpg"
            alt="Mascotas"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="hidden 2xl:block h-24 w-auto object-contain mix-blend-multiply -my-5 mr-2 select-none pointer-events-none rounded-xl"
          />

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-blue-100 shadow-2xs">
            <Calendar size={15} className="text-blue-600" />
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="text-xs font-semibold text-slate-700 bg-transparent outline-none" />
            <span className="text-slate-400 text-xs">–</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="text-xs font-semibold text-slate-700 bg-transparent outline-none" />
          </div>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <FileDown size={15} /> Exportar PDF
          </button>
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <Download size={15} /> Exportar CSV
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-white/80 rounded-2xl animate-pulse border border-blue-100" />)}
        </div>
      ) : (
        <>
          {/* 4 Pastel KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50/90 to-teal-50/60 p-4 flex items-center gap-3.5 shadow-2xs">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                <ShoppingCart size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-600">Ingresos del Período</p>
                <p className="text-xl font-extrabold text-slate-900">Bs {Number(data?.total_revenue || 0).toFixed(2)}</p>
                <p className="text-[11px] font-semibold text-emerald-600">{data?.sales_count || 0} ventas emitidas</p>
              </div>
            </div>

            <div className="rounded-2xl border border-blue-200/70 bg-gradient-to-br from-blue-50/90 to-sky-50/60 p-4 flex items-center gap-3.5 shadow-2xs">
              <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                <Stethoscope size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-600">Consultas</p>
                <p className="text-xl font-extrabold text-slate-900">{data?.consultations_count || 0}</p>
                <p className="text-[11px] font-semibold text-blue-600">atenciones médicas</p>
              </div>
            </div>

            {(() => {
              const gs = data?.grooming_summary || {};
              const gMethods = gs.by_method || [];
              const gCash = Number(gMethods.find(m => m.method === 'cash')?.total || 0);
              const gQr   = Number(gMethods.find(m => m.method === 'qr')?.total || 0);
              return (
                <div className="rounded-2xl border border-purple-200/70 bg-gradient-to-br from-purple-50/90 to-indigo-50/60 p-4 flex items-center gap-3.5 shadow-2xs">
                  <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center shrink-0">
                    <Scissors size={22} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-600">Peluquería ({gs.count || 0})</p>
                    <p className="text-xl font-extrabold text-slate-900">Bs {Number(gs.revenue || 0).toFixed(2)}</p>
                    <p className="text-[11px] font-medium text-slate-500 truncate">
                      Efectivo: Bs {gCash.toFixed(0)} · QR: Bs {gQr.toFixed(0)}
                    </p>
                  </div>
                </div>
              );
            })()}

            <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-br from-amber-50/90 to-orange-50/60 p-4 flex items-center gap-3.5 shadow-2xs">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                <AlertCircle size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-600">Clientes por Cobrar</p>
                <p className="text-xl font-extrabold text-slate-900">Bs {Number(data?.accounts_receivable || 0).toFixed(2)}</p>
                <p className="text-[11px] font-medium text-slate-500">saldo pendiente</p>
              </div>
            </div>
          </div>

          {/* Middle Charts Row */}
          <div className="grid lg:grid-cols-3 gap-5">
            {/* Ventas del Período */}
            <div className="lg:col-span-2 vet-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
                  <TrendingUp size={18} className="text-blue-600" /> Ventas del Período
                </h2>

                <div className="inline-flex items-center p-1 rounded-full bg-slate-100 border border-blue-100 text-xs font-semibold">
                  {[
                    { id: 'daily', label: 'Diario' },
                    { id: 'weekly', label: 'Semanal' },
                    { id: 'monthly', label: 'Mensual' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPeriodMode(m.id)}
                      className={`px-3.5 py-1 rounded-full transition-colors cursor-pointer ${
                        periodMode === m.id ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-center gap-6 text-xs font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Ventas Totales
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500" /> Ventas por QR
                </span>
              </div>

              {chartSeries.length ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          border: 'none',
                          borderRadius: '12px',
                          color: '#fff',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="total" name="Ventas (Bs)" fill="#3b82f6" radius={[6, 6, 0, 0]} maxBarSize={26} />
                      <Line type="monotone" dataKey="qr" name="Por QR (Bs)" stroke="#9333ea" strokeWidth={2.5} dot={{ r: 3, fill: '#9333ea' }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-slate-400 py-20 text-center">Sin ventas registradas en este rango de fechas.</p>
              )}
            </div>

            {/* Ventas por Método de Pago (Solo Efectivo y QR) */}
            <div className="vet-card p-5 flex flex-col justify-between space-y-4">
              <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
                <CreditCard size={18} className="text-blue-600" /> Ventas por Método de Pago
              </h2>

              <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4 flex-1">
                <div className="relative w-44 h-44 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={methodsTotal > 0 ? paymentChartData : [{ name: 'Sin datos', value: 1, color: '#e2e8f0' }]}
                        dataKey="value"
                        innerRadius={52}
                        outerRadius={76}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {(methodsTotal > 0 ? paymentChartData : [{ color: '#e2e8f0' }]).map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-sm font-extrabold text-slate-900">Bs {methodsTotal.toFixed(2)}</span>
                    <span className="text-[11px] text-slate-400 font-medium">Total</span>
                  </div>
                </div>

                <div className="flex-1 w-full space-y-3">
                  {paymentChartData.map((m) => {
                    const pct = methodsTotal > 0 ? ((m.value / methodsTotal) * 100).toFixed(1) : '0.0';
                    return (
                      <div key={m.name} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50/80 border border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: m.color }} />
                          <div>
                            <p className="text-xs font-bold text-slate-800">{m.name}</p>
                            <p className="text-xs font-extrabold text-slate-900">Bs {m.value.toFixed(2)}</p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-slate-500">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Row */}
          <div className="grid lg:grid-cols-2 gap-5">
            {/* Productos Más Vendidos */}
            <div className="vet-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
                  <Trophy size={18} className="text-amber-500" /> Productos Más Vendidos
                </h2>
                <Link to="/inventory" className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors">
                  Ver Todos <ArrowRight size={13} />
                </Link>
              </div>

              <div className="divide-y divide-slate-100">
                {data?.top_items?.slice(0, 5).map((item, idx) => (
                  <div key={idx} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 text-xs font-extrabold text-slate-400">{idx + 1}</span>
                      <div className="w-9 h-9 rounded-xl bg-slate-50 border border-blue-100/70 flex items-center justify-center shrink-0">
                        <ItemIcon item={item} />
                      </div>
                      <span className="font-bold text-sm text-slate-800 truncate">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-4 shrink-0 text-xs">
                      <span className="text-slate-500 font-medium">{Number(item.qty)} ventas</span>
                      <span className="font-extrabold text-slate-900">Bs {Number(item.revenue).toFixed(2)}</span>
                    </div>
                  </div>
                ))}
                {!data?.top_items?.length && (
                  <p className="text-xs text-slate-400 py-8 text-center">Sin ventas de productos en este período.</p>
                )}
              </div>
            </div>

            {/* Últimas Ventas */}
            <div className="vet-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
                  <Clock size={18} className="text-blue-600" /> Últimas Ventas
                </h2>
                <Link to="/sales" className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors">
                  Ir al POS <ArrowRight size={13} />
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-100">
                      <th className="pb-2.5 text-left font-semibold">Fecha</th>
                      <th className="pb-2.5 text-left font-semibold">Cliente / Comprobante</th>
                      <th className="pb-2.5 text-center font-semibold">Método de Pago</th>
                      <th className="pb-2.5 text-right font-semibold">Monto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentSales?.map((s) => {
                      const method = s.payments?.[0]?.method === 'qr' ? 'qr' : 'cash';
                      return (
                        <tr key={s.id} className="hover:bg-blue-50/30">
                          <td className="py-3 text-slate-500 whitespace-nowrap">
                            {new Date(s.created_at).toLocaleString('es-BO', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="py-3 font-semibold text-slate-800">
                            {s.client ? `${s.client.first_name} ${s.client.last_name}` : s.invoice_number}
                          </td>
                          <td className="py-3 text-center">
                            {method === 'qr' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200/70 font-semibold">
                                <QrCode size={12} /> QR
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/70 font-semibold">
                                <Banknote size={12} /> Efectivo
                              </span>
                            )}
                          </td>
                          <td className="py-3 text-right font-extrabold text-slate-900">
                            Bs {Number(s.total).toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                    {!recentSales?.length && (
                      <tr><td colSpan={4} className="py-8 text-center text-slate-400">Sin ventas recientes</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
