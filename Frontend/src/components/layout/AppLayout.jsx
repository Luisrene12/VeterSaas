import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { searchApi } from '../../api';
import {
  Home, Users, PawPrint, Calendar, FileText, Package,
  ShoppingCart, BarChart2, Settings, LogOut, Menu, X,
  Shield, Building2, Search, Plus, MapPin, Bell, ChevronDown,
  Layers, CreditCard, Scissors, BedDouble, HeartPulse, MessageCircle, Video
} from 'lucide-react';

const navItems = [
  { path: '/dashboard',       label: 'Inicio',            icon: Home,          module: null,              permission: null },
  { path: '/clients',         label: 'Clientes',          icon: Users,         module: 'clients',         permission: 'clients.view' },
  { path: '/pets',            label: 'Mascotas',          icon: PawPrint,      module: 'pets',            permission: 'pets.view' },
  { path: '/appointments',    label: 'Agenda',            icon: Calendar,      module: 'appointments',    permission: 'appointments.view' },
  { path: '/consultations',   label: 'Historia Clínica',  icon: FileText,      module: 'consultations',   permission: 'consultations.view' },
  { path: '/sales',           label: 'Facturación POS',   icon: ShoppingCart,  module: 'sales',           permission: 'sales.view' },
  { path: '/inventory',       label: 'Inventario',        icon: Package,       module: 'inventory',       permission: 'inventory.view' },
  { path: '/reports',         label: 'Reportes',          icon: BarChart2,     module: 'reports',         permission: 'reports.view' },
  { path: '/grooming',        label: 'Peluquería',        icon: Scissors,      module: 'grooming',        permission: 'grooming.view' },
  { path: '/hotel',           label: 'Hotel / Guardería', icon: BedDouble,     module: 'hotel',           permission: 'hotel.view' },
  { path: '/hospitalization', label: 'Hospitalización',   icon: HeartPulse,    module: 'hospitalization', permission: 'hospitalization.view' },
  { path: '/whatsapp',        label: 'WhatsApp',          icon: MessageCircle, module: 'whatsapp',        permission: 'whatsapp.view' },
  { path: '/telemedicine',    label: 'Telemedicina',      icon: Video,         module: 'telemedicina',    permission: 'telemedicine.view' },
];

const adminItems = [
  { path: '/admin/dashboard', label: 'Super Admin',  icon: Shield },
  { path: '/admin/tenants',   label: 'Veterinarias', icon: Building2 },
  { path: '/admin/plans',     label: 'Planes',       icon: Layers },
  { path: '/admin/payments',  label: 'Pagos SaaS',   icon: CreditCard },
];

