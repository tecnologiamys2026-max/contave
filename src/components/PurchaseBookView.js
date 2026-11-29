'use client';

import { useState, useMemo } from 'react';
import { Plus, Trash2, CheckCircle2, FileSpreadsheet, Printer, Download } from 'lucide-react';
import { formatBs, formatDate, getMonthName } from './Formatters';
import { exportPurchaseBookExcel, computeSeniatSummary } from '@/lib/seniat-export';

export default function PurchaseBookView({
  company,
  year,
  month,
  entries,
  sales = [],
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
  const expenseAccounts = useMemo(
    () =>
      detailAccounts.filter((a) =>
        ['COSTO', 'GASTO', 'ACTIVO'].includes(a.type)
      ),
    [detailAccounts]
  );
  const paymentAccounts = useMemo(
    () =>
      detailAccounts.filter((a) =>
        ['ACTIVO', 'PASIVO'].includes(a.type)
      ),
    [detailAccounts]
  );

  const defaultExpense =
    expenseAccounts.find((a) => a.systemTag === 'COMPRAS')?.id ||
    expenseAccounts.find((a) => a.systemTag === 'GASTO_DEFAULT')?.id ||
    '';
  const defaultPayment =
    paymentAccounts.find((a) => a.systemTag === 'BANCO')?.id ||
    paymentAccounts.find((a) => a.systemTag === 'CAJA')?.id ||
    '';

  const defaultDate = `${year}-${String(month).padStart(2, '0')}-15`;

  const [form, setForm] = useState({
    date: defaultDate,
    documentNumber: '',
    controlNumber: '',
    documentType: 'FACTURA',
    affectedInvoice: '',
    supplierName: '',
    supplierRif: '',
    isImport: false,
    calcMode: 'FROM_TOTAL',
    totalAmount: '',
    exemptAmount: '0',
    taxableBase: '',
    taxRate: '0.16',
    ivaRetained: '0',
    retentionVoucher: '',
    retentionDate: '',
    expenseAccountId: defaultExpense,
    paymentAccountId: defaultPayment,
  });

  // Previsualización en vivo del cálculo
  const preview = useMemo(() => {
    const rate = Number(form.taxRate || 0);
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
        if (e.isImport) {
          acc.impBase += sign * e.taxableBase;
          acc.impTax += sign * e.taxAmount;
        } else {
          acc.nacBase += sign * e.taxableBase;
          acc.nacTax += sign * e.taxAmount;
        }
        acc.retained += sign * (e.ivaRetained || 0);
        return acc;
      },
      { total: 0, exempt: 0, nacBase: 0, nacTax: 0, impBase: 0, impTax: 0, retained: 0 }
    );
  }, [entries]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          companyId: company.id,
          expenseAccountId: form.expenseAccountId || defaultExpense,
          paymentAccountId: form.paymentAccountId || defaultPayment,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando compra');
      setShowForm(false);
      setForm((prev) => ({
        ...prev,
        documentNumber: '',
        controlNumber: '',
        affectedInvoice: '',
        supplierName: '',
        supplierRif: '',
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
    if (!confirm('¿Eliminar esta factura y su asiento contable del Libro Diario?')) return;
    await fetch(`/api/purchases?id=${id}`, { method: 'DELETE' });
    onRefresh();
  }

  function exportCSV() {
    const headers = [
      'FECHA',
      'N° DOCUMENTO',
      'N° CONTROL',
      'TIPO DOCUMENTO',
      'FACTURA AFECTADA',
      'PROVEEDOR',
      'RIF',
      'TOTAL INCLUYE IVA',
      'COMPRAS EXENTAS',
      'BASE NACIONAL',
      'ALICUOTA %',
      'IMPUESTO NACIONAL',
      'BASE IMPORTACION',
      'IMPUESTO IMPORTACION',
      'IVA RETENIDO',
      'N° COMPROBANTE',
    ];
    const rows = entries.map((e) => [
      formatDate(e.date),
      e.documentNumber,
      e.controlNumber || '',
      e.documentType,
      e.affectedInvoice || '',
      `"${e.supplierName}"`,
      e.supplierRif,
      e.totalAmount.toFixed(2),
      e.exemptAmount.toFixed(2),
      (!e.isImport ? e.taxableBase : 0).toFixed(2),
      `${(e.taxRate * 100).toFixed(0)}%`,
      (!e.isImport ? e.taxAmount : 0).toFixed(2),
      (e.isImport ? e.taxableBase : 0).toFixed(2),
      (e.isImport ? e.taxAmount : 0).toFixed(2),
      (e.ivaRetained || 0).toFixed(2),
      e.retentionVoucher || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Libro_Compras_${company.rif}_${getMonthName(month)}_${year}.csv`;
    a.click();
  }

  return (
    <div className="space-y-6">
      {/* Encabezado SENIAT */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Libro Fiscal de IVA — Providencia SNAT/2011/0071
          </p>
          <h2 className="text-xl font-bold text-slate-900 mt-0.5">
            Libro de Compras — {getMonthName(month)} {year}
          </h2>
          <p className="text-sm text-slate-500">
            {company.name} · RIF: <span className="font-mono font-medium">{company.rif}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportPurchaseBookExcel({ company, year, month, entries, sales })}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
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
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-sm cursor-pointer print:hidden"
          >
            <Plus className="w-4 h-4" />
            Registrar Compra
          </button>
        </div>
      </div>

      {/* Formulario de Nueva Compra */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border-2 border-emerald-500/30 p-6 shadow-sm space-y-5 print:hidden"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Nueva Factura de Compra (con Asiento Automático en Diario)
              </h3>
              <p className="text-xs text-slate-500">
                Al guardar, el sistema registra en el Libro de Compras y genera el asiento contable automáticamente.
              </p>
            </div>
            <div className="flex rounded-lg bg-slate-100 p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setForm({ ...form, calcMode: 'FROM_TOTAL' })}
                className={`px-3 py-1 rounded-md cursor-pointer ${
                  form.calcMode === 'FROM_TOTAL'
                    ? 'bg-white text-emerald-700 shadow-sm font-semibold'
                    : 'text-slate-600'
                }`}
              >
                Calcular desde Total
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, calcMode: 'FROM_BASE' })}
                className={`px-3 py-1 rounded-md cursor-pointer ${
                  form.calcMode === 'FROM_BASE'
                    ? 'bg-white text-emerald-700 shadow-sm font-semibold'
                    : 'text-slate-600'
                }`}
              >
                Calcular desde Base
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha Factura *</label>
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
                <option value="NOTA_CREDITO">NOTA DE CRÉDITO</option>
                <option value="NOTA_DEBITO">NOTA DE DÉBITO</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nº Documento / Factura *</label>
              <input
                type="text"
                required
                placeholder="Ej. 36583"
                value={form.documentNumber}
                onChange={(e) => setForm({ ...form, documentNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nº Control / Máq. Fiscal</label>
              <input
                type="text"
                placeholder="Ej. 00-000901 o Z1F0022340"
                value={form.controlNumber}
                onChange={(e) => setForm({ ...form, controlNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre o Razón Social Proveedor *</label>
              <input
                type="text"
                required
                list="suppliers-list"
                placeholder="Ej. FARMATODO, C.A."
                value={form.supplierName}
                onChange={(e) => {
                  const val = e.target.value;
                  const match = thirdParties.find(
                    (tp) => tp.name.toUpperCase() === val.toUpperCase()
                  );
                  setForm({
                    ...form,
                    supplierName: val,
                    ...(match ? { supplierRif: match.rif } : {}),
                  });
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <datalist id="suppliers-list">
                {thirdParties
                  .filter((tp) => tp.type !== 'CLIENTE')
                  .map((tp) => (
                    <option key={tp.id} value={tp.name}>
                      {tp.rif}
                    </option>
                  ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">RIF Proveedor *</label>
              <input
                type="text"
                required
                placeholder="J-00020200-1"
                value={form.supplierRif}
                onChange={(e) => setForm({ ...form, supplierRif: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Factura Afectada (si es NC/ND)</label>
              <input
                type="text"
                placeholder="Opcional"
                value={form.affectedInvoice}
                onChange={(e) => setForm({ ...form, affectedInvoice: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {form.calcMode === 'FROM_TOTAL' ? (
              <div>
                <label className="block text-xs font-semibold text-emerald-700 mb-1">
                  Total Factura (Incluye IVA) Bs. *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={form.totalAmount}
                  onChange={(e) => setForm({ ...form, totalAmount: e.target.value })}
                  className="w-full rounded-lg border-2 border-emerald-400 px-3 py-2 text-sm font-mono font-semibold"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-emerald-700 mb-1">
                  Base Imponible Bs. *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={form.taxableBase}
                  onChange={(e) => setForm({ ...form, taxableBase: e.target.value })}
                  className="w-full rounded-lg border-2 border-emerald-400 px-3 py-2 text-sm font-mono font-semibold"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Monto Exento / No Sujeto Bs.</label>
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
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isImport}
                  onChange={(e) => setForm({ ...form, isImport: e.target.checked })}
                  className="rounded border-slate-300 text-emerald-600"
                />
                Es Compra de Importación
              </label>
            </div>

            {/* Conexión Contable Automática */}
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cuenta Contable del Gasto / Compra (Debe)
              </label>
              <select
                value={form.expenseAccountId || defaultExpense}
                onChange={(e) => setForm({ ...form, expenseAccountId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {expenseAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Forma de Pago / Crédito (Haber)
              </label>
              <select
                value={form.paymentAccountId || defaultPayment}
                onChange={(e) => setForm({ ...form, paymentAccountId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {paymentAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Previsualización */}
          <div className="bg-slate-50 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-4 border border-slate-200">
            <div className="flex flex-wrap gap-6 text-sm">
              <span>
                Base Imponible: <strong className="font-mono">{formatBs(preview.base)}</strong>
              </span>
              <span>
                IVA ({Number(form.taxRate) * 100}%):{' '}
                <strong className="font-mono text-emerald-700">{formatBs(preview.tax)}</strong>
              </span>
              <span>
                Total Factura: <strong className="font-mono">{formatBs(preview.total)}</strong>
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
                className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Guardando...' : 'Guardar Compra y Asiento'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Tabla Libro de Compras */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900 text-slate-100 uppercase tracking-wider">
              <tr>
                <th className="px-3 py-2.5">Op.</th>
                <th className="px-3 py-2.5">Fecha</th>
                <th className="px-3 py-2.5">N° Doc.</th>
                <th className="px-3 py-2.5">N° Control</th>
                <th className="px-3 py-2.5">Tipo</th>
                <th className="px-3 py-2.5">Proveedor</th>
                <th className="px-3 py-2.5">RIF</th>
                <th className="px-3 py-2.5 text-right">Total c/IVA</th>
                <th className="px-3 py-2.5 text-right">Exentas</th>
                <th className="px-3 py-2.5 text-right">Base Imp.</th>
                <th className="px-3 py-2.5 text-center">%</th>
                <th className="px-3 py-2.5 text-right">IVA Créd.</th>
                <th className="px-3 py-2.5 text-center">Diario</th>
                <th className="px-3 py-2.5 print:hidden"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-4 py-10 text-center text-slate-400">
                    No hay compras registradas en {getMonthName(month)} {year}. Haz clic en &quot;Registrar Compra&quot;.
                  </td>
                </tr>
              ) : (
                entries.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 font-mono text-slate-500">{idx + 1}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(item.date)}</td>
                    <td className="px-3 py-2.5 font-mono font-medium">{item.documentNumber}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-500">{item.controlNumber || '—'}</td>
                    <td className="px-3 py-2.5">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        {item.documentType}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{item.supplierName}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-600">{item.supplierRif}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                      {formatBs(item.totalAmount)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                      {formatBs(item.exemptAmount)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatBs(item.taxableBase)}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono">
                      {(item.taxRate * 100).toFixed(0)}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      {formatBs(item.taxAmount)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {item.journalEntry ? (
                        <span
                          title={`Asiento ${item.journalEntry.entryNumber}`}
                          className="inline-flex items-center gap-1 text-emerald-600 font-mono text-[11px]"
                        >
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
                        title="Eliminar"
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
                    Total Compras {getMonthName(month)} {year}:
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatBs(totals.total)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatBs(totals.exempt)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatBs(totals.nacBase + totals.impBase)}
                  </td>
                  <td></td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                    {formatBs(totals.nacTax + totals.impTax)}
                  </td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Cuadro Resumen Compras (igual al pie del CSV de la contadora) */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 max-w-2xl">
        <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">
          Resumen de Compras del Período
        </h3>
        <table className="w-full text-xs">
          <thead className="border-b border-slate-200 text-slate-500 uppercase">
            <tr>
              <th className="py-2 text-left">Concepto</th>
              <th className="py-2 text-right">Base Imponible</th>
              <th className="py-2 text-right">Crédito Fiscal</th>
              <th className="py-2 text-right">Retenciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="py-2">Compras Exentas y no Sujetas Sin Derecho a Crédito Fiscal</td>
              <td className="py-2 text-right font-mono tabular-nums">{formatBs(totals.exempt)}</td>
              <td className="py-2 text-right font-mono">0,00</td>
              <td className="py-2 text-right font-mono">0,00</td>
            </tr>
            <tr>
              <td className="py-2">Importación Gravadas</td>
              <td className="py-2 text-right font-mono tabular-nums">{formatBs(totals.impBase)}</td>
              <td className="py-2 text-right font-mono tabular-nums">{formatBs(totals.impTax)}</td>
              <td className="py-2 text-right font-mono">0,00</td>
            </tr>
            <tr>
              <td className="py-2">Compras Internas Gravadas</td>
              <td className="py-2 text-right font-mono tabular-nums">{formatBs(totals.nacBase)}</td>
              <td className="py-2 text-right font-mono tabular-nums">{formatBs(totals.nacTax)}</td>
              <td className="py-2 text-right font-mono tabular-nums">{formatBs(totals.retained)}</td>
            </tr>
            <tr className="font-bold bg-slate-50">
              <td className="py-2">Total Compras</td>
              <td className="py-2 text-right font-mono tabular-nums">
                {formatBs(totals.exempt + totals.impBase + totals.nacBase)}
              </td>
              <td className="py-2 text-right font-mono tabular-nums text-emerald-700">
                {formatBs(totals.impTax + totals.nacTax)}
              </td>
              <td className="py-2 text-right font-mono tabular-nums">{formatBs(totals.retained)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

