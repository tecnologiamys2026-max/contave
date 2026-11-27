'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';

export default function AccountsView({ company, accounts, onRefresh }) {
  const [showForm, setShowForm] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState('GASTO');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: company.id,
          code,
          name,
          level: 5,
          type,
          isDetail: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error creando cuenta');
      setCode('');
      setName('');
      setShowForm(false);
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Catálogo P.C.G.A. / VEN-NIF (5 Niveles)
          </p>
          <h2 className="text-xl font-bold text-slate-900 mt-0.5">
            Plan de Cuentas — {company.name}
          </h2>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Agregar Cuenta de Movimiento
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900">Nueva Cuenta Contable (Nivel 5)</h3>
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Código *</label>
              <input
                type="text"
                required
                placeholder="Ej. 612040"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre de la Cuenta *</label>
              <input
                type="text"
                required
                placeholder="Ej. SERVICIOS DE INTERNET Y TELEFONIA"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="ACTIVO">ACTIVO</option>
                <option value="PASIVO">PASIVO</option>
                <option value="PATRIMONIO">PATRIMONIO</option>
                <option value="INGRESO">INGRESO</option>
                <option value="COSTO">COSTO</option>
                <option value="GASTO">GASTO</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Guardar Cuenta'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-900 text-slate-100 uppercase">
            <tr>
              <th className="px-4 py-2.5">Código</th>
              <th className="px-4 py-2.5">Nombre de la Cuenta</th>
              <th className="px-4 py-2.5">Nivel</th>
              <th className="px-4 py-2.5">Grupo</th>
              <th className="px-4 py-2.5">Naturaleza</th>
              <th className="px-4 py-2.5">Imputable</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {accounts.map((acc) => (
              <tr
                key={acc.id}
                className={acc.level <= 2 ? 'bg-slate-50 font-bold' : 'hover:bg-slate-50/70'}
              >
                <td className="px-4 py-2 font-mono text-slate-700">{acc.code}</td>
                <td
                  className="px-4 py-2 text-slate-900"
                  style={{ paddingLeft: `${acc.level * 14}px` }}
                >
                  {acc.name}
                </td>
                <td className="px-4 py-2 font-mono text-slate-500">N{acc.level}</td>
                <td className="px-4 py-2">{acc.type}</td>
                <td className="px-4 py-2 text-slate-500">{acc.normalBalance}</td>
                <td className="px-4 py-2">
                  {acc.isDetail ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                      Sí (Movimiento)
                    </span>
                  ) : (
                    <span className="text-slate-400">Agrupadora</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