function NavItem({ item, primaryColor, onClick }) {
  const location = useLocation();
  const isActive = location.pathname.startsWith(item.path);
  const Icon = item.icon;

  return (
    <Link
      to={item.path}
      onClick={onClick}
      style={isActive ? { backgroundColor: primaryColor, boxShadow: `0 6px 18px -4px ${primaryColor}80` } : undefined}
      className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
        isActive
          ? 'text-white font-semibold'
          : 'text-slate-400 hover:bg-white/5 hover:text-white'
      }`}
    >
      <Icon size={18} className={isActive ? 'text-white' : 'text-slate-400 group-hover:text-white transition-colors'} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

export default function AppLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({ clients: [], pets: [], products: [] });
  const { user, token, logout, isSuperAdmin, fetchMe, hasPermission } = useAuthStore();
  const navigate = useNavigate();

  const primaryColor = user?.tenant?.primary_color || '#2563eb';

  useEffect(() => {
    if (token) fetchMe();
  }, [token]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen || query.trim().length < 2) {
      setResults({ clients: [], pets: [], products: [] });
      return;
    }
    const t = setTimeout(async () => {
      try {
        const { data } = await searchApi.global(query);
        setResults(data);
      } catch {}
    }, 220);
    return () => clearTimeout(t);
  }, [query, searchOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const SidebarContent = ({ mobile = false }) => (
    <div className="relative flex flex-col h-full bg-gradient-to-b from-[#0d2a73] via-[#091e56] to-[#051238] text-slate-100 overflow-hidden">
      {/* Subtle watermark paw prints */}
      <PawPrint size={110} className="pointer-events-none absolute -right-6 bottom-28 text-white/[0.04] -rotate-12" />
      <PawPrint size={64} className="pointer-events-none absolute left-4 top-1/2 text-white/[0.03] rotate-12" />

      <div className="px-5 pt-6 pb-4 text-center border-b border-white/10">
        <div
          className="w-12 h-12 mx-auto rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center text-white shadow-lg ring-1 ring-white/25 mb-2.5"
        >
          <PawPrint size={24} />
        </div>
        <p className="text-sm font-bold text-white truncate">
          {user?.tenant?.name || 'VetSaaS Cloud'}
        </p>
        <p className="text-[11px] text-blue-200/80 truncate flex items-center justify-center gap-1.5 mt-0.5">
          <span>Salud y bienestar animal</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
        </p>
      </div>

      <nav className="relative z-10 flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-thin">
        {user?.tenant_id && navItems
          .filter((item) => {
            // 1. Filtrar por módulo activo del tenant
            if (item.module && Array.isArray(user?.tenant?.modules) && !user.tenant.modules.includes(item.module)) return false;
            // 2. Filtrar por permiso del usuario (solo super_admin omite validación)
            if (!isSuperAdmin() && item.permission && Array.isArray(user?.permissions)) {
              if (!hasPermission(item.permission)) return false;
            }
            return true;
          })
          .map((item) => (
          <NavItem
            key={item.path}
            item={item}
            primaryColor={primaryColor}
            onClick={() => mobile && setSidebarOpen(false)}
          />
        ))}

        {isSuperAdmin() && (
          <>
            <div className="pt-4 pb-1.5">
              <p className="px-3.5 text-[11px] font-bold text-blue-200/50 uppercase tracking-wider">
                Plataforma SaaS
              </p>
            </div>
            {adminItems.map((item) => (
              <NavItem
                key={item.path}
                item={item}
                primaryColor={primaryColor}
                onClick={() => mobile && setSidebarOpen(false)}
              />
            ))}
          </>
        )}
      </nav>

      <div className="relative z-10 border-t border-white/10 px-3 py-3 space-y-2">
        {user?.tenant_id && (isSuperAdmin() || hasPermission('settings.view') || hasPermission('users.view') || hasPermission('branches.view')) && (
          <Link
            to="/settings"
            onClick={() => mobile && setSidebarOpen(false)}
            className="flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium text-blue-100/80 hover:bg-white/10 hover:text-white transition-all"
          >
            <Settings size={17} /> Configuración
          </Link>
        )}

        <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-white/10 border border-white/10">
          <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm">
            {user?.name?.[0]?.toUpperCase()}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
            <p className="text-[11px] text-blue-200/70 truncate capitalize">{user?.roles?.[0] || user?.system_role}</p>
          </div>
          <ChevronDown size={14} className="text-blue-200/60 shrink-0" />
        </div>

        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition-colors cursor-pointer"
        >
          <LogOut size={17} /> Cerrar Sesión
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-transparent">
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 z-30 shadow-2xl">
        <SidebarContent />
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
          <div className="fixed inset-y-0 left-0 w-72 bg-slate-950 z-50 shadow-2xl">
            <button onClick={() => setSidebarOpen(false)} className="absolute top-4 right-4 p-2 rounded-lg text-slate-400 hover:bg-slate-800">
              <X size={20} />
            </button>
            <SidebarContent mobile />
          </div>
        </div>
      )}

      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
        <header className="sticky top-0 z-20 bg-white/75 backdrop-blur-xl border-b border-blue-100/80 px-4 lg:px-6 py-3 flex items-center gap-3">
          <button
            className="lg:hidden p-2 rounded-xl hover:bg-blue-50 text-slate-700"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={20} />
          </button>

          {user?.tenant_id && (
            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-white hover:bg-blue-50/40 text-slate-400 text-sm w-full max-w-md transition-all border border-blue-100 shadow-2xs"
            >
              <Search size={16} className="text-slate-400" />
              <span className="flex-1 text-left truncate">Buscar clientes, mascotas o productos...</span>
              <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono bg-slate-100 rounded-full text-slate-400">
                Ctrl K
              </kbd>
            </button>
          )}

          <div className="flex-1" />

          {user?.tenant_id && (!Array.isArray(user?.tenant?.modules) || user.tenant.modules.includes('reports')) && (isSuperAdmin() || hasPermission('reports.view')) && (
            <Link
              to="/reports"
              className="relative p-2 rounded-full bg-white border border-blue-100 text-slate-600 hover:bg-blue-50/60 transition-colors shadow-2xs"
              title="Alertas y vacunas próximas"
            >
              <Bell size={17} />
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                3
              </span>
            </Link>
          )}

          {user?.branches?.[0] && (
            <span className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-blue-100 text-xs font-semibold text-slate-700 shadow-2xs">
              <MapPin size={13} style={{ color: primaryColor }} />
              {user.branches[0].name}
              <ChevronDown size={13} className="text-slate-400" />
            </span>
          )}

          {user?.tenant_id && (!Array.isArray(user?.tenant?.modules) || user.tenant.modules.includes('consultations')) && (isSuperAdmin() || hasPermission('consultations.create')) && (
            <Link
              to="/consultations/new"
              style={{ backgroundColor: primaryColor }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-semibold shadow-sm hover:opacity-90 transition-opacity"
            >
              <Plus size={15} /> Nueva Consulta
            </Link>
          )}
        </header>

        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>

      {/* Global Search Modal (Ctrl+K) */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="fixed inset-0" onClick={() => setSearchOpen(false)} />
          <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100">
              <Search size={18} className="text-slate-400" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Escribe al menos 2 letras para buscar..."
                className="flex-1 text-sm outline-none text-slate-800"
              />
              <button onClick={() => setSearchOpen(false)} className="text-xs text-slate-400 hover:text-slate-600">
                ESC
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto p-3 space-y-3">
              {query.length < 2 ? (
                <p className="text-xs text-slate-400 text-center py-6">Busca clientes por nombre/CI, mascotas o productos.</p>
              ) : (
                <>
                  {results.clients?.length > 0 && (
                    <div>
                      <p className="px-2 text-[11px] font-bold text-slate-400 uppercase mb-1">Clientes</p>
                      {results.clients.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => { setSearchOpen(false); navigate(`/clients/${c.id}`); }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between text-sm"
                        >
                          <span className="font-medium text-slate-800">{c.first_name} {c.last_name}</span>
                          <span className="text-xs text-slate-400">{c.phone || c.document_number}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {results.pets?.length > 0 && (
                    <div>
                      <p className="px-2 text-[11px] font-bold text-slate-400 uppercase mb-1">Mascotas</p>
                      {results.pets.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => { setSearchOpen(false); navigate(`/pets/${p.id}`); }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between text-sm"
                        >
                          <span className="font-medium text-slate-800">{p.name} <span className="text-slate-400">({p.species?.name})</span></span>
                          <span className="text-xs text-slate-400">{p.owners?.[0]?.first_name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {results.products?.length > 0 && (
                    <div>
                      <p className="px-2 text-[11px] font-bold text-slate-400 uppercase mb-1">Productos / Servicios</p>
                      {results.products.map((pr) => (
                        <button
                          key={pr.id}
                          onClick={() => { setSearchOpen(false); navigate('/inventory'); }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between text-sm"
                        >
                          <span className="font-medium text-slate-800">{pr.name}</span>
                          <span className="text-xs text-slate-500">Bs {Number(pr.sale_price).toFixed(2)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {!results.clients?.length && !results.pets?.length && !results.products?.length && (
                    <p className="text-xs text-slate-400 text-center py-6">Sin resultados para "{query}"</p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
