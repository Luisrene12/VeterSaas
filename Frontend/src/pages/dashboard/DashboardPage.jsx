import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../../api';
import { useAuthStore } from '../../store/authStore';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Calendar,
  Users,
  PawPrint,
  Clock,
  Syringe,
  DollarSign,
  AlertTriangle,
  Plus,
  ArrowRight,
  Stethoscope,
  ShoppingCart,
  BarChart2,
  CreditCard,
  Trophy,
  Package,
  QrCode,
  Banknote,
  Wallet,
  Scissors,
  Hotel,
  HeartPulse,
  MessageCircle,
  Video,
} from 'lucide-react';

const methodConfig = {
  qr:       { label: 'QR',            cls: 'bg-purple-50 text-purple-700',   icon: QrCode },
  card:     { label: 'Tarjeta',       cls: 'bg-emerald-50 text-emerald-700', icon: CreditCard },
  cash:     { label: 'Efectivo',      cls: 'bg-blue-50 text-blue-700',       icon: Banknote },
  transfer: { label: 'Transferencia', cls: 'bg-indigo-50 text-indigo-700',   icon: Wallet },
};

function StatCard({ icon: Icon, label, value, color = 'blue', sub, to }) {
  const colorMap = {
    blue:   'from-blue-500 to-blue-600 shadow-blue-500/25',
    orange: 'from-orange-400 to-amber-500 shadow-amber-500/25',
    green:  'from-emerald-400 to-teal-500 shadow-emerald-500/25',
    teal:   'from-teal-500 to-cyan-600 shadow-teal-500/25',
    purple: 'from-purple-500 to-fuchsia-600 shadow-purple-500/25',
    red:    'from-rose-500 to-pink-600 shadow-rose-500/25',
  };

  const content = (
    <div className="vet-card-hover p-4 sm:p-5 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${colorMap[color]} text-white flex items-center justify-center shadow-md shrink-0`}>
        <Icon size={22} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">{label}</p>
        <p className="text-2xl font-extrabold text-slate-900 mt-0.5 tracking-tight truncate">{value ?? '—'}</p>
        {sub && <p className="text-[11px] text-slate-400 mt-0.5 truncate">{sub}</p>}
      </div>
    </div>
  );

  return to ? <Link to={to}>{content}</Link> : content;
}

