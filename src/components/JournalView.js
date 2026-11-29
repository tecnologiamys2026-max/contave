'use client';

import { useState, useMemo } from 'react';
import { Plus, Trash2, CheckCircle2, AlertTriangle, Printer } from 'lucide-react';
import { formatBs, formatDate, getMonthName } from './Formatters';

export default function JournalView({
  company,
  year,
  month,
  entries,
  accounts,
  onRefresh,
}) {
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const detailAccounts = useMemo(
    () => accounts.filter((a) => a.isDetail && a.active !== false),
    [accounts]
  );
  const defaultDate = `${year}-${String(month).padStart(2, '0')}-15`;

  const [date, setDate] = useState(defaultDate);
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState([
    { accountId: '', description: '', debit: '', credit: '' },
    { accountId: '', description: '', debit: '', credit: '' },
  ]);

  const totals = useMemo(() => {
    const d = lines.reduce((s, l) => s + Number(l.debit || 0), 0);
    const c = lines.reduce((s, l) => s + Number(l.credit || 0), 0);
    return {
      debit: Math.round(d * 100) / 100,
      credit: Math.round(c * 100) / 100,
      balanced: Math.abs(d - c) < 0.01 && d > 0,
    };
  }, [lines]);

  const grandTotals = useMemo(() => {
    let d = 0;
    let c = 0;
    for (const e of entries) {
      for (const l of e.lines) {
        d += l.debit;
        c += l.credit;
      }
    }
    return { debit: d, credit: c, balanced: Math.abs(d - c) < 0.01 };
  }, [entries]);

  function addLine() {
    setLines([...lines, { accountId: '', description: '', debit: '', credit: '' }]);
  }

  function updateLine(idx, field, value) {
    const next = [...lines];
    next[idx] = { ...next[idx], [field]: value };
    setLines(next);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: company.id,
          date,
          description,
          lines: lines.filter((l) => l.accountId && (Number(l.debit) > 0 || Number(l.credit) > 0)),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando asiento');
      setShowForm(false);
      setDescription('');
      setLines([
        { accountId: '', description: '', debit: '', credit: '' },
        { accountId: '', description: '', debit: '', credit: '' },
      ]);
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm('¿Eliminar este asiento manual?')) return;
    const res = await fetch(`/api/journal?id=${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json();
      alert(data.error);
      return;
    }
    onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
            Contabilidad General — Asientos Automáticos y Manuales
          </p>
          <h2 className="text-xl font-bold text-slate-900 mt-0.5">
            Libro Diario — {getMonthName(month)} {year}
          </h2>
          <p className="text-sm text-slate-500">
            {company.name} ·{' '}
            {grandTotals.balanced ? (
              <span className="text-emerald-600 font-semibold inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Diario Cuadrado (Debe = Haber)
              </span>
            ) : (
              <span className="text-rose-600 font-semibold inline-flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> OJO No Cuadra
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Imprimir
          </button>
          <button
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Asiento Manual
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border-2 border-indigo-500/30 p-6 shadow-sm space-y-4 print:hidden"
        >
          <h3 className="text-base font-bold text-slate-900">
            Registrar Asiento Manual (Nómina, Depreciación, Comisiones, Ajustes)
          </h3>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Concepto / Descripción *</label>
              <input
                type="text"
                required
                placeholder="Ej. Pago de nómina quincenal o comisiones bancarias"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            {lines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-5">
                  <select
                    required
                    value={line.accountId}
                    onChange={(e) => updateLine(idx, 'accountId', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                  >
                    <option value="">Seleccionar cuenta...</option>
                    {detailAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} — {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-3">
                  <input
                    type="text"
                    placeholder="Detalle línea (opcional)"
                    value={line.description}
                    onChange={(e) => updateLine(idx, 'description', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Debe"
                    value={line.debit}
                    onChange={(e) => updateLine(idx, 'debit', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono text-right"
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Haber"
                    value={line.credit}
                    onChange={(e) => updateLine(idx, 'credit', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono text-right"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={addLine}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
            >
              + Agregar otra línea
            </button>
            <div className="flex items-center gap-6 text-sm">
              <span>
                Debe: <strong className="font-mono">{formatBs(totals.debit)}</strong>
              </span>
              <span>
                Haber: <strong className="font-mono">{formatBs(totals.credit)}</strong>
              </span>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  totals.balanced
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {totals.balanced ? 'Cuadra' : 'No cuadra'}
              </span>
              <button
                type="submit"
                disabled={saving || !totals.balanced}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
              >
                {saving ? 'Guardando...' : 'Registrar Asiento'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Lista de Asientos */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-900 text-slate-100 uppercase tracking-wider">
            <tr>
              <th className="px-3 py-2.5">Fecha</th>
              <th className="px-3 py-2.5">N° Comp.</th>
              <th className="px-3 py-2.5">Origen</th>
              <th className="px-3 py-2.5">Código</th>
              <th className="px-3 py-2.5">Cuenta / Descripción</th>
              <th className="px-3 py-2.5 text-right">Debe</th>
              <th className="px-3 py-2.5 text-right">Haber</th>
              <th className="px-3 py-2.5 print:hidden"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {entries.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                  No hay asientos en {getMonthName(month)} {year}. Al cargar Compras o Ventas se generan aquí automáticamente.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <>
                  <tr key={`head-${entry.id}`} className="bg-slate-50/90 font-semibold text-slate-800">
                    <td className="px-3 py-2">{formatDate(entry.date)}</td>
                    <td className="px-3 py-2 font-mono">{entry.entryNumber}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          entry.sourceType === 'COMPRA'
                            ? 'bg-emerald-100 text-emerald-800'
                            : entry.sourceType === 'VENTA'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-indigo-100 text-indigo-800'
                        }`}
                      >
                        {entry.sourceType}
                      </span>
                    </td>
                    <td colSpan={4} className="px-3 py-2 text-slate-700">
                      {entry.description}
                    </td>
                    <td className="px-3 py-2 text-right print:hidden">
                      {entry.sourceType === 'MANUAL' && (
                        <button
                          onClick={() => handleDelete(entry.id)}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Eliminar asiento manual"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                  {entry.lines.map((line) => (
                    <tr key={line.id} className="hover:bg-slate-50/50">
                      <td colSpan={3}></td>
                      <td className="px-3 py-1.5 font-mono text-slate-500">{line.account.code}</td>
                      <td className="px-3 py-1.5">
                        <span className="font-medium text-slate-900">{line.account.name}</span>
                        {line.description && (
                          <span className="block text-[11px] text-slate-400">{line.description}</span>
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                        {line.debit > 0 ? formatBs(line.debit) : ''}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                        {line.credit > 0 ? formatBs(line.credit) : ''}
                      </td>
                      <td className="print:hidden"></td>
                    </tr>
                  ))}
                </>
              ))
            )}
          </tbody>
          {entries.length > 0 && (
            <tfoot className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300">
              <tr>
                <td colSpan={5} className="px-3 py-2.5 text-right uppercase">
                  Sumas Iguales Libro Diario:
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                  {formatBs(grandTotals.debit)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                  {formatBs(grandTotals.credit)}
                </td>
                <td className="print:hidden"></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

