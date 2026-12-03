import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { reportsApi } from '../../api';
import { useAuthStore } from '../../store/authStore';
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis,
  Tooltip, CartesianGrid, PieChart, Pie, Cell
} from 'recharts';
import {
  TrendingUp, ShoppingCart, Stethoscope, Package, AlertCircle,
  Download, FileDown, Calendar, Trophy, Clock, CreditCard,
  QrCode, Banknote, PawPrint, Pill, Syringe, ArrowRight, Scissors,
  BedDouble, HeartPulse, Wallet, Activity
} from 'lucide-react';

const toLocalDate = (d = new Date()) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const METHOD_BADGE = {
  cash:     { label: 'Efectivo',      cls: 'bg-blue-50 text-blue-700 border-blue-200/70',     icon: Banknote },
  qr:       { label: 'QR',            cls: 'bg-purple-50 text-purple-700 border-purple-200/70', icon: QrCode },
  card:     { label: 'Tarjeta',       cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/70', icon: CreditCard },
  transfer: { label: 'Transferencia', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200/70', icon: Wallet },
};

function ItemIcon({ item }) {
  const n = (item.name || '').toLowerCase();
  if (n.includes('vacuna')) return <Syringe size={18} className="text-sky-600" />;
  if (item.type === 'medication') return <Pill size={18} className="text-blue-600" />;
  if (item.type === 'service') return <Stethoscope size={18} className="text-indigo-600" />;
  return <Package size={18} className="text-amber-600" />;
}

export default function ReportsPage() {
  const { user } = useAuthStore();
  const [from, setFrom] = useState(() => toLocalDate(new Date(Date.now() - 29 * 86400000)));
  const [to, setTo] = useState(() => toLocalDate());
  const [activePreset, setActivePreset] = useState('30d');
  const [periodMode, setPeriodMode] = useState('daily'); // daily, weekly, monthly

  const { data, isLoading } = useQuery({
    queryKey: ['reports', from, to, periodMode],
    queryFn: () => reportsApi.summary({ from, to, group_by: periodMode }).then((r) => r.data),
    refetchOnMount: 'always',
  });

  const applyPreset = (key) => {
    const today = new Date();
    setActivePreset(key);
    setTo(toLocalDate(today));
    if (key === 'today') {
      setFrom(toLocalDate(today));
    } else if (key === '7d') {
      setFrom(toLocalDate(new Date(Date.now() - 6 * 86400000)));
    } else if (key === 'month') {
      setFrom(toLocalDate(new Date(today.getFullYear(), today.getMonth(), 1)));
    } else {
      setFrom(toLocalDate(new Date(Date.now() - 29 * 86400000)));
    }
  };

  const rawMethods = data?.payments_by_method || [];
  const posM = data?.pos_by_method || [];
  const gM   = data?.grooming_summary?.by_method || [];
  const getM = (arr, k) => arr.find(x => x.method === k) || { total: 0, count: 0 };

  const cashEntry     = getM(rawMethods, 'cash');
  const qrEntry       = getM(rawMethods, 'qr');
  const cardEntry     = getM(rawMethods, 'card');
  const transferEntry = getM(rawMethods, 'transfer');

  const cashTotal     = Number(cashEntry.total || 0);
  const qrTotal       = Number(qrEntry.total || 0);
  const cardTotal     = Number(cardEntry.total || 0);
  const transferTotal = Number(transferEntry.total || 0);
  const methodsTotal  = cashTotal + qrTotal + cardTotal + transferTotal;

  const paymentChartData = [
    { name: 'Efectivo',      value: cashTotal,     count: Number(cashEntry.count || 0),     color: '#2563eb' },
    { name: 'QR',            value: qrTotal,       count: Number(qrEntry.count || 0),       color: '#9333ea' },
    ...(cardTotal > 0 ? [{ name: 'Tarjeta', value: cardTotal, count: Number(cardEntry.count || 0), color: '#16a34a' }] : []),
    ...(transferTotal > 0 ? [{ name: 'Transferencia', value: transferTotal, count: Number(transferEntry.count || 0), color: '#6366f1' }] : []),
  ];

  const chartSeries = (data?.revenue_by_day || []).map(d => ({
    date: periodMode === 'monthly' ? d.date : (d.date?.slice(5) || d.date),
    total: Number(d.total || 0),
    qr: Number(d.qr || 0),
  }));

  const exportCsv = () => {
    if (!data) return;
    const posCash = getM(posM, 'cash');
    const posQr   = getM(posM, 'qr');
    const gCash   = getM(gM, 'cash');
    const gQr     = getM(gM, 'qr');

    const lines = [
      ['REPORTE GENERAL DE CLINICA', `${from} a ${to}`],
      [],
      ['AREA', 'TOTAL (Bs)', 'EFECTIVO (Bs)', 'PAGOS EFECTIVO', 'QR (Bs)', 'PAGOS QR'],
      ['Todo el Sistema', Number(data.total_revenue || 0).toFixed(2), cashTotal.toFixed(2), cashEntry.count || 0, qrTotal.toFixed(2), qrEntry.count || 0],
      ['Ventas (POS)', Number(data.pos_revenue || 0).toFixed(2), Number(posCash.total || 0).toFixed(2), posCash.count || 0, Number(posQr.total || 0).toFixed(2), posQr.count || 0],
      ['Peluqueria', Number(data.grooming_summary?.revenue || 0).toFixed(2), Number(gCash.total || 0).toFixed(2), gCash.count || 0, Number(gQr.total || 0).toFixed(2), gQr.count || 0],
      ['Hotel / Guarderia', Number(data.hotel_summary?.revenue || 0).toFixed(2), '-', data.hotel_summary?.count || 0, '-', '-'],
      [],
      ['PRODUCTOS Y SERVICIOS MAS VENDIDOS', 'TIPO', 'CANTIDAD', 'INGRESOS (Bs)'],
      ...(data.top_items || []).map(i => [i.name, i.type, i.qty, Number(i.revenue || 0).toFixed(2)]),
    ];

    const csv = lines.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `reporte-clinica-${from}-${to}.csv`;
    a.click();
  };

  return (
    <div className="vet-page">
      {/* Encabezado visible solo en impresión PDF */}
      <div className="hidden print:block border-b border-slate-300 pb-3 mb-4">
        <h1 className="text-xl font-bold text-slate-900">{user?.tenant?.name || 'Clínica Veterinaria'} — Reporte General</h1>
        <p className="text-xs text-slate-600">Período: {from} al {to} · Generado el {toLocalDate()}</p>
      </div>

      {/* 1. Hero Banner + Presets de Fecha */}
      <div className="vet-hero flex flex-col gap-4 no-print">
        <PawPrint size={96} className="pointer-events-none absolute left-1/2 -top-4 text-blue-300/20 -rotate-12" />

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/30 shrink-0">
              <TrendingUp size={27} />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Reportes y Estadísticas</h1>
              <p className="text-sm text-slate-600">Resumen financiero unificado, áreas de servicio y actividad clínica</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Presets rápidos */}
            <div className="inline-flex bg-white/90 p-1 rounded-xl border border-blue-100 text-xs font-semibold shadow-2xs">
              {[
                ['today', 'Hoy'],
                ['7d',    '7 días'],
                ['month', 'Este mes'],
                ['30d',   '30 días'],
              ].map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => applyPreset(k)}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    activePreset === k ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-blue-100 shadow-2xs">
              <Calendar size={15} className="text-blue-600" />
              <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setActivePreset('custom'); }} className="text-xs font-semibold text-slate-700 bg-transparent outline-none" />
              <span className="text-slate-400 text-xs">–</span>
              <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setActivePreset('custom'); }} className="text-xs font-semibold text-slate-700 bg-transparent outline-none" />
            </div>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
            >
              <FileDown size={15} /> Exportar PDF
            </button>
            <button
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
            >
              <Download size={15} /> Exportar CSV
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-white/80 rounded-2xl animate-pulse border border-blue-100" />)}
        </div>
      ) : (
        <>
          {/* 2. 4 KPIs Principales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50/90 to-teal-50/60 p-4 flex items-center gap-3.5 shadow-2xs">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                <ShoppingCart size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-600">Ingresos Totales Clínica</p>
                <p className="text-xl font-extrabold text-slate-900">Bs {Number(data?.total_revenue || 0).toFixed(2)}</p>
                <p className="text-[11px] font-semibold text-emerald-700 truncate">
                  POS: Bs {Number(data?.pos_revenue || 0).toFixed(0)} · Peluq.: Bs {Number(data?.grooming_summary?.revenue || 0).toFixed(0)} · Hotel: Bs {Number(data?.hotel_summary?.revenue || 0).toFixed(0)}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-blue-200/70 bg-gradient-to-br from-blue-50/90 to-sky-50/60 p-4 flex items-center gap-3.5 shadow-2xs">
              <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                <Stethoscope size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-600">Consultas Médicas</p>
                <p className="text-xl font-extrabold text-slate-900">{data?.consultations_count || 0}</p>
                <p className="text-[11px] font-semibold text-blue-600">atenciones en el período</p>
              </div>
            </div>

            <div className="rounded-2xl border border-rose-200/70 bg-gradient-to-br from-rose-50/90 to-pink-50/60 p-4 flex items-center gap-3.5 shadow-2xs">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <HeartPulse size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-600">Hospitalización & Hotel</p>
                <p className="text-xl font-extrabold text-slate-900">{data?.hospitalization_summary?.active || 0} internados</p>
                <p className="text-[11px] font-medium text-slate-500">
                  {data?.hospitalization_summary?.period || 0} ingresos · {data?.hotel_summary?.count || 0} reservas hotel
                </p>
              </div>
            </div>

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

          {/* 3. Desglose por Área: Todo el Sistema, Ventas POS y Peluquería (Total, Efectivo y QR) */}
          {(() => {
            const rows = [
              {
                title: 'Todo el Sistema (Clínica)',
                badge: `${(data?.sales_count || 0) + (data?.grooming_summary?.count || 0) + (data?.hotel_summary?.count || 0)} ops`,
                cls: 'border-emerald-200 bg-emerald-50/40',
                icon: TrendingUp,
                iconCls: 'bg-emerald-100 text-emerald-700',
                total: Number(data?.total_revenue || 0),
                cash: cashEntry,
                qr: qrEntry,
              },
              {
                title: 'Ventas (POS)',
                badge: `${data?.sales_count || 0} ventas`,
                cls: 'border-blue-200 bg-blue-50/40',
                icon: ShoppingCart,
                iconCls: 'bg-blue-100 text-blue-700',
                total: Number(data?.pos_revenue || 0),
                cash: getM(posM, 'cash'),
                qr: getM(posM, 'qr'),
              },
              {
                title: 'Peluquería (Grooming)',
                badge: `${data?.grooming_summary?.count || 0} servicios`,
                cls: 'border-purple-200 bg-purple-50/40',
                icon: Scissors,
                iconCls: 'bg-purple-100 text-purple-700',
                total: Number(data?.grooming_summary?.revenue || 0),
                cash: getM(gM, 'cash'),
                qr: getM(gM, 'qr'),
              },
            ];

            return (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {rows.map((r) => {
                  const RIcon = r.icon;
                  return (
                    <div key={r.title} className={`vet-card p-4 border ${r.cls} space-y-3`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${r.iconCls}`}><RIcon size={16} /></span>
                          <h3 className="text-sm font-extrabold text-slate-900">{r.title}</h3>
                        </div>
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/90 text-slate-600 border border-slate-200">{r.badge}</span>
                      </div>
                      <p className="text-2xl font-extrabold text-slate-900">Bs {r.total.toFixed(2)}</p>
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-black/5 text-xs">
                        <div className="p-2.5 rounded-xl bg-white/90 border border-blue-100/70">
                          <p className="text-[11px] font-semibold text-blue-700 flex items-center gap-1"><Banknote size={12} /> Efectivo ({r.cash.count || 0})</p>
                          <p className="font-extrabold text-slate-900 mt-0.5">Bs {Number(r.cash.total || 0).toFixed(2)}</p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white/90 border border-purple-100/70">
                          <p className="text-[11px] font-semibold text-purple-700 flex items-center gap-1"><QrCode size={12} /> QR ({r.qr.count || 0})</p>
                          <p className="font-extrabold text-slate-900 mt-0.5">Bs {Number(r.qr.total || 0).toFixed(2)}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* 4. Gráficas: Ingresos del Período + Métodos de Pago */}
          <div className="grid lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 vet-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
                  <TrendingUp size={18} className="text-blue-600" /> Ingresos de la Clínica
                </h2>
                <div className="inline-flex bg-slate-100 p-1 rounded-xl text-xs font-semibold no-print">
                  {[
                    ['daily',   'Diario'],
                    ['weekly',  'Semanal'],
                    ['monthly', 'Mensual'],
                  ].map(([k, lbl]) => (
                    <button
                      key={k}
                      onClick={() => setPeriodMode(k)}
                      className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                        periodMode === k ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-center gap-5 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Total Clínica (Bs)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500" /> Cobrado por QR (Bs)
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
                      <Bar dataKey="total" name="Total (Bs)" fill="#3b82f6" radius={[6, 6, 0, 0]} maxBarSize={28} />
                      <Line type="monotone" dataKey="qr" name="Por QR (Bs)" stroke="#9333ea" strokeWidth={2.5} dot={{ r: 3, fill: '#9333ea' }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-slate-400 py-20 text-center">Sin movimientos registrados en este rango de fechas.</p>
              )}
            </div>

            {/* Donut Métodos de Pago (Toda la Clínica) */}
            <div className="vet-card p-5 flex flex-col justify-between space-y-4">
              <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
                <CreditCard size={18} className="text-blue-600" /> Pagos por Método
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

                <div className="flex-1 w-full space-y-2.5">
                  {paymentChartData.map((m) => {
                    const pct = methodsTotal > 0 ? ((m.value / methodsTotal) * 100).toFixed(1) : '0.0';
                    return (
                      <div key={m.name} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50/80 border border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: m.color }} />
                          <div>
                            <p className="text-xs font-bold text-slate-800">{m.name} <span className="text-[11px] font-semibold text-slate-500">({m.count} {m.count === 1 ? 'pago' : 'pagos'})</span></p>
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

          {/* 5. Productos Top + Últimos Cobros (POS y Peluquería) */}
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="vet-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
                  <Trophy size={18} className="text-amber-500" /> Productos y Servicios Top
                </h2>
                <Link to="/inventory" className="no-print inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors">
                  Ver Inventario <ArrowRight size={13} />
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
                      <span className="text-slate-500 font-medium">{Number(item.qty)} uds</span>
                      <span className="font-extrabold text-slate-900">Bs {Number(item.revenue).toFixed(2)}</span>
                    </div>
                  </div>
                ))}
                {!data?.top_items?.length && (
                  <p className="text-xs text-slate-400 py-8 text-center">Sin ventas de productos en este período.</p>
                )}
              </div>
            </div>

            <div className="vet-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
                  <Clock size={18} className="text-blue-600" /> Últimos Cobros (POS y Peluquería)
                </h2>
                <Link to="/sales" className="no-print inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors">
                  Ir al POS <ArrowRight size={13} />
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-100">
                      <th className="pb-2.5 text-left font-semibold">Fecha</th>
                      <th className="pb-2.5 text-left font-semibold">Área</th>
                      <th className="pb-2.5 text-left font-semibold">Concepto / Cliente</th>
                      <th className="pb-2.5 text-center font-semibold">Pago</th>
                      <th className="pb-2.5 text-right font-semibold">Monto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.recent_movements || []).map((m) => {
                      const mb = METHOD_BADGE[m.method] || METHOD_BADGE.cash;
                      const MIcon = mb.icon;
                      return (
                        <tr key={m.id} className="hover:bg-blue-50/30">
                          <td className="py-2.5 text-slate-500 whitespace-nowrap">
                            {new Date(m.date).toLocaleString('es-BO', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="py-2.5">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${m.source === 'Peluquería' ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'}`}>
                              {m.source}
                            </span>
                          </td>
                          <td className="py-2.5 font-semibold text-slate-800 truncate max-w-[160px]">{m.concept}</td>
                          <td className="py-2.5 text-center">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${mb.cls}`}>
                              <MIcon size={11} /> {mb.label}
                            </span>
                          </td>
                          <td className="py-2.5 text-right font-extrabold text-slate-900 whitespace-nowrap">
                            Bs {Number(m.amount).toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                    {!data?.recent_movements?.length && (
                      <tr><td colSpan={5} className="py-8 text-center text-slate-400">Sin cobros registrados en este período</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* 6. Bloque Clínico: Diagnósticos Frecuentes y Vacunas Próximas */}
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="vet-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
                  <Activity size={18} className="text-emerald-600" /> Diagnósticos Más Frecuentes
                </h2>
                <Link to="/consultations" className="no-print inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors">
                  Ver Consultas <ArrowRight size={13} />
                </Link>
              </div>
              <div className="space-y-2.5">
                {(data?.top_diagnoses || []).map((d, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50/80 border border-slate-100">
                    <span className="text-xs font-bold text-slate-800">{idx + 1}. {d.diagnosis}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">{d.count} casos</span>
                  </div>
                ))}
                {!data?.top_diagnoses?.length && (
                  <p className="text-xs text-slate-400 py-8 text-center">Sin diagnósticos registrados en este período.</p>
                )}
              </div>
            </div>

            <div className="vet-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
                  <Syringe size={18} className="text-rose-500" /> Vacunas Próximas (14 días)
                </h2>
                <Link to="/whatsapp" className="no-print inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors">
                  Enviar Recordatorio <ArrowRight size={13} />
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {(data?.upcoming_vaccines || []).map((v) => (
                  <div key={v.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 truncate">{v.pet_name} · <span className="text-blue-700">{v.vaccine_name}</span></p>
                      <p className="text-[11px] text-slate-500 truncate">{v.owner_name}{v.owner_phone ? ` · ${v.owner_phone}` : ''}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold whitespace-nowrap">{v.next_dose_date}</span>
                  </div>
                ))}
                {!data?.upcoming_vaccines?.length && (
                  <p className="text-xs text-slate-400 py-8 text-center">No hay vacunas próximas en los siguientes 14 días.</p>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
