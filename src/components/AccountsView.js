'use client';

import { useState, useMemo } from 'react';
import { Plus, RefreshCw, Search, CheckCircle2, CircleSlash } from 'lucide-react';

export default function AccountsView({ company, accounts, onRefresh }) {
  const [showForm, setShowForm] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [level, setLevel] = useState('5');
  const [type, setType] = useState('GASTO');
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('TODOS');
  const [activeFilter, setActiveFilter] = useState('TODAS'); // TODAS | ACTIVAS | INACTIVAS

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (typeFilter !== 'TODOS' && acc.type !== typeFilter) return false;
      if (activeFilter === 'ACTIVAS' && !acc.active) return false;
      if (activeFilter === 'INACTIVAS' && acc.active) return false;
      if (q && !acc.code.toLowerCase().includes(q) && !acc.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [accounts, search, typeFilter, activeFilter]);

  const activeDetailCount = useMemo(
    () => accounts.filter((a) => a.isDetail && a.active).length,
    [accounts]
  );
  const totalDetailCount = useMemo(
    () => accounts.filter((a) => a.isDetail).length,
    [accounts]
  );

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const lvl = Number(level) || 5;
      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: company.id,
          code,
          name,
          level: lvl,
          type,
          isDetail: lvl >= 5,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error creando cuenta');
      setCode('');
      setName('');
      setShowForm(false);
      setStatusMsg('Cuenta creada y activada para esta empresa.');
      setTimeout(() => setStatusMsg(''), 3500);
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(acc) {
    setTogglingId(acc.id);
    try {
      const res = await fetch('/api/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: acc.id, active: !acc.active }),
      });
      if (res.ok) {
        onRefresh();
      }
    } finally {
      setTogglingId(null);
    }
  }

  async function handleSyncMaster() {
    setSyncing(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'syncMaster', companyId: company.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(
          data.added > 0
            ? `Se agregaron ${data.added} cuentas nuevas del Plan Maestro.`
            : 'Esta empresa ya tiene todas las cuentas del Plan Maestro.'
        );
        setTimeout(() => setStatusMsg(''), 4000);
        onRefresh();
      }
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Plan Maestro P.C.G.A. / VEN-NIF · Parametrización por Empresa
          </p>
          <h2 className="text-xl font-bold text-slate-900 mt-0.5">
            Plan de Cuentas — {company.name}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Cuentas de movimiento activas para esta empresa:{' '}
            <strong className="text-emerald-700">
              {activeDetailCount} / {totalDetailCount}
            </strong>{' '}
            (solo las activas aparecen en Compras, Ventas y Diario).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSyncMaster}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Sincronizando...' : 'Sincronizar Plan Maestro'}
          </button>
          <button
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Agregar Cuenta
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium px-4 py-2.5 rounded-lg">
          {statusMsg}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900">
            Nueva Cuenta Contable para {company.name}
          </h3>
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Código *</label>
              <input
                type="text"
                required
                placeholder="Ej. 612080"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nombre de la Cuenta *
              </label>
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nivel</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="6">Nivel 6 (Auxiliar / Movimiento)</option>
                <option value="5">Nivel 5 (Mayor / Movimiento)</option>
                <option value="4">Nivel 4 (Sub-Grupo)</option>
              </select>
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
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-600 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Guardar Cuenta'}
            </button>
          </div>
        </form>
      )}

      {/* Filtros de búsqueda y parametrización */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código o nombre..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
          >
            <option value="TODOS">Todos los tipos</option>
            <option value="ACTIVO">ACTIVO</option>
            <option value="PASIVO">PASIVO</option>
            <option value="PATRIMONIO">PATRIMONIO</option>
            <option value="INGRESO">INGRESO</option>
            <option value="COSTO">COSTO</option>
            <option value="GASTO">GASTO</option>
          </select>
          <select
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
          >
            <option value="TODAS">Todas (Activas e Inactivas)</option>
            <option value="ACTIVAS">Solo Activas</option>
            <option value="INACTIVAS">Solo Inactivas</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Cuenta Contable</th>
                <th className="px-4 py-3">Nivel</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Saldo Normal</th>
                <th className="px-4 py-3 text-center">¿Usa esta Empresa?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAccounts.map((acc) => (
                <tr
                  key={acc.id}
                  className={`${
                    !acc.isDetail ? 'bg-slate-50/70 font-semibold text-slate-800' : 'text-slate-600'
                  } ${acc.isDetail && !acc.active ? 'opacity-50' : ''}`}
                >
                  <td className="px-4 py-2 font-mono">{acc.code}</td>
                  <td className="px-4 py-2" style={{ paddingLeft: `${acc.level * 14}px` }}>
                    {acc.name}
                    {acc.systemTag && (
                      <span className="ml-2 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-medium">
                        {acc.systemTag}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2">Nivel {acc.level}</td>
                  <td className="px-4 py-2">{acc.type}</td>
                  <td className="px-4 py-2">{acc.normalBalance}</td>
                  <td className="px-4 py-2 text-center">
                    {acc.isDetail ? (
                      <button
                        onClick={() => handleToggleActive(acc)}
                        disabled={togglingId === acc.id}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold cursor-pointer transition ${
                          acc.active
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                        }`}
                      >
                        {acc.active ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" /> Activa
                          </>
                        ) : (
                          <>
                            <CircleSlash className="w-3 h-3" /> Inactiva
                          </>
                        )}
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-400">Grupo</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
