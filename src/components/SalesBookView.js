'use client';

import { useState, useMemo } from 'react';
import { Plus, Trash2, CheckCircle2, FileSpreadsheet, Printer, Download } from 'lucide-react';
import { formatBs, formatDate, getMonthName } from './Formatters';
import { exportSalesBookExcel } from '@/lib/seniat-export';

export default function SalesBookView({
  company,
  year,
  month,
  entries,
  purchases = [],
  accounts,
  thirdParties = [],
  onRefresh,
}) {
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const detailAccounts = useMemo(
    () => accounts.filter((a) => a.isDetail && a.active !== false),
    [accounts]
  );
  const incomeAccounts = useMemo(
    () => detailAccounts.filter((a) => a.type === 'INGRESO'),
    [detailAccounts]
  );
  const collectionAccounts = useMemo(
    () => detailAccounts.filter((a) => a.type === 'ACTIVO'),
    [detailAccounts]
  );

  const defaultIncome =
    incomeAccounts.find((a) => a.systemTag === 'VENTAS')?.id ||
    incomeAccounts[0]?.id ||
    '';
  const defaultCollection =
    collectionAccounts.find((a) => a.systemTag === 'BANCO')?.id ||
    collectionAccounts.find((a) => a.systemTag === 'CAJA')?.id ||
    '';

  const defaultDate = `${year}-${String(month).padStart(2, '0')}-15`;

  const [form, setForm] = useState({
    date: defaultDate,
    clientRif: '',
    clientName: '',
    documentType: 'FACTURA',
    documentNumber: '',
    controlNumber: '',
    reportZNumber: '',
    affectedInvoice: '',
    isTaxpayer: true,
    isExport: false,
    calcMode: 'FROM_TOTAL',
    totalAmount: '',
    exemptAmount: '0',
    taxableBase: '',
    taxRate: '0.16',
    ivaRetained: '0',
    retentionVoucher: '',
    retentionDate: '',
    incomeAccountId: defaultIncome,
    collectionAccountId: defaultCollection,
  });

  const preview = useMemo(() => {
    const rate = form.isExport ? 0 : Number(form.taxRate || 0);
    const exempt = Number(form.exemptAmount || 0);
    if (form.calcMode === 'FROM_BASE') {
      const base = Number(form.taxableBase || 0);
      const tax = Math.round(base * rate * 100) / 100;
      const total = Math.round((exempt + base + tax) * 100) / 100;
      return { base, tax, total };
    } else {
      const total = Number(form.totalAmount || 0);
      const grav = Math.max(0, total - exempt);
      const base = rate > 0 ? Math.round((grav / (1 + rate)) * 100) / 100 : 0;
      const tax = Math.round((grav - base) * 100) / 100;
      return { base, tax, total };
    }
  }, [form]);

  const totals = useMemo(() => {
    return entries.reduce(
      (acc, e) => {
        const sign = e.documentType === 'NOTA_CREDITO' ? -1 : 1;
        acc.total += sign * e.totalAmount;
        acc.exempt += sign * e.exemptAmount;
        if (e.isTaxpayer) {
          acc.contribBase += sign * e.taxableBase;
          acc.contribIva += sign * e.taxAmount;
        } else {
          acc.noContribBase += sign * e.taxableBase;
          acc.noContribIva += sign * e.taxAmount;
        }
        acc.retained += sign * (e.ivaRetained || 0);
        return acc;
      },
      {
        total: 0,
        exempt: 0,
        contribBase: 0,
        contribIva: 0,
        noContribBase: 0,
        noContribIva: 0,
        retained: 0,
      }
    );
  }, [entries]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          companyId: company.id,
          incomeAccountId: form.incomeAccountId || defaultIncome,
          collectionAccountId: form.collectionAccountId || defaultCollection,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando venta');
      setShowForm(false);
      setForm((prev) => ({
        ...prev,
        clientRif: '',
        clientName: '',
        documentNumber: '',
        controlNumber: '',
        reportZNumber: '',
        affectedInvoice: '',
        totalAmount: '',
        exemptAmount: '0',
        taxableBase: '',
        ivaRetained: '0',
        retentionVoucher: '',
        retentionDate: '',
      }));
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm('¿Eliminar esta venta y su asiento contable del Libro Diario?')) return;
    await fetch(`/api/sales?id=${id}`, { method: 'DELETE' });
    onRefresh();
  }

  function exportCSV() {
    const headers = [
      'FECHA',
      'RIF',
      'CLIENTE',
      'TIPO DOCUMENTO',
      'N° FACTURA',
      'N° CONTROL',
      'REPORTE Z',
      'TIPO CLIENTE',
      'TOTAL INCLUYE IVA',
      'EXENTAS',
      'BASE IMPONIBLE',
      'ALICUOTA %',
      'DEBITO FISCAL',
      'IVA RETENIDO',
      'N° COMPROBANTE RET.',
    ];
    const rows = entries.map((e) => [
      formatDate(e.date),
      e.clientRif || '',
      `"${e.clientName}"`,
      e.documentType,
      e.documentNumber,
      e.controlNumber || '',
      e.reportZNumber || '',
      e.isTaxpayer ? 'CONTRIBUYENTE' : 'NO CONTRIBUYENTE',
      e.totalAmount.toFixed(2),
      e.exemptAmount.toFixed(2),
      e.taxableBase.toFixed(2),
      `${(e.taxRate * 100).toFixed(0)}%`,
      e.taxAmount.toFixed(2),
      (e.ivaRetained || 0).toFixed(2),
      e.retentionVoucher || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Libro_Ventas_${company.rif}_${getMonthName(month)}_${year}.csv`;
    a.click();
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Libro Fiscal de IVA — Providencia SNAT/2011/0071
          </p>
          <h2 className="text-xl font-bold text-slate-900 mt-0.5">
            Libro de Ventas — {getMonthName(month)} {year}
          </h2>
          <p className="text-sm text-slate-500">
            {company.name} · RIF: <span className="font-mono font-medium">{company.rif}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportSalesBookExcel({ company, year, month, entries, purchases })}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar Excel SENIAT
          </button>
          <button
            onClick={exportCSV}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer print:hidden"
          >
            <Printer className="w-4 h-4" />
            Imprimir
          </button>
          <button
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 shadow-sm cursor-pointer print:hidden"
          >
            <Plus className="w-4 h-4" />
            Registrar Venta
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border-2 border-blue-500/30 p-6 shadow-sm space-y-5 print:hidden"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Nueva Venta / Reporte Z (con Asiento Automático en Diario)
              </h3>
              <p className="text-xs text-slate-500">
                Separa automáticamente Contribuyentes y No Contribuyentes, y registra Retenciones de IVA sufridas.
              </p>
            </div>
            <div className="flex rounded-lg bg-slate-100 p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setForm({ ...form, calcMode: 'FROM_TOTAL' })}
                className={`px-3 py-1 rounded-md cursor-pointer ${
                  form.calcMode === 'FROM_TOTAL'
                    ? 'bg-white text-blue-700 shadow-sm font-semibold'
                    : 'text-slate-600'
                }`}
              >
                Desde Total
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, calcMode: 'FROM_BASE' })}
                className={`px-3 py-1 rounded-md cursor-pointer ${
                  form.calcMode === 'FROM_BASE'
                    ? 'bg-white text-blue-700 shadow-sm font-semibold'
                    : 'text-slate-600'
                }`}
              >
                Desde Base
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha *</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo Documento</label>
              <select
                value={form.documentType}
                onChange={(e) => setForm({ ...form, documentType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="FACTURA">FACTURA</option>
                <option value="REPORTE_Z">REPORTE Z (MÁQ. FISCAL)</option>
                <option value="NOTA_CREDITO">NOTA DE CRÉDITO</option>
                <option value="NOTA_DEBITO">NOTA DE DÉBITO</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nº Factura / Doc. *</label>
              <input
                type="text"
                required
                placeholder="Ej. 000054"
                value={form.documentNumber}
                onChange={(e) => setForm({ ...form, documentNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nº Control / Máq. Fiscal</label>
              <input
                type="text"
                placeholder="Ej. 00-000054"
                value={form.controlNumber}
                onChange={(e) => setForm({ ...form, controlNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nombre / Razón Social Cliente *
              </label>
              <input
                type="text"
                required
                list="clients-list"
                placeholder="Ej. DISTRIBUIDORA CENTRAL, C.A. o CONSUMIDOR FINAL"
                value={form.clientName}
                onChange={(e) => {
                  const val = e.target.value;
                  const match = thirdParties.find(
                    (tp) => tp.name.toUpperCase() === val.toUpperCase()
                  );
                  setForm({
                    ...form,
                    clientName: val,
                    ...(match ? { clientRif: match.rif } : {}),
                  });
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <datalist id="clients-list">
                {thirdParties
                  .filter((tp) => tp.type !== 'PROVEEDOR')
                  .map((tp) => (
                    <option key={tp.id} value={tp.name}>
                      {tp.rif}
                    </option>
                  ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">RIF Cliente</label>
              <input
                type="text"
                placeholder="J-30112233-4 (Opcional si es Z)"
                value={form.clientRif}
                onChange={(e) => setForm({ ...form, clientRif: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reporte Z Nº</label>
              <input
                type="text"
                placeholder="Solo si aplica"
                value={form.reportZNumber}
                onChange={(e) => setForm({ ...form, reportZNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Clasificación SENIAT</label>
              <select
                value={form.isTaxpayer ? 'CONTRIBUYENTE' : 'NO_CONTRIBUYENTE'}
                onChange={(e) =>
                  setForm({ ...form, isTaxpayer: e.target.value === 'CONTRIBUYENTE' })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="CONTRIBUYENTE">A Contribuyente</option>
                <option value="NO_CONTRIBUYENTE">A No Contribuyente (Consumidor)</option>
              </select>
            </div>

            {form.calcMode === 'FROM_TOTAL' ? (
              <div>
                <label className="block text-xs font-semibold text-blue-700 mb-1">
                  Total Venta (Incluye IVA) Bs. *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={form.totalAmount}
                  onChange={(e) => setForm({ ...form, totalAmount: e.target.value })}
                  className="w-full rounded-lg border-2 border-blue-400 px-3 py-2 text-sm font-mono font-semibold"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-blue-700 mb-1">
                  Base Imponible Bs. *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={form.taxableBase}
                  onChange={(e) => setForm({ ...form, taxableBase: e.target.value })}
                  className="w-full rounded-lg border-2 border-blue-400 px-3 py-2 text-sm font-mono font-semibold"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ventas Exentas Bs.</label>
              <input
                type="number"
                step="0.01"
                value={form.exemptAmount}
                onChange={(e) => setForm({ ...form, exemptAmount: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Alícuota IVA</label>
              <select
                value={form.taxRate}
                onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="0.16">16% (General)</option>
                <option value="0.08">8% (Reducida)</option>
                <option value="0.22">22% (General + Adicional)</option>
                <option value="0">0% (Exento)</option>
              </select>
            </div>

            {/* Retenciones sufridas */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">IVA Retenido por Cliente Bs.</label>
              <input
                type="number"
                step="0.01"
                value={form.ivaRetained}
                onChange={(e) => setForm({ ...form, ivaRetained: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">N° Comprobante Retención</label>
              <input
                type="text"
                placeholder="Ej. 2026040000008"
                value={form.retentionVoucher}
                onChange={(e) => setForm({ ...form, retentionVoucher: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cuenta Ingreso (Haber)</label>
              <select
                value={form.incomeAccountId || defaultIncome}
                onChange={(e) => setForm({ ...form, incomeAccountId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {incomeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cuenta Cobro (Debe)</label>
              <select
                value={form.collectionAccountId || defaultCollection}
                onChange={(e) => setForm({ ...form, collectionAccountId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {collectionAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-slate-50 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-4 border border-slate-200">
            <div className="flex flex-wrap gap-6 text-sm">
              <span>
                Base Imponible: <strong className="font-mono">{formatBs(preview.base)}</strong>
              </span>
              <span>
                Débito Fiscal ({Number(form.taxRate) * 100}%):{' '}
                <strong className="font-mono text-blue-700">{formatBs(preview.tax)}</strong>
              </span>
              <span>
                Total Venta: <strong className="font-mono">{formatBs(preview.total)}</strong>
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Guardando...' : 'Guardar Venta y Asiento'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Tabla Libro de Ventas */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900 text-slate-100 uppercase tracking-wider">
              <tr>
                <th className="px-3 py-2.5">Fecha</th>
                <th className="px-3 py-2.5">RIF</th>
                <th className="px-3 py-2.5">Cliente / Razón Social</th>
                <th className="px-3 py-2.5">Tipo</th>
                <th className="px-3 py-2.5">Factura</th>
                <th className="px-3 py-2.5">Control / Z</th>
                <th className="px-3 py-2.5 text-center">Clasif.</th>
                <th className="px-3 py-2.5 text-right">Total c/IVA</th>
                <th className="px-3 py-2.5 text-right">Base Imp.</th>
                <th className="px-3 py-2.5 text-right">Débito IVA</th>
                <th className="px-3 py-2.5 text-right">IVA Retenido</th>
                <th className="px-3 py-2.5 text-center">Diario</th>
                <th className="px-3 py-2.5 print:hidden"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-4 py-10 text-center text-slate-400">
                    No hay ventas registradas en {getMonthName(month)} {year}.
                  </td>
                </tr>
              ) : (
                entries.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(item.date)}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-600">{item.clientRif || '—'}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{item.clientName}</td>
                    <td className="px-3 py-2.5">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        {item.documentType}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-medium">{item.documentNumber}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-500">
                      {item.controlNumber || '—'}
                      {item.reportZNumber ? ` (Z-${item.reportZNumber})` : ''}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          item.isTaxpayer
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {item.isTaxpayer ? 'Contrib.' : 'No Contrib.'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                      {formatBs(item.totalAmount)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatBs(item.taxableBase)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-blue-700 tabular-nums">
                      {formatBs(item.taxAmount)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                      {formatBs(item.ivaRetained)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {item.journalEntry ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-mono text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {item.journalEntry.entryNumber}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right print:hidden">
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {entries.length > 0 && (
              <tfoot className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300">
                <tr>
                  <td colSpan={7} className="px-3 py-2.5 text-right uppercase">
                    Total Ventas {getMonthName(month)} {year}:
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatBs(totals.total)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatBs(totals.contribBase + totals.noContribBase)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-blue-700">
                    {formatBs(totals.contribIva + totals.noContribIva)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                    {formatBs(totals.retained)}
                  </td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Discriminación de Ventas */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 max-w-2xl">
        <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">
          Discriminación de Ventas (SENIAT)
        </h3>
        <table className="w-full text-xs">
          <thead className="border-b border-slate-200 text-slate-500 uppercase">
            <tr>
              <th className="py-2 text-left">Concepto</th>
              <th className="py-2 text-right">Base Imponible</th>
              <th className="py-2 text-right">Débito Fiscal</th>
              <th className="py-2 text-right">IVA Retenido</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="py-2">Ventas Gravadas a Contribuyentes</td>
              <td className="py-2 text-right font-mono tabular-nums">{formatBs(totals.contribBase)}</td>
              <td className="py-2 text-right font-mono tabular-nums">{formatBs(totals.contribIva)}</td>
              <td className="py-2 text-right font-mono tabular-nums">{formatBs(totals.retained)}</td>
            </tr>
            <tr>
              <td className="py-2">Ventas Gravadas a No Contribuyentes</td>
              <td className="py-2 text-right font-mono tabular-nums">{formatBs(totals.noContribBase)}</td>
              <td className="py-2 text-right font-mono tabular-nums">{formatBs(totals.noContribIva)}</td>
              <td className="py-2 text-right font-mono">0,00</td>
            </tr>
            <tr className="font-bold bg-slate-50">
              <td className="py-2">Total Ventas Gravadas</td>
              <td className="py-2 text-right font-mono tabular-nums">
                {formatBs(totals.contribBase + totals.noContribBase)}
              </td>
              <td className="py-2 text-right font-mono tabular-nums text-blue-700">
                {formatBs(totals.contribIva + totals.noContribIva)}
              </td>
              <td className="py-2 text-right font-mono tabular-nums text-emerald-700">
                {formatBs(totals.retained)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

