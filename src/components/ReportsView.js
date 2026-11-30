'use client';

import { useState, useEffect } from 'react';
import { Printer, CheckCircle2, AlertTriangle, Download } from 'lucide-react';
import { MONTHS, formatBs, formatDate, getMonthName } from './Formatters';
import { exportVenNifFinancialStatements } from '@/lib/ven-nif-export';

export default function ReportsView({
  company,
  year,
  month,
  reports,
  initialSubTab = 'mayor',
}) {
  const [subTab, setSubTab] = useState(initialSubTab);
  const [selectedAccountId, setSelectedAccountId] = useState('ALL');
  const [periodMode, setPeriodMode] = useState('MONTH'); // MONTH | YEAR | RANGE
  const [fromMonth, setFromMonth] = useState(1);
  const [toMonth, setToMonth] = useState(12);
  const [customReports, setCustomReports] = useState(null);
  const [loadingRange, setLoadingRange] = useState(false);

  useEffect(() => {
    if (periodMode === 'MONTH') return;
    const f = periodMode === 'YEAR' ? 1 : fromMonth;
    const t = periodMode === 'YEAR' ? 12 : toMonth;
    let active = true;
    fetch(`/api/reports?companyId=${company.id}&year=${year}&fromMonth=${f}&toMonth=${t}`)
      .then((r) => r.json())
      .then((d) => {
        if (active && !d.error) setCustomReports(d);
      })
      .finally(() => {
        if (active) setLoadingRange(false);
      });
    return () => {
      active = false;
    };
  }, [periodMode, fromMonth, toMonth, company.id, year]);

  const activeReports = periodMode === 'MONTH' ? reports : customReports || reports;

  if (!activeReports) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400">
        Cargando reportes financieros...
      </div>
    );
  }

  const { trialBalance, incomeStatement, balanceSheet, ivaSummary, venNif } = activeReports;
  const accounts = trialBalance.accounts || [];

  const periodLabel =
    periodMode === 'YEAR'
      ? `Del 01/01/${year} al 31/12/${year} (Año Completo)`
      : periodMode === 'RANGE'
      ? `De ${getMonthName(fromMonth)} a ${getMonthName(toMonth)} ${year}`
      : `${getMonthName(month)} ${year}`;

  const filteredLedgerAccounts =
    selectedAccountId === 'ALL'
      ? accounts
      : accounts.filter((a) => String(a.id) === String(selectedAccountId));

  const tabs = [
    { id: 'mayor', label: 'Mayor Analítico' },
    { id: 'comprobacion', label: 'Balance de Comprobación' },
    { id: 'resultados', label: 'Estado de Resultados' },
    { id: 'situacion', label: 'Situación Financiera' },
    { id: 'patrimonio', label: 'Cambio de Patrimonio' },
    { id: 'flujo', label: 'Flujo de Efectivo' },
    { id: 'iva', label: 'Resumen I.V.A. (Forma 30)' },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Reportes VEN-NIF Comparativos en Tiempo Real
            </p>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">
              Estados Financieros y Mayor — {periodLabel}
            </h2>
            <p className="text-sm text-slate-500">
              {company.name} · RIF: <span className="font-mono font-medium">{company.rif}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {venNif && (
              <button
                onClick={() =>
                  exportVenNifFinancialStatements({ company, year, periodLabel, venNif })
                }
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Exportar 4 Estados (Excel)
              </button>
            )}
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Imprimir / PDF
            </button>
          </div>
        </div>

        {/* Selector de Período: Mes / Año Completo / Desde-Hasta */}
        <div className="flex flex-wrap items-center gap-3 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs print:hidden">
          <span className="font-semibold text-slate-700">Período de análisis:</span>
          <select
            value={periodMode}
            onChange={(e) => {
              const mode = e.target.value;
              setPeriodMode(mode);
              if (mode !== 'MONTH') setLoadingRange(true);
            }}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-800"
          >
            <option value="MONTH">Solo Mes ({getMonthName(month)})</option>
            <option value="YEAR">Año Completo (Enero – Diciembre {year})</option>
            <option value="RANGE">Rango Personalizado (Desde – Hasta)</option>
          </select>

          {periodMode === 'RANGE' && (
            <>
              <span className="text-slate-500">Desde:</span>
              <select
                value={fromMonth}
                onChange={(e) => setFromMonth(Number(e.target.value))}
                className="rounded-md border border-slate-300 bg-white px-2 py-1.5"
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <span className="text-slate-500">Hasta:</span>
              <select
                value={toMonth}
                onChange={(e) => setToMonth(Number(e.target.value))}
                className="rounded-md border border-slate-300 bg-white px-2 py-1.5"
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </>
          )}
          {loadingRange && <span className="text-emerald-700 font-medium">Recalculando...</span>}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 print:hidden">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                subTab === t.id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. MAYOR ANALÍTICO */}
      {subTab === 'mayor' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-3 print:hidden">
            <label className="text-xs font-semibold text-slate-700">Filtrar Cuenta:</label>
            <select
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white min-w-[280px]"
            >
              <option value="ALL">Todas las cuentas con movimiento ({accounts.length})</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {a.name}
                </option>
              ))}
            </select>
          </div>

          {filteredLedgerAccounts.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400">
              No hay movimientos contables en este período.
            </div>
          ) : (
            filteredLedgerAccounts.map((acc) => (
              <div
                key={acc.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm"
              >
                <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-slate-500 mr-2">
                      {acc.code}
                    </span>
                    <span className="font-bold text-sm text-slate-900">{acc.name}</span>
                    <span className="ml-2 text-[11px] px-2 py-0.5 rounded bg-slate-200/70 text-slate-600">
                      {acc.type} · {acc.normalBalance}
                    </span>
                  </div>
                  <div className="text-sm font-mono font-bold text-slate-900">
                    Saldo Final: Bs. {formatBs(acc.balance)}
                  </div>
                </div>
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-2">Fecha</th>
                      <th className="px-4 py-2">N° Comp.</th>
                      <th className="px-4 py-2">Descripción</th>
                      <th className="px-4 py-2 text-right">Debe</th>
                      <th className="px-4 py-2 text-right">Haber</th>
                      <th className="px-4 py-2 text-right">Saldo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {acc.movements.map((m, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2 whitespace-nowrap">{formatDate(m.date)}</td>
                        <td className="px-4 py-2 font-mono text-slate-500">{m.entryNumber}</td>
                        <td className="px-4 py-2">{m.description}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">
                          {m.debit > 0 ? formatBs(m.debit) : ''}
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">
                          {m.credit > 0 ? formatBs(m.credit) : ''}
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-semibold tabular-nums">
                          {formatBs(m.runningBalance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. BALANCE DE COMPROBACIÓN */}
      {subTab === 'comprobacion' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-bold text-slate-900">Balance de Comprobación (Sumas y Saldos)</h3>
            {Math.abs(trialBalance.totals.totalDebit - trialBalance.totals.totalCredit) < 0.01 ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" /> Cuadrado
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full">
                <AlertTriangle className="w-3.5 h-3.5" /> Descuadrado
              </span>
            )}
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900 text-slate-100 uppercase">
              <tr>
                <th className="px-4 py-2.5">Código</th>
                <th className="px-4 py-2.5">Cuenta</th>
                <th className="px-4 py-2.5 text-right">Sumas Debe</th>
                <th className="px-4 py-2.5 text-right">Sumas Haber</th>
                <th className="px-4 py-2.5 text-right">Saldo Deudor</th>
                <th className="px-4 py-2.5 text-right">Saldo Acreedor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {accounts.map((a) => {
                const sd = a.totalDebit > a.totalCredit ? a.totalDebit - a.totalCredit : 0;
                const sc = a.totalCredit > a.totalDebit ? a.totalCredit - a.totalDebit : 0;
                return (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-mono text-slate-500">{a.code}</td>
                    <td className="px-4 py-2 font-medium">{a.name}</td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums">{formatBs(a.totalDebit)}</td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums">{formatBs(a.totalCredit)}</td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-emerald-700">
                      {sd > 0 ? formatBs(sd) : '—'}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-blue-700">
                      {sc > 0 ? formatBs(sc) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-300">
              <tr>
                <td colSpan={2} className="px-4 py-2.5 text-right uppercase">
                  Totales Iguales:
                </td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                  {formatBs(trialBalance.totals.totalDebit)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                  {formatBs(trialBalance.totals.totalCredit)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                  {formatBs(trialBalance.totals.debitSaldo)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums text-blue-700">
                  {formatBs(trialBalance.totals.creditSaldo)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* 3. ESTADO DE RESULTADOS */}
      {subTab === 'resultados' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-3xl shadow-sm space-y-6">
          <div className="border-b border-slate-200 pb-3 text-center">
            <h3 className="text-lg font-bold text-slate-900">{company.name}</h3>
            <p className="text-sm font-semibold text-slate-700">ESTADO DE RESULTADOS</p>
            <p className="text-xs text-slate-500">
              Correspondiente al período {getMonthName(month)} {year} (Expresado en Bolívares)
            </p>
          </div>

          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-12 text-xs font-bold text-slate-500 uppercase border-b border-slate-200 pb-2">
              <span className="col-span-6">Cuenta</span>
              <span className="col-span-2 text-right">{year}</span>
              <span className="col-span-2 text-right">{year - 1}</span>
              <span className="col-span-2 text-right">Variación</span>
            </div>
            <div>
              <h4 className="font-bold text-slate-800 border-b border-slate-200 pb-1 mb-2">
                INGRESOS OPERACIONALES
              </h4>
              {incomeStatement.ingresos.map((a) => {
                const cur = a.totalCredit - a.totalDebit;
                const prev = (a.prevCredit || 0) - (a.prevDebit || 0);
                return (
                  <div key={a.id} className="grid grid-cols-12 py-1 items-center">
                    <span className="col-span-6">{a.name}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums">{formatBs(cur)}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums text-slate-500">{formatBs(prev)}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-500">{formatBs(cur - prev)}</span>
                  </div>
                );
              })}
              <div className="grid grid-cols-12 py-1.5 font-bold border-t border-slate-200 mt-1">
                <span className="col-span-6">Total Ingresos</span>
                <span className="col-span-2 text-right font-mono tabular-nums">
                  {formatBs(incomeStatement.totalIngresos)}
                </span>
                <span className="col-span-2 text-right font-mono tabular-nums text-slate-500">
                  {formatBs(incomeStatement.prevTotalIngresos || 0)}
                </span>
                <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-500">
                  {formatBs(incomeStatement.totalIngresos - (incomeStatement.prevTotalIngresos || 0))}
                </span>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-800 border-b border-slate-200 pb-1 mb-2">
                COSTO DE VENTAS
              </h4>
              {incomeStatement.costos.map((a) => {
                const cur = a.totalDebit - a.totalCredit;
                const prev = (a.prevDebit || 0) - (a.prevCredit || 0);
                return (
                  <div key={a.id} className="grid grid-cols-12 py-1 items-center">
                    <span className="col-span-6">{a.name}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums">{formatBs(cur)}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums text-slate-500">{formatBs(prev)}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-500">{formatBs(cur - prev)}</span>
                  </div>
                );
              })}
              <div className="grid grid-cols-12 py-1.5 font-bold border-t border-slate-200 mt-1">
                <span className="col-span-6">Total Costo de Ventas</span>
                <span className="col-span-2 text-right font-mono tabular-nums text-rose-700">
                  ({formatBs(incomeStatement.totalCostos)})
                </span>
                <span className="col-span-2 text-right font-mono tabular-nums text-slate-500">
                  ({formatBs(incomeStatement.prevTotalCostos || 0)})
                </span>
                <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-500">
                  {formatBs(incomeStatement.totalCostos - (incomeStatement.prevTotalCostos || 0))}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-12 py-2 px-3 rounded-lg bg-slate-50 font-bold">
              <span className="col-span-6">UTILIDAD BRUTA EN VENTAS</span>
              <span className="col-span-2 text-right font-mono tabular-nums">
                {formatBs(incomeStatement.utilidadBruta)}
              </span>
              <span className="col-span-2 text-right font-mono tabular-nums text-slate-500">
                {formatBs(incomeStatement.prevUtilidadBruta || 0)}
              </span>
              <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-500">
                {formatBs(incomeStatement.utilidadBruta - (incomeStatement.prevUtilidadBruta || 0))}
              </span>
            </div>

            <div>
              <h4 className="font-bold text-slate-800 border-b border-slate-200 pb-1 mb-2">
                GASTOS OPERATIVOS Y ADMINISTRATIVOS
              </h4>
              {incomeStatement.gastos.map((a) => {
                const cur = a.totalDebit - a.totalCredit;
                const prev = (a.prevDebit || 0) - (a.prevCredit || 0);
                return (
                  <div key={a.id} className="grid grid-cols-12 py-1 items-center">
                    <span className="col-span-6">{a.name}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums">{formatBs(cur)}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums text-slate-500">{formatBs(prev)}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-500">{formatBs(cur - prev)}</span>
                  </div>
                );
              })}
              <div className="grid grid-cols-12 py-1.5 font-bold border-t border-slate-200 mt-1">
                <span className="col-span-6">Total Gastos Operativos</span>
                <span className="col-span-2 text-right font-mono tabular-nums text-rose-700">
                  ({formatBs(incomeStatement.totalGastos)})
                </span>
                <span className="col-span-2 text-right font-mono tabular-nums text-slate-500">
                  ({formatBs(incomeStatement.prevTotalGastos || 0)})
                </span>
                <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-500">
                  {formatBs(incomeStatement.totalGastos - (incomeStatement.prevTotalGastos || 0))}
                </span>
              </div>
            </div>

            <div
              className={`grid grid-cols-12 py-3 px-4 rounded-xl font-bold text-base border ${
                incomeStatement.utilidadNeta >= 0
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <span className="col-span-6">
                {incomeStatement.utilidadNeta >= 0
                  ? 'UTILIDAD NETA DEL PERÍODO'
                  : 'PÉRDIDA NETA DEL PERÍODO'}
              </span>
              <span className="col-span-2 text-right font-mono tabular-nums">
                {formatBs(incomeStatement.utilidadNeta)}
              </span>
              <span className="col-span-2 text-right font-mono tabular-nums opacity-75">
                {formatBs(incomeStatement.prevUtilidadNeta || 0)}
              </span>
              <span className="col-span-2 text-right font-mono tabular-nums text-xs self-center opacity-75">
                {formatBs(incomeStatement.utilidadNeta - (incomeStatement.prevUtilidadNeta || 0))}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 4. ESTADO DE SITUACIÓN FINANCIERA */}
      {subTab === 'situacion' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-3xl shadow-sm space-y-6">
          <div className="border-b border-slate-200 pb-3 text-center">
            <h3 className="text-lg font-bold text-slate-900">{company.name}</h3>
            <p className="text-sm font-semibold text-slate-700">
              ESTADO DE SITUACIÓN FINANCIERA (BALANCE GENERAL)
            </p>
            <p className="text-xs text-slate-500">
              Al cierre de {getMonthName(month)} {year} (Expresado en Bolívares)
            </p>
          </div>

          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-12 text-xs font-bold text-slate-500 uppercase border-b border-slate-200 pb-2">
              <span className="col-span-6">Cuenta</span>
              <span className="col-span-2 text-right">{year}</span>
              <span className="col-span-2 text-right">{year - 1}</span>
              <span className="col-span-2 text-right">Variación</span>
            </div>
            <div>
              <h4 className="font-bold text-slate-900 border-b-2 border-slate-800 pb-1 mb-2">
                ACTIVOS
              </h4>
              {balanceSheet.activos.map((a) => {
                const cur = a.totalDebit - a.totalCredit;
                const prev = (a.prevDebit || 0) - (a.prevCredit || 0);
                return (
                  <div key={a.id} className="grid grid-cols-12 py-1 items-center">
                    <span className="col-span-6">
                      <span className="font-mono text-xs text-slate-400 mr-2">{a.code}</span>
                      {a.name}
                    </span>
                    <span className="col-span-2 text-right font-mono tabular-nums">{formatBs(cur)}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums text-slate-500">{formatBs(prev)}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-500">{formatBs(cur - prev)}</span>
                  </div>
                );
              })}
              <div className="grid grid-cols-12 py-2 px-3 rounded bg-slate-100 font-bold mt-2">
                <span className="col-span-6">TOTAL ACTIVOS</span>
                <span className="col-span-2 text-right font-mono tabular-nums">{formatBs(balanceSheet.totalActivos)}</span>
                <span className="col-span-2 text-right font-mono tabular-nums text-slate-600">{formatBs(balanceSheet.prevTotalActivos || 0)}</span>
                <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-600">{formatBs(balanceSheet.totalActivos - (balanceSheet.prevTotalActivos || 0))}</span>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-900 border-b-2 border-slate-800 pb-1 mb-2">
                PASIVOS
              </h4>
              {balanceSheet.pasivos.map((a) => {
                const cur = a.totalCredit - a.totalDebit;
                const prev = (a.prevCredit || 0) - (a.prevDebit || 0);
                return (
                  <div key={a.id} className="grid grid-cols-12 py-1 items-center">
                    <span className="col-span-6">
                      <span className="font-mono text-xs text-slate-400 mr-2">{a.code}</span>
                      {a.name}
                    </span>
                    <span className="col-span-2 text-right font-mono tabular-nums">{formatBs(cur)}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums text-slate-500">{formatBs(prev)}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-500">{formatBs(cur - prev)}</span>
                  </div>
                );
              })}
              <div className="grid grid-cols-12 py-1.5 font-bold border-t border-slate-200 mt-1">
                <span className="col-span-6">Total Pasivos</span>
                <span className="col-span-2 text-right font-mono tabular-nums">{formatBs(balanceSheet.totalPasivos)}</span>
                <span className="col-span-2 text-right font-mono tabular-nums text-slate-500">{formatBs(balanceSheet.prevTotalPasivos || 0)}</span>
                <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-500">{formatBs(balanceSheet.totalPasivos - (balanceSheet.prevTotalPasivos || 0))}</span>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-900 border-b-2 border-slate-800 pb-1 mb-2">
                PATRIMONIO
              </h4>
              {balanceSheet.patrimonio.map((a) => {
                const cur = a.totalCredit - a.totalDebit;
                const prev = (a.prevCredit || 0) - (a.prevDebit || 0);
                return (
                  <div key={a.id} className="grid grid-cols-12 py-1 items-center">
                    <span className="col-span-6">
                      <span className="font-mono text-xs text-slate-400 mr-2">{a.code}</span>
                      {a.name}
                    </span>
                    <span className="col-span-2 text-right font-mono tabular-nums">{formatBs(cur)}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums text-slate-500">{formatBs(prev)}</span>
                    <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-500">{formatBs(cur - prev)}</span>
                  </div>
                );
              })}
              <div className="grid grid-cols-12 py-1 text-emerald-700 font-medium items-center">
                <span className="col-span-6">Resultado del Período (Utilidad / Pérdida)</span>
                <span className="col-span-2 text-right font-mono tabular-nums">{formatBs(balanceSheet.utilidadNeta)}</span>
                <span className="col-span-2 text-right font-mono tabular-nums text-slate-500">{formatBs(balanceSheet.prevUtilidadNeta || 0)}</span>
                <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-500">{formatBs(balanceSheet.utilidadNeta - (balanceSheet.prevUtilidadNeta || 0))}</span>
              </div>
              <div className="grid grid-cols-12 py-1.5 font-bold border-t border-slate-200 mt-1">
                <span className="col-span-6">Total Patrimonio</span>
                <span className="col-span-2 text-right font-mono tabular-nums">{formatBs(balanceSheet.totalPatrimonioConResultado)}</span>
                <span className="col-span-2 text-right font-mono tabular-nums text-slate-500">{formatBs(balanceSheet.prevTotalPatrimonioConResultado || 0)}</span>
                <span className="col-span-2 text-right font-mono tabular-nums text-xs text-slate-500">{formatBs(balanceSheet.totalPatrimonioConResultado - (balanceSheet.prevTotalPatrimonioConResultado || 0))}</span>
              </div>
            </div>

            <div className="grid grid-cols-12 py-2.5 px-3 rounded-lg bg-slate-900 text-white font-bold">
              <span className="col-span-6">TOTAL PASIVO + PATRIMONIO</span>
              <span className="col-span-2 text-right font-mono tabular-nums">{formatBs(balanceSheet.totalPasivoYPatrimonio)}</span>
              <span className="col-span-2 text-right font-mono tabular-nums opacity-75">{formatBs(balanceSheet.prevTotalPasivoYPatrimonio || 0)}</span>
              <span className="col-span-2 text-right font-mono tabular-nums text-xs self-center opacity-75">{formatBs(balanceSheet.totalPasivoYPatrimonio - (balanceSheet.prevTotalPasivoYPatrimonio || 0))}</span>
            </div>
          </div>
        </div>
      )}

      {/* 4B. ESTADO DE CAMBIO DE PATRIMONIO (VEN-NIF) */}
      {subTab === 'patrimonio' && venNif && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-4xl shadow-sm space-y-6">
          <div className="border-b border-slate-200 pb-3 text-center">
            <h3 className="text-lg font-bold text-slate-900">{company.name}</h3>
            <p className="text-sm font-semibold text-slate-700">
              ESTADO DE CAMBIO DE PATRIMONIO
            </p>
            <p className="text-xs text-slate-500">
              {periodLabel} · Comparativo {year - 1} – {year} (Expresado en Bolívares)
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 text-slate-700 uppercase">
                <tr>
                  <th className="px-3 py-2 text-left">Concepto</th>
                  <th className="px-3 py-2 text-center">Nota</th>
                  <th className="px-3 py-2 text-right">Capital Social</th>
                  <th className="px-3 py-2 text-right">Resultados Acumulados</th>
                  <th className="px-3 py-2 text-right">Reserva Legal</th>
                  <th className="px-3 py-2 text-right">Total Patrimonio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="font-semibold bg-slate-50/70">
                  <td className="px-3 py-2.5">Saldos al 31 de diciembre de {year - 1}</td>
                  <td className="px-3 py-2.5 text-center">9, 10</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatBs(venNif.patrimonio.capitalPrev)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatBs(venNif.patrimonio.acumPrev)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatBs(venNif.patrimonio.reservaPrev)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatBs(venNif.patrimonio.totalPrev)}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5">Utilidad / Pérdida del Ejercicio {year}</td>
                  <td className="px-3 py-2.5 text-center">16</td>
                  <td className="px-3 py-2.5 text-right font-mono">0,00</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                    {formatBs(venNif.patrimonio.utilidadCur)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">0,00</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                    {formatBs(venNif.patrimonio.utilidadCur)}
                  </td>
                </tr>
                <tr className="font-bold bg-slate-900 text-white">
                  <td className="px-3 py-3">Saldos al cierre {year}</td>
                  <td className="px-3 py-3 text-center"></td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    {formatBs(venNif.patrimonio.capitalCur)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    {formatBs(venNif.patrimonio.acumFinalCur)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    {formatBs(venNif.patrimonio.reservaCur)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    Bs. {formatBs(venNif.patrimonio.totalCur)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-400 italic">
            Ver Informe de Contador Público Independiente · Las notas anexas forman parte integral de los Estados Financieros.
          </p>
        </div>
      )}

      {/* 4C. ESTADO DE FLUJO DE EFECTIVO (VEN-NIF) */}
      {subTab === 'flujo' && venNif && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-3xl shadow-sm space-y-6">
          <div className="border-b border-slate-200 pb-3 text-center">
            <h3 className="text-lg font-bold text-slate-900">{company.name}</h3>
            <p className="text-sm font-semibold text-slate-700">
              ESTADO DE FLUJO DE EFECTIVO
            </p>
            <p className="text-xs text-slate-500">
              {periodLabel} (Expresado en Bolívares)
            </p>
          </div>

          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-12 text-xs font-bold text-slate-500 uppercase border-b border-slate-200 pb-2">
              <span className="col-span-7">Concepto</span>
              <span className="col-span-2 text-center">Nota</span>
              <span className="col-span-3 text-right">{year}</span>
            </div>

            <h4 className="font-bold text-slate-800 pt-1">Actividades Operacionales</h4>
            <div className="grid grid-cols-12 py-1">
              <span className="col-span-7">Resultado Neto del Ejercicio</span>
              <span className="col-span-2 text-center text-xs text-slate-500">16</span>
              <span className="col-span-3 text-right font-mono tabular-nums">
                {formatBs(venNif.flujoEfectivo.utilidadNetaCur)}
              </span>
            </div>
            <div className="grid grid-cols-12 py-1">
              <span className="col-span-7">Depreciación y Amortizaciones</span>
              <span className="col-span-2 text-center text-xs text-slate-500">14</span>
              <span className="col-span-3 text-right font-mono tabular-nums">
                {formatBs(venNif.flujoEfectivo.depAmortCur)}
              </span>
            </div>
            <div className="grid grid-cols-12 py-1">
              <span className="col-span-7">Variación en Tributos por Compensar</span>
              <span className="col-span-2 text-center text-xs text-slate-500">4</span>
              <span className="col-span-3 text-right font-mono tabular-nums">
                {formatBs(venNif.flujoEfectivo.varTributos)}
              </span>
            </div>
            <div className="grid grid-cols-12 py-1">
              <span className="col-span-7">Variación en Cuentas por Cobrar e Inventarios</span>
              <span className="col-span-2 text-center text-xs text-slate-500">—</span>
              <span className="col-span-3 text-right font-mono tabular-nums">
                {formatBs(venNif.flujoEfectivo.varRealizable)}
              </span>
            </div>
            <div className="grid grid-cols-12 py-1">
              <span className="col-span-7">Variación en Obligaciones Tributarias por Pagar</span>
              <span className="col-span-2 text-center text-xs text-slate-500">7</span>
              <span className="col-span-3 text-right font-mono tabular-nums">
                {formatBs(venNif.flujoEfectivo.varObligTrib)}
              </span>
            </div>
            <div className="grid grid-cols-12 py-1">
              <span className="col-span-7">Variación en Documentos y Cuentas por Pagar</span>
              <span className="col-span-2 text-center text-xs text-slate-500">8</span>
              <span className="col-span-3 text-right font-mono tabular-nums">
                {formatBs(venNif.flujoEfectivo.varCxp)}
              </span>
            </div>
            <div className="grid grid-cols-12 py-1.5 font-bold bg-slate-50 px-2 rounded">
              <span className="col-span-9">Efectivo neto de Actividades Operacionales</span>
              <span className="col-span-3 text-right font-mono tabular-nums">
                {formatBs(venNif.flujoEfectivo.flujoOperativoCur)}
              </span>
            </div>

            <h4 className="font-bold text-slate-800 pt-2">Actividades de Inversión y Financiamiento</h4>
            <div className="grid grid-cols-12 py-1">
              <span className="col-span-7">Propiedades, Planta y Equipos / Otros Activos</span>
              <span className="col-span-2 text-center text-xs text-slate-500">6</span>
              <span className="col-span-3 text-right font-mono tabular-nums">
                {formatBs(venNif.flujoEfectivo.flujoInversionCur)}
              </span>
            </div>
            <div className="grid grid-cols-12 py-1">
              <span className="col-span-7">Actividades de Financiamiento (L.P. y Capital)</span>
              <span className="col-span-2 text-center text-xs text-slate-500">—</span>
              <span className="col-span-3 text-right font-mono tabular-nums">
                {formatBs(venNif.flujoEfectivo.flujoFinanciamientoCur)}
              </span>
            </div>

            <div className="border-t border-slate-200 pt-2 space-y-1.5">
              <div className="grid grid-cols-12 font-semibold">
                <span className="col-span-9">Variación Neta del Efectivo</span>
                <span className="col-span-3 text-right font-mono tabular-nums">
                  {formatBs(venNif.flujoEfectivo.variacionEfectivoCur)}
                </span>
              </div>
              <div className="grid grid-cols-12 text-slate-600">
                <span className="col-span-9">Efectivo al Inicio del Período ({year - 1})</span>
                <span className="col-span-3 text-right font-mono tabular-nums">
                  {formatBs(venNif.flujoEfectivo.efectivoInicioCur)}
                </span>
              </div>
              <div className="grid grid-cols-12 py-2.5 px-3 rounded-lg bg-slate-900 text-white font-bold">
                <span className="col-span-7">EFECTIVO AL FINAL DEL PERÍODO ({year})</span>
                <span className="col-span-2 text-center text-xs opacity-75">Nota 5</span>
                <span className="col-span-3 text-right font-mono tabular-nums">
                  Bs. {formatBs(venNif.flujoEfectivo.efectivoFinalCur)}
                </span>
              </div>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 italic">
            Ver Informe de Contador Público Independiente · Las notas anexas forman parte integral de los Estados Financieros.
          </p>
        </div>
      )}

      {/* 5. RESUMEN IVA FORMA 30 */}
      {subTab === 'iva' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-4xl shadow-sm space-y-6">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-lg font-bold text-slate-900">
              Resumen Declaración I.V.A. (Estructura Forma 30 SENIAT)
            </h3>
            <p className="text-xs text-slate-500">
              Calculado automáticamente desde el Libro de Compras y Libro de Ventas de {getMonthName(month)} {year}
            </p>
          </div>

          <div className="space-y-4 text-xs">
            <table className="w-full">
              <thead className="bg-slate-100 text-slate-700 uppercase">
                <tr>
                  <th className="px-3 py-2 text-left">Ventas y Débitos Fiscales</th>
                  <th className="px-3 py-2 text-center">Cód.</th>
                  <th className="px-3 py-2 text-right">Base Imponible</th>
                  <th className="px-3 py-2 text-center">Cód.</th>
                  <th className="px-3 py-2 text-right">Débito Fiscal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-3 py-2">Ventas Internas No Gravadas</td>
                  <td className="px-3 py-2 text-center font-mono">40</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatBs(ivaSummary.salesSummary.noGravadas)}
                  </td>
                  <td></td>
                  <td className="px-3 py-2 text-right font-mono">0,00</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Ventas de Exportación</td>
                  <td className="px-3 py-2 text-center font-mono">41</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatBs(ivaSummary.salesSummary.exportacion)}
                  </td>
                  <td></td>
                  <td className="px-3 py-2 text-right font-mono">0,00</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Ventas Internas Gravadas por Alícuota General (16%)</td>
                  <td className="px-3 py-2 text-center font-mono">42</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatBs(ivaSummary.salesSummary.generalBase)}
                  </td>
                  <td className="px-3 py-2 text-center font-mono">43</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                    {formatBs(ivaSummary.salesSummary.generalIva)}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Ventas Internas Gravadas por Alícuota Reducida (8%)</td>
                  <td className="px-3 py-2 text-center font-mono">443</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatBs(ivaSummary.salesSummary.reducidaBase)}
                  </td>
                  <td className="px-3 py-2 text-center font-mono">453</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatBs(ivaSummary.salesSummary.reducidaIva)}
                  </td>
                </tr>
                <tr className="bg-blue-50/70 font-bold">
                  <td className="px-3 py-2">TOTAL DÉBITOS FISCALES DEL PERÍODO</td>
                  <td className="px-3 py-2 text-center font-mono">46</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatBs(
                      ivaSummary.salesSummary.noGravadas +
                        ivaSummary.salesSummary.exportacion +
                        ivaSummary.salesSummary.generalBase +
                        ivaSummary.salesSummary.reducidaBase
                    )}
                  </td>
                  <td className="px-3 py-2 text-center font-mono">47</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-blue-800">
                    {formatBs(ivaSummary.totalDebitosFiscales)}
                  </td>
                </tr>
              </tbody>
            </table>

            <table className="w-full">
              <thead className="bg-slate-100 text-slate-700 uppercase">
                <tr>
                  <th className="px-3 py-2 text-left">Compras y Créditos Fiscales</th>
                  <th className="px-3 py-2 text-center">Cód.</th>
                  <th className="px-3 py-2 text-right">Base Imponible</th>
                  <th className="px-3 py-2 text-center">Cód.</th>
                  <th className="px-3 py-2 text-right">Crédito Fiscal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-3 py-2">Compras No Gravadas y/o Sin Derecho a Crédito Fiscal</td>
                  <td className="px-3 py-2 text-center font-mono">30</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatBs(ivaSummary.purchaseSummary.exentas)}
                  </td>
                  <td></td>
                  <td className="px-3 py-2 text-right font-mono">0,00</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Importaciones Gravadas Alícuota General</td>
                  <td className="px-3 py-2 text-center font-mono">31</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatBs(ivaSummary.purchaseSummary.importGeneralBase)}
                  </td>
                  <td className="px-3 py-2 text-center font-mono">32</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatBs(ivaSummary.purchaseSummary.importGeneralIva)}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Compras Internas Gravadas Alícuota General (16%)</td>
                  <td className="px-3 py-2 text-center font-mono">33</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatBs(ivaSummary.purchaseSummary.internasGeneralBase)}
                  </td>
                  <td className="px-3 py-2 text-center font-mono">34</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                    {formatBs(ivaSummary.purchaseSummary.internasGeneralIva)}
                  </td>
                </tr>
                <tr className="bg-emerald-50/70 font-bold">
                  <td className="px-3 py-2">TOTAL CRÉDITOS FISCALES DEL PERÍODO</td>
                  <td className="px-3 py-2 text-center font-mono">35</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatBs(
                      ivaSummary.purchaseSummary.exentas +
                        ivaSummary.purchaseSummary.importGeneralBase +
                        ivaSummary.purchaseSummary.internasGeneralBase
                    )}
                  </td>
                  <td className="px-3 py-2 text-center font-mono">36</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-800">
                    {formatBs(ivaSummary.totalCreditosFiscales)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Determinación Final */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex justify-between">
                  <span>(+) Total Débitos Fiscales (Cód. 47)</span>
                  <span className="font-mono font-semibold">{formatBs(ivaSummary.totalDebitosFiscales)}</span>
                </div>
                <div className="flex justify-between">
                  <span>(-) Total Créditos Fiscales (Cód. 36)</span>
                  <span className="font-mono font-semibold">{formatBs(ivaSummary.totalCreditosFiscales)}</span>
                </div>
                <div className="flex justify-between">
                  <span>(-) Retenciones IVA Sufridas (Ventas)</span>
                  <span className="font-mono font-semibold">{formatBs(ivaSummary.ivaRetenidoSufrido)}</span>
                </div>
              </div>
              <div
                className={`p-4 rounded-xl border flex flex-col justify-center ${
                  ivaSummary.ivaAPagar > 0
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                <span className="text-xs font-bold uppercase tracking-wider">
                  {ivaSummary.ivaAPagar > 0
                    ? 'Total Cuota Tributaria (IVA a Pagar)'
                    : 'Excedente de Crédito Fiscal (Mes Siguiente)'}
                </span>
                <span className="text-2xl font-mono font-bold mt-1">
                  Bs.{' '}
                  {formatBs(
                    ivaSummary.ivaAPagar > 0
                      ? ivaSummary.ivaAPagar
                      : ivaSummary.excedenteProximoMes
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

