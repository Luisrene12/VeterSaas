import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import TwoFactorPage from './TwoFactorPage';
import toast from 'react-hot-toast';
import { PawPrint, Eye, EyeOff, ShieldCheck, Stethoscope, Sparkles } from 'lucide-react';

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [requires2fa, setRequires2fa] = useState(false);
  const { login, complete2fa, isLoading } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = await login(form);
      if (data.requires_2fa) {
        setRequires2fa(true);
        return;
      }
      if (data.user.system_role === 'super_admin') {
        navigate('/admin/dashboard');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al iniciar sesión');
    }
  };

  if (requires2fa) {
    return (
      <TwoFactorPage
        onSuccess={(data) => {
          complete2fa(data);
          navigate(data.user.system_role === 'super_admin' ? '/admin/dashboard' : '/dashboard');
        }}
      />
    );
  }

  const quickFill = (email, password) => setForm({ email, password });

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 rounded-3xl overflow-hidden shadow-2xl border border-slate-800 bg-white">
        {/* Left Brand Panel */}
        <div className="hidden md:flex flex-col justify-between p-10 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg">
              <PawPrint size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">VetSaaS Cloud</h1>
              <p className="text-xs text-blue-300">Plataforma Clínica Multi-Tenant</p>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="text-2xl font-bold leading-snug">
              Gestión veterinaria moderna, rápida y centralizada.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Historia clínica inmutable, recetas en PDF, agenda inteligente, punto de venta POS e inventario en tiempo real.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs"><Stethoscope size={13} /> Historia Clínica</span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs"><ShieldCheck size={13} /> Multi-Sucursal</span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs"><Sparkles size={13} /> POS + PDF</span>
            </div>
          </div>

          <p className="text-xs text-slate-400">© 2026 VetSaaS · Todos los derechos reservados</p>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900">Bienvenido</h2>
            <p className="text-sm text-slate-500 mt-1">Ingresa tus credenciales para acceder al sistema</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="vet-label">Correo electrónico</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="usuario@veterinaria.com"
                className="vet-input"
              />
            </div>

            <div>
              <label className="vet-label">Contraseña</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className="vet-input pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md shadow-blue-600/20 transition-all disabled:opacity-60"
            >
              {isLoading ? 'Iniciando sesión...' : 'Iniciar sesión'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 space-y-2">
            <p className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">Acceso rápido demo</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => quickFill('admin@demo-vet.com', 'Admin2024!')}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 text-left transition-colors"
              >
                🔑 Admin Clínica
                <span className="block text-[10px] font-normal text-slate-500 truncate">admin@demo-vet.com</span>
              </button>
              <button
                type="button"
                onClick={() => quickFill('superadmin@vetsaas.com', 'SuperAdmin2024!')}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 text-left transition-colors"
              >
                🛡️ Super Admin
                <span className="block text-[10px] font-normal text-slate-500 truncate">superadmin@vetsaas.com</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
