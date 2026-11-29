import React, { useState } from 'react';
import { twoFaApi } from '../../api';
import toast from 'react-hot-toast';
import { ShieldCheck, KeyRound } from 'lucide-react';

/**
 * RF-SA-05: Pantalla de verificación 2FA después del login.
 * Recibe el token temporal y emite el token completo al verificar.
 */
export default function TwoFactorPage({ onSuccess }) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (code.replace(/\s/g, '').length !== 6) {
      toast.error('El código debe tener 6 dígitos.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await twoFaApi.verify({ code: code.replace(/\s/g, '') });
      localStorage.setItem('token', data.token);
      toast.success('Verificación correcta');
      onSuccess?.(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Código incorrecto.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl p-8 space-y-6">
          <div className="text-center">
            <div className="mx-auto w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mb-4">
              <ShieldCheck size={32} className="text-indigo-600" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">Verificación en dos pasos</h1>
            <p className="text-slate-500 text-sm mt-1">
              Ingresa el código de tu app autenticadora (Google Authenticator, Authy, etc.)
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Código de 6 dígitos</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                autoFocus
                className="w-full border border-slate-200 rounded-xl px-4 py-3 text-center text-2xl font-mono tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="w-full bg-indigo-600 text-white rounded-xl py-3 font-bold hover:bg-indigo-700 disabled:opacity-50 transition-all"
            >
              {loading ? 'Verificando...' : 'Verificar'}
            </button>
          </form>

          <p className="text-center text-xs text-slate-400">
            <KeyRound size={12} className="inline mr-1" />
            Si no tienes acceso, usa uno de tus códigos de recuperación.
          </p>
        </div>
      </div>
    </div>
  );
}
