import React from 'react';

const palette = {
  blue:   { iconBg: 'bg-blue-100 text-blue-600', stroke: '#3b82f6', fill: 'rgba(59,130,246,0.18)' },
  green:  { iconBg: 'bg-emerald-100 text-emerald-600', stroke: '#10b981', fill: 'rgba(16,185,129,0.18)' },
  amber:  { iconBg: 'bg-amber-100 text-amber-600', stroke: '#f59e0b', fill: 'rgba(245,158,11,0.18)' },
  purple: { iconBg: 'bg-purple-100 text-purple-600', stroke: '#9333ea', fill: 'rgba(147,51,234,0.15)' },
  slate:  { iconBg: 'bg-slate-100 text-slate-600', stroke: '#64748b', fill: 'rgba(100,116,139,0.16)' },
};

export default function SparkKpiCard({ icon: Icon, label, value, trend, color = 'blue', path = 'M0,26 Q18,22 32,24 T64,14 T96,8 L96,32 L0,32 Z' }) {
  const c = palette[color] || palette.blue;

  return (
    <div className="vet-card-hover px-4 py-3.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${c.iconBg}`}>
          <Icon size={20} />
        </div>
        <div className="min-w-0">
          <p className="text-xl font-extrabold text-slate-900 leading-tight">{value}</p>
          <p className="text-xs font-medium text-slate-500 truncate">{label}</p>
          {trend && <p className="text-[11px] font-bold text-emerald-600 mt-0.5">{trend}</p>}
        </div>
      </div>

      <svg viewBox="0 0 96 32" className="w-20 h-9 shrink-0 overflow-visible" aria-hidden="true">
        <path d={path} fill={c.fill} />
        <path
          d={path.replace(/ L96,32 L0,32 Z$/, '')}
          fill="none"
          stroke={c.stroke}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
