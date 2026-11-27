'use client';

import { useState } from 'react';
import { Calculator, ArrowRight, ShieldCheck, Building2 } from 'lucide-react';

export default function AuthGate({ onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [reg, setReg] = useState({
    firmName: '',
    firmRif: '',
    userName: '',
    email: '',
    password: '',
    firstCompanyName: '',
    firstCompanyRif: '',
  });

  async function handleDemo() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'demo' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error entrando en modo demo');
      onAuthenticated(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error iniciando sesión');
      onAuthenticated(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'register', ...reg }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error registrando firma');
      onAuthenticated(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 bg-white rounded-2xl overflow-hidden shadow-2xl">
        {/* Panel Izquierdo: Propuesta de Valor */}
        <div className="bg-slate-900 text-slate-100 p-8 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-slate-950 font-black text-xl">
                C
              </div>
              <div>
                <h1 className="text-xl font-bold text-white leading-none">ContaVE</h1>
                <p className="text-xs text-emerald-400 mt-1">SaaS Contable para Firmas en Venezuela</p>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <h2 className="text-2xl font-bold text-white leading-snug">
                Contabilidad conectada sin transcribir dos veces.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Carga tus facturas en el Libro de Compras y Ventas SENIAT, y deja que ContaVE genere el Diario, el Mayor y los Estados Financieros al instante.
              </p>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                Multi-empresa: gestiona todos tus clientes desde un solo panel
              </li>
              <li className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-emerald-400 shrink-0" />
                Plan de Cuentas VEN-NIF de 5 niveles precargado
              </li>
              <li className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-400 shrink-0" />
                Resumen de I.V.A. Forma 30, Balance y Resultados en vivo
              </li>
            </ul>
          </div>

          <div className="pt-6 border-t border-slate-800">
            <button
              onClick={handleDemo}
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              Entrar con Firma Demo (Ríos & Asociados)
              <ArrowRight className="w-4 h-4" />
            </button>
            <p className="text-[11px] text-slate-400 text-center mt-2">
              Incluye datos de prueba de Abril 2026 listos para explorar
            </p>
          </div>
        </div>

        {/* Panel Derecho: Login / Registro */}
        <div className="p-8 flex flex-col justify-center">
          <div className="flex gap-2 bg-slate-100 p-1 rounded-xl mb-6 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 rounded-lg cursor-pointer ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 py-2 rounded-lg cursor-pointer ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              Registrar Firma Nueva
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  required
                  placeholder="mayra@rioscontadores.ve"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contraseña
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
              >
                {loading ? 'Verificando...' : 'Ingresar a mi Firma'}
              </button>
              <p className="text-[11px] text-slate-400 text-center">
                Demo: <span className="font-mono">mayra@rioscontadores.ve</span> /{' '}
                <span className="font-mono">contave123</span>
              </p>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nombre de la Firma Contable *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Contadores del Centro, C.A."
                    value={reg.firmName}
                    onChange={(e) => setReg({ ...reg, firmName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    RIF de la Firma
                  </label>
                  <input
                    type="text"
                    placeholder="J-40123456-7"
                    value={reg.firmRif}
                    onChange={(e) => setReg({ ...reg, firmRif: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tu Nombre *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Lcda. Ana Pérez"
                    value={reg.userName}
                    onChange={(e) => setReg({ ...reg, userName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Correo *
                </label>
                <input
                  type="email"
                  required
                  placeholder="ana@tufirma.ve"
                  value={reg.email}
                  onChange={(e) => setReg({ ...reg, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contraseña *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Mínimo 6 caracteres"
                  value={reg.password}
                  onChange={(e) => setReg({ ...reg, password: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Primer Cliente (Opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Empresa Cliente, C.A."
                    value={reg.firstCompanyName}
                    onChange={(e) => setReg({ ...reg, firstCompanyName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    RIF Primer Cliente
                  </label>
                  <input
                    type="text"
                    placeholder="J-12345678-9"
                    value={reg.firstCompanyRif}
                    onChange={(e) => setReg({ ...reg, firstCompanyRif: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs uppercase"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
              >
                {loading ? 'Creando firma...' : 'Crear Cuenta de Firma'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

