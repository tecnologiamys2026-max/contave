import ExcelJS from 'exceljs';

function addHeader(ws, companyName, title, periodLabel) {
  ws.addRow([companyName.toUpperCase()]);
  ws.addRow([title]);
  ws.addRow([periodLabel]);
  ws.addRow(['(Expresado en Bolívares)']);
  ws.addRow([]);
  for (let r = 1; r <= 3; r++) {
    ws.getRow(r).getCell(1).font = { bold: true, size: 11, name: 'Calibri' };
  }
}

function addFooter(ws) {
  ws.addRow([]);
  ws.addRow(['Ver Informe de Contador Público Independiente']);
  ws.addRow(['Las notas anexas forman parte integral de los Estados Financieros.']);
}

function styleNumRow(row, numCols, bold = false) {
  row.eachCell((cell, colNumber) => {
    cell.font = { bold, size: 10, name: 'Calibri' };
    if (numCols.includes(colNumber) && typeof cell.value === 'number') {
      cell.numFmt = '#,##0.00';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });
}

/**
 * Exporta los 4 Estados Financieros VEN-NIF (Situación Financiera, Resultados,
 * Cambio de Patrimonio y Flujo de Efectivo) en un solo Excel (.xlsx) con 4 hojas.
 */
export async function exportVenNifFinancialStatements({ company, year, periodLabel, venNif }) {
  const wb = new ExcelJS.Workbook();
  const prevYear = year - 1;
  const { situacion: s, resultados: r, patrimonio: p, flujoEfectivo: f } = venNif;

  // 1. ESTADO DE SITUACION FINANCIERA
  const ws1 = wb.addWorksheet('Situacion Financiera');
  addHeader(ws1, company.name, 'ESTADO DE SITUACION FINANCIERA', periodLabel);
  const h1 = ws1.addRow(['CONCEPTO', 'NOTAS', `${prevYear}-12-31`, `${year}-12-31`]);
  styleNumRow(h1, [], true);

  const sitRows = [
    ['Activo Corriente', '', '', '', true],
    ['Tributos por compensar', 4, s.tributosCompPrev, s.tributosCompCur, false],
    ['Efectivo y su equivalente en Efectivo', 5, s.efectivoPrev, s.efectivoCur, false],
    ['Cuentas por Cobrar e Inventarios', '', s.realizablePrev, s.realizableCur, false],
    ['Total Activo Corriente', '', s.activoCorrientePrev, s.activoCorrienteCur, true],
    ['Activo No Corriente', '', '', '', true],
    ['Propiedad, Planta y Equipos (Neto)', 6, s.ppePrev, s.ppeCur, false],
    ['Total Activo No Corriente', '', s.ppePrev, s.ppeCur, true],
    ['Otros Activos', '', s.otrosActivosPrev, s.otrosActivosCur, false],
    ['TOTAL ACTIVOS', '', s.totalActivosPrev, s.totalActivosCur, true],
    ['', '', '', '', false],
    ['Pasivo Corriente', '', '', '', true],
    ['Obligaciones Tributarias por pagar', 7, s.obligTribPrev, s.obligTribCur, false],
    ['Documentos y Cuentas por Pagar', 8, s.cxpPrev, s.cxpCur, false],
    ['Total Pasivo Corriente', '', s.pasivoCorrientePrev, s.pasivoCorrienteCur, true],
    ['Pasivos No Corriente', '', s.pasivoNoCorrientePrev, s.pasivoNoCorrienteCur, false],
    ['Total Pasivo', '', s.totalPasivoPrev, s.totalPasivoCur, true],
    ['', '', '', '', false],
    ['Patrimonio Neto', '', '', '', true],
    ['Capital Social Actualizado', 9, s.capitalPrev, s.capitalCur, false],
    ['Resultado Acumulado y Reservas', 10, s.acumPrev + s.reservaPrev, s.acumCur + s.reservaCur, false],
    ['Resultado del Ejercicio', 16, s.resPatPrev, s.resPatCur, false],
    ['Total Patrimonio Neto', '', s.totalPatrimonioPrev, s.totalPatrimonioCur, true],
    ['TOTAL PASIVO Y PATRIMONIO', '', s.totalPasivoPatPrev, s.totalPasivoPatCur, true],
  ];
  for (const [label, nota, prevVal, curVal, isBold] of sitRows) {
    const row = ws1.addRow([label, nota, prevVal, curVal]);
    styleNumRow(row, [3, 4], isBold);
  }
  addFooter(ws1);
  ws1.columns = [{ width: 42 }, { width: 10 }, { width: 18 }, { width: 18 }];

  // 2. ESTADO DE RESULTADOS
  const ws2 = wb.addWorksheet('Estado de Resultados');
  addHeader(ws2, company.name, 'ESTADO DE RESULTADO', periodLabel);
  const h2 = ws2.addRow(['CONCEPTO', 'NOTAS', `${prevYear}-12-31`, `${year}-12-31`]);
  styleNumRow(h2, [], true);

  const resRows = [
    ['Ingresos por Servicios / Ventas Netas', 11, r.ingServPrev, r.ingServCur, false],
    ['Total Ingresos', '', r.ingServPrev, r.ingServCur, true],
    ['Costo de Ventas', 12, r.totalCostosPrev, r.totalCostosCur, false],
    ['Utilidad Bruta en Servicio / Ventas', '', r.utilidadBrutaPrev, r.utilidadBrutaCur, true],
    ['Gastos Administrativos', 13, r.gastosAdmPrev, r.gastosAdmCur, false],
    ['Depreciación y Amortización', 14, r.depAmortPrev, r.depAmortCur, false],
    ['Total Gastos', '', r.totalGastosPrev, r.totalGastosCur, true],
    ['Otros Ingresos', '', r.otrosIngPrev, r.otrosIngCur, false],
    ['RESULTADO NETO DEL EJERCICIO', 16, r.utilidadNetaPrev, r.utilidadNetaCur, true],
  ];
  for (const [label, nota, prevVal, curVal, isBold] of resRows) {
    const row = ws2.addRow([label, nota, prevVal, curVal]);
    styleNumRow(row, [3, 4], isBold);
  }
  addFooter(ws2);
  ws2.columns = [{ width: 42 }, { width: 10 }, { width: 18 }, { width: 18 }];

  // 3. ESTADO DE CAMBIO DE PATRIMONIO
  const ws3 = wb.addWorksheet('Cambio de Patrimonio');
  addHeader(ws3, company.name, 'ESTADO DE CAMBIO DE PATRIMONIO', periodLabel);
  const h3 = ws3.addRow([
    'CONCEPTO',
    'NOTA',
    'CAPITAL SOCIAL',
    'RESULTADOS ACUMULADOS',
    'RESERVA LEGAL',
    'TOTAL PATRIMONIO',
  ]);
  styleNumRow(h3, [], true);

  const patRows = [
    [`Saldos al 31 de diciembre de ${prevYear}`, '', p.capitalPrev, p.acumPrev, p.reservaPrev, p.totalPrev, true],
    [`Utilidad / Pérdida del Ejercicio ${year}`, 16, 0, p.utilidadCur, 0, p.utilidadCur, false],
    [`Saldos al 31 de diciembre de ${year}`, '', p.capitalCur, p.acumFinalCur, p.reservaCur, p.totalCur, true],
  ];
  for (const [label, nota, cap, acum, res, tot, isBold] of patRows) {
    const row = ws3.addRow([label, nota, cap, acum, res, tot]);
    styleNumRow(row, [3, 4, 5, 6], isBold);
  }
  addFooter(ws3);
  ws3.columns = [{ width: 38 }, { width: 8 }, { width: 18 }, { width: 22 }, { width: 16 }, { width: 18 }];

  // 4. ESTADO DE FLUJO DE EFECTIVO
  const ws4 = wb.addWorksheet('Flujo de Efectivo');
  addHeader(ws4, company.name, 'ESTADO DE FLUJO DE EFECTIVO', periodLabel);
  const h4 = ws4.addRow(['CONCEPTO', 'NOTAS', `${year}-12-31`]);
  styleNumRow(h4, [], true);

  const flujoRows = [
    ['Actividades operacionales', '', '', true],
    ['Resultado Neto del Ejercicio', 16, f.utilidadNetaCur, false],
    ['Depreciación y Amortizaciones', 14, f.depAmortCur, false],
    ['Variación en Tributos por compensar', 4, f.varTributos, false],
    ['Variación en Cuentas por Cobrar e Inventarios', '', f.varRealizable, false],
    ['Variación en Obligaciones Tributarias por pagar', 7, f.varObligTrib, false],
    ['Variación en Documentos y Cuentas por Pagar', 8, f.varCxp, false],
    ['Efectivo proveniente (utilizado) en actividades operacionales', '', f.flujoOperativoCur, true],
    ['Actividades de inversión (Propiedad, Planta y Equipos)', 6, f.flujoInversionCur, false],
    ['Actividades de financiamiento', '', f.flujoFinanciamientoCur, false],
    ['Variación neta del efectivo', '', f.variacionEfectivoCur, true],
    ['Efectivo al inicio del período', '', f.efectivoInicioCur, false],
    ['Efectivo al final del período', 5, f.efectivoFinalCur, true],
  ];
  for (const [label, nota, val, isBold] of flujoRows) {
    const row = ws4.addRow([label, nota, val]);
    styleNumRow(row, [3], isBold);
  }
  addFooter(ws4);
  ws4.columns = [{ width: 48 }, { width: 10 }, { width: 20 }];

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Estados_Financieros_VEN_NIF_${company.rif}_${year}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