function SalesTooltip({ active, payload, label, currency }) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  const total = payload.find((p) => p.dataKey === 'total')?.value ?? 0;
  const qr = payload.find((p) => p.dataKey === 'qr')?.value ?? 0;

  return (
    <div className="bg-slate-800 text-white rounded-xl px-3.5 py-2.5 shadow-xl text-xs space-y-1 border border-slate-700">
      <p className="font-bold text-slate-200">{point?.full_date || label}</p>
      <p className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
        Ventas: <span className="font-bold">{currency} {Number(total).toFixed(2)}</span>
      </p>
      <p className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-purple-400 inline-block" />
        QR: <span className="font-bold">{currency} {Number(qr).toFixed(2)}</span>
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const { user, modules = [], hasPermission } = useAuthStore();
  const [range, setRange] = useState('today');
  const currency = user?.tenant?.currency === 'BOB' ? 'Bs' : (user?.tenant?.currency || 'Bs');

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', range],
    queryFn: () => dashboardApi.get({ range }).then((r) => r.data),
    refetchInterval: 30000,
    refetchOnMount: 'always',
  });

  const nameParts = user?.name?.trim().split(/\s+/) || [];
  const greetingName = (nameParts[0]?.endsWith('.') && nameParts[1])
    ? `${nameParts[0]} ${nameParts[1]}`
    : (nameParts[0] || 'Dr.');
  const periodLabel = range === 'month' ? 'Últimos 30 días' : range === 'week' ? 'Últimos 7 días' : 'Hoy';

  if (isLoading) {
    return (
      <div className="vet-page animate-pulse">
        <div className="h-28 bg-blue-100/60 rounded-3xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => <div key={i} className="h-24 bg-white rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 h-72 bg-white rounded-2xl" />
          <div className="lg:col-span-5 h-72 bg-white rounded-2xl" />
        </div>
      </div>
    );
  }

  const today = new Date().toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' });
  const salesSeries = data?.sales_series || [];
  const paymentMethods = data?.payment_methods || [];
  const methodsTotal = Number(data?.methods_total || 0);
  const topProducts = data?.top_products || [];
  const recentSales = data?.recent_sales || [];

  const hasPaymentSlices = paymentMethods.some((m) => m.total > 0);
  const donutData = hasPaymentSlices
    ? paymentMethods
    : [{ label: 'Sin ventas', total: 1, color: '#e2e8f0' }];

  return (
    <div className="vet-page">
      {/* Hero Banner */}
      <div className="vet-hero flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <PawPrint size={96} className="pointer-events-none absolute left-72 -top-4 text-blue-300/20 -rotate-12" />
        <PawPrint size={72} className="pointer-events-none absolute right-80 bottom-0 text-blue-300/20 rotate-12" />

        <img
          src="/images/pets-hero.jpg"
          alt=""
          className="pointer-events-none hidden md:block absolute right-72 bottom-0 h-28 w-48 object-cover object-top opacity-85 mix-blend-multiply"
          style={{ maskImage: 'linear-gradient(to top, black 70%, transparent 100%)' }}
        />

        <div className="relative z-10 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/30 shrink-0">
            <PawPrint size={28} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Hola, {greetingName} 👋
            </h1>
            <p className="text-sm text-slate-600 capitalize mt-0.5">{today}</p>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap gap-2">
          <Link to="/appointments/new" className="vet-btn-secondary py-2 px-3.5 text-xs">
            <Calendar size={15} className="text-blue-600" /> Agenda Cita
          </Link>
          <Link
            to="/clients/new"
            className="inline-flex items-center justify-center gap-2 py-2 px-3.5 rounded-xl bg-purple-50 border border-purple-200/80 hover:bg-purple-100 text-purple-700 text-xs font-semibold shadow-2xs transition-all"
          >
            <Plus size={15} className="text-purple-600" /> Nuevo Cliente
          </Link>
          <Link to="/sales" className="vet-btn-emerald py-2 px-4 text-xs">
            <ShoppingCart size={15} /> Abrir POS
          </Link>
        </div>
      </div>

      {/* 8 KPI Cards (2x4) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Calendar}      label="Citas hoy"        value={data?.today_appointments}   color="blue"   sub={`${data?.upcoming_appointments ?? 0} próximas (7 días)`} to="/appointments" />
        <StatCard icon={Clock}         label="Sala de espera"   value={data?.waiting_room}         color="orange" to="/appointments" />
        <StatCard icon={Stethoscope}   label="Consultas hoy"    value={data?.consultations_today}  color="green"  sub={`${data?.consultations_month ?? 0} este mes`} to="/consultations" />
        <StatCard icon={DollarSign}    label="Ventas hoy"       value={`${currency} ${Number(data?.sales_today || 0).toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} color="teal" to="/sales" />
        <StatCard icon={Users}         label="Clientes"         value={data?.total_clients}        color="purple" to="/clients" />
        <StatCard icon={PawPrint}      label="Mascotas"         value={data?.total_pets}           color="blue"   to="/pets" />
        <StatCard icon={Syringe}       label="Vacunas próximas" value={data?.pending_vaccinations} color="red"    sub="próximos 7 días" to="/reports" />
        <StatCard icon={AlertTriangle} label="Stock bajo"       value={data?.low_stock_products}   color="orange" sub="productos por reponer" to="/inventory" />
      </div>

      {/* Módulos de Atención y Servicios */}
      {(() => {
        const extra = data?.extra_modules || {};
        const moduleCards = [
          { key: 'grooming',        perm: 'grooming.view',        to: '/grooming',        label: 'Peluquería',        value: extra.grooming_today ?? 0,         sub: 'citas hoy',       icon: Scissors,      cls: 'from-violet-500 to-purple-600 shadow-purple-500/20' },
          { key: 'hotel',           perm: 'hotel.view',           to: '/hotel',           label: 'Hotel / Guardería', value: extra.hotel_active ?? 0,           sub: 'reservas activas',icon: Hotel,         cls: 'from-amber-500 to-orange-500 shadow-amber-500/20' },
          { key: 'hospitalization', perm: 'hospitalization.view', to: '/hospitalization', label: 'Hospitalización',   value: extra.hospitalization_active ?? 0, sub: 'internados',      icon: HeartPulse,    cls: 'from-rose-500 to-pink-600 shadow-rose-500/20' },
          { key: 'whatsapp',        perm: 'whatsapp.view',        to: '/whatsapp',        label: 'WhatsApp',          value: extra.whatsapp_sent ?? 0,          sub: 'mensajes enviados',icon: MessageCircle, cls: 'from-emerald-500 to-green-600 shadow-emerald-500/20' },
          { key: 'telemedicina',    perm: 'telemedicine.view',    to: '/telemedicine',    label: 'Telemedicina',      value: extra.telemedicine_scheduled ?? 0, sub: 'programadas',     icon: Video,         cls: 'from-sky-500 to-blue-600 shadow-sky-500/20' },
        ].filter((m) => (modules.length === 0 || modules.includes(m.key)) && hasPermission(m.perm));

        if (moduleCards.length === 0) return null;
        return (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {moduleCards.map((m) => {
              const MIcon = m.icon;
              return (
                <Link key={m.key} to={m.to} className="vet-card-hover p-4 flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${m.cls} text-white flex items-center justify-center shadow-md shrink-0`}>
                    <MIcon size={19} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-700 truncate">{m.label}</p>
                    <p className="text-lg font-extrabold text-slate-900 leading-tight">{m.value}</p>
                    <p className="text-[11px] text-slate-400 truncate">{m.sub}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        );
      })()}

      {/* Middle Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Resumen de Ventas */}
        <div className="vet-card p-5 lg:col-span-7 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <BarChart2 size={18} />
              </div>
              <h2 className="font-bold text-slate-900 text-base">Resumen de Ventas</h2>
            </div>

            <div className="inline-flex bg-slate-100 p-1 rounded-xl text-xs font-semibold">
              {[
                ['today', 'Hoy'],
                ['week',  'Semana'],
                ['month', 'Mes'],
              ].map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setRange(k)}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    range === k ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-center gap-5 text-xs text-slate-500 mb-2">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" /> Ventas Totales
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-500 inline-block" /> Ventas por QR
            </span>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={salesSeries} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip content={<SalesTooltip currency={currency} />} />
                <Bar dataKey="total" fill="#54b4ff" radius={[6, 6, 0, 0]} maxBarSize={26} />
                <Line
                  type="monotone"
                  dataKey="qr"
                  stroke="#a855f7"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#fff', stroke: '#a855f7', strokeWidth: 2 }}
                  activeDot={{ r: 6 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Ventas por Método de Pago */}
        <div className="vet-card p-5 lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <CreditCard size={18} />
              </div>
              <h2 className="font-bold text-slate-900 text-base">Ventas por Método de Pago</h2>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">{periodLabel}</span>
          </div>

          <div className="flex-1 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-48 h-48 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="total"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {donutData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-base font-extrabold text-slate-900">
                  {currency} {methodsTotal.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-[11px] text-slate-400 font-medium">Total</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3.5">
              {paymentMethods.map((m) => (
                <div key={m.method} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: m.color }} />
                    <div>
                      <p className="font-semibold text-slate-700">{m.label}</p>
                      <p className="font-extrabold text-slate-900 text-sm">
                        {currency} {Number(m.total).toFixed(2)}
                      </p>
                    </div>
                  </div>
                  <span className="text-slate-500 font-semibold">{m.percentage}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Productos Más Vendidos + Últimas Ventas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Productos Más Vendidos */}
        <div className="vet-card p-5 lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Trophy size={18} className="text-amber-500" />
              <h2 className="font-bold text-slate-900 text-base">Productos Más Vendidos</h2>
            </div>
            <Link to="/inventory" className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1">
              Ver Todos <ArrowRight size={13} />
            </Link>
          </div>

          {topProducts.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">Aún no hay ventas registradas.</p>
          ) : (
            <div className="space-y-3">
              {topProducts.map((p, idx) => (
                <div key={p.name} className="flex items-center justify-between py-2 px-3 rounded-xl bg-slate-50/70 border border-slate-100">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-bold text-slate-400 w-4">{idx + 1}</span>
                    <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                      <Package size={16} />
                    </div>
                    <span className="font-semibold text-slate-800 text-sm truncate">{p.name}</span>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="text-xs text-slate-500">{Number(p.units_sold ?? p.sales_count)} uds</span>
                    <span className="font-bold text-slate-900 text-sm">
                      {currency} {Number(p.total_revenue).toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Últimas Ventas */}
        <div className="vet-card p-5 lg:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Clock size={18} className="text-blue-600" />
              <h2 className="font-bold text-slate-900 text-base">Últimas Ventas</h2>
            </div>
            <Link to="/sales" className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1">
              Ver Todas <ArrowRight size={13} />
            </Link>
          </div>

          {recentSales.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">No hay ventas recientes registradas.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-400 border-b border-slate-100">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Fecha</th>
                    <th className="py-2 px-3 font-semibold">Producto / Servicio</th>
                    <th className="py-2 px-3 font-semibold">Método de Pago</th>
                    <th className="py-2 pl-3 text-right font-semibold">Monto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentSales.map((s) => {
                    const mc = methodConfig[s.method] || methodConfig.cash;
                    const MIcon = mc.icon;
                    const dt = new Date(s.created_at);
                    const formattedDate = `${dt.toLocaleDateString('es-BO')} ${dt.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })}`;
                    return (
                      <tr key={s.id} className="hover:bg-blue-50/30 transition-colors">
                        <td className="py-2.5 pr-3 text-xs text-slate-500 whitespace-nowrap">{formattedDate}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">{s.item_name}</td>
                        <td className="py-2.5 px-3">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${mc.cls}`}>
                            <MIcon size={12} /> {mc.label}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right font-bold text-slate-900 whitespace-nowrap">
                          {currency} {Number(s.total).toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
