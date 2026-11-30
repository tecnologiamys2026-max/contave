import ExcelJS from 'exceljs';
import { getMonthName } from '@/components/Formatters';

function r2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

function isoDate(d) {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toISOString().slice(0, 10);
}

/**
 * Calcula los totales del resumen fiscal SENIAT (Compras + Ventas) para el pie de ambos libros.
 */
export function computeSeniatSummary(purchases = [], sales = []) {
  const purchaseSummary = {
    exempt: 0,
    impGeneralBase: 0,
    impGeneralTax: 0,
    nacGeneralBase: 0,
    nacGeneralTax: 0,
    nacAdditionalBase: 0,
    nacAdditionalTax: 0,
    nacReducedBase: 0,
    nacReducedTax: 0,
    retained: 0,
  };

  for (const e of purchases) {
    const sign = e.documentType === 'NOTA_CREDITO' ? -1 : 1;
    purchaseSummary.exempt = r2(purchaseSummary.exempt + sign * (e.exemptAmount || 0));
    purchaseSummary.retained = r2(purchaseSummary.retained + sign * (e.ivaRetained || 0));

    const rate = Number(e.taxRate || 0);
    const base = sign * Number(e.taxableBase || 0);
    const tax = sign * Number(e.taxAmount || 0);

    if (e.isImport) {
      purchaseSummary.impGeneralBase = r2(purchaseSummary.impGeneralBase + base);
      purchaseSummary.impGeneralTax = r2(purchaseSummary.impGeneralTax + tax);
    } else if (Math.abs(rate - 0.08) < 0.005) {
      purchaseSummary.nacReducedBase = r2(purchaseSummary.nacReducedBase + base);
      purchaseSummary.nacReducedTax = r2(purchaseSummary.nacReducedTax + tax);
    } else if (rate > 0.17) {
      purchaseSummary.nacAdditionalBase = r2(purchaseSummary.nacAdditionalBase + base);
      purchaseSummary.nacAdditionalTax = r2(purchaseSummary.nacAdditionalTax + tax);
    } else {
      purchaseSummary.nacGeneralBase = r2(purchaseSummary.nacGeneralBase + base);
      purchaseSummary.nacGeneralTax = r2(purchaseSummary.nacGeneralTax + tax);
    }
  }

  purchaseSummary.totalBase = r2(
    purchaseSummary.exempt +
      purchaseSummary.impGeneralBase +
      purchaseSummary.nacGeneralBase +
      purchaseSummary.nacAdditionalBase +
      purchaseSummary.nacReducedBase
  );
  purchaseSummary.totalTax = r2(
    purchaseSummary.impGeneralTax +
      purchaseSummary.nacGeneralTax +
      purchaseSummary.nacAdditionalTax +
      purchaseSummary.nacReducedTax
  );

  const salesSummary = {
    contribBase: 0,
    contribTax: 0,
    contribRetained: 0,
    noContribBase: 0,
    noContribTax: 0,
    noContribRetained: 0,
    exemptInternal: 0,
    exportBase: 0,
    generalBase: 0,
    generalTax: 0,
    reducedBase: 0,
    reducedTax: 0,
    additionalBase: 0,
    additionalTax: 0,
    totalRetained: 0,
  };

  for (const e of sales) {
    const sign = e.documentType === 'NOTA_CREDITO' ? -1 : 1;
    const base = sign * Number(e.taxableBase || 0);
    const tax = sign * Number(e.taxAmount || 0);
    const exempt = sign * Number(e.exemptAmount || 0);
    const retained = sign * Number(e.ivaRetained || 0);
    const rate = Number(e.taxRate || 0);

    salesSummary.totalRetained = r2(salesSummary.totalRetained + retained);

    if (e.isTaxpayer) {
      salesSummary.contribBase = r2(salesSummary.contribBase + base);
      salesSummary.contribTax = r2(salesSummary.contribTax + tax);
      salesSummary.contribRetained = r2(salesSummary.contribRetained + retained);
    } else {
      salesSummary.noContribBase = r2(salesSummary.noContribBase + base);
      salesSummary.noContribTax = r2(salesSummary.noContribTax + tax);
      salesSummary.noContribRetained = r2(salesSummary.noContribRetained + retained);
    }

    if (e.isExport) {
      salesSummary.exportBase = r2(salesSummary.exportBase + base + exempt);
    } else {
      salesSummary.exemptInternal = r2(salesSummary.exemptInternal + exempt);
      if (Math.abs(rate - 0.08) < 0.005) {
        salesSummary.reducedBase = r2(salesSummary.reducedBase + base);
        salesSummary.reducedTax = r2(salesSummary.reducedTax + tax);
      } else if (rate > 0.17) {
        salesSummary.additionalBase = r2(salesSummary.additionalBase + base);
        salesSummary.additionalTax = r2(salesSummary.additionalTax + tax);
      } else {
        salesSummary.generalBase = r2(salesSummary.generalBase + base);
        salesSummary.generalTax = r2(salesSummary.generalTax + tax);
      }
    }
  }

  salesSummary.totalBase = r2(
    salesSummary.exemptInternal +
      salesSummary.exportBase +
      salesSummary.generalBase +
      salesSummary.reducedBase +
      salesSummary.additionalBase
  );
  salesSummary.totalTax = r2(
    salesSummary.generalTax + salesSummary.reducedTax + salesSummary.additionalTax
  );

  return { purchaseSummary, salesSummary };
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function styleHeaderCell(cell, bg = 'FFE2E8F0') {
  cell.font = { bold: true, size: 9, name: 'Calibri' };
  cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
  cell.border = {
    top: { style: 'thin' },
    left: { style: 'thin' },
    bottom: { style: 'thin' },
    right: { style: 'thin' },
  };
}

function applyBorders(row, fromCol, toCol, numFormatCols = []) {
  for (let c = fromCol; c <= toCol; c++) {
    const cell = row.getCell(c);
    cell.font = { size: 9, name: 'Calibri', ...(cell.font || {}) };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };
    if (numFormatCols.includes(c)) {
      cell.numFmt = '#,##0.00';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    }
  }
}

/**
 * Exporta Libro de Compras SENIAT en formato Excel (.xlsx) idéntico al modelo de la contadora.
 */
export async function exportPurchaseBookExcel({ company, year, month, entries, sales = [] }) {
  const wb = new ExcelJS.Workbook();
  const monthName = getMonthName(month).toUpperCase();
  const ws = wb.addWorksheet(`COMPRAS ${monthName}`);
  const { purchaseSummary, salesSummary } = computeSeniatSummary(entries, sales);

  ws.addRow([company.name.toUpperCase()]);
  ws.addRow([`RIF Nº ${company.rif}`]);
  ws.addRow([`LIBRO DE COMPRAS CORRESPONDIENTE AL MES DE ${monthName} ${year}`]);
  ws.addRow([]);

  for (let r = 1; r <= 3; r++) {
    ws.getRow(r).getCell(1).font = { bold: true, size: 11, name: 'Calibri' };
  }

  // Fila 5: Cabeceras agrupadas
  const r5 = ws.addRow([
    'IDENTIFICACION DE LA FACTURA', '', '', '', '', '', '',
    'TOTAL COMPRAS INCLUYE IVA',
    'COMPRAS EXENTAS O NO SUJETAS',
    'COMPRAS NACIONALES', '', '',
    'COMPRAS DE IMPORTACION', '', '',
    'RETENCIONES', '', '',
  ]);
  const r6 = ws.addRow([
    'FECHA',
    'Nº DOCUMENTO',
    'Nº CONTROL / MAQUINA FISCAL',
    'TIPO DOCUMENTO',
    'FACTURA AFECTADA',
    'NOMBRE O RAZON SOCIAL DEL PROVEEDOR',
    'RIF',
    '',
    '',
    'BASE',
    'ALICUOTA %',
    'IMPUESTO',
    'BASE',
    'ALICUOTA %',
    'IMPUESTO',
    'IVA RETENCION',
    'Nº COMPROBANTE',
    'FECHA COMPROBANTE',
  ]);

  ws.mergeCells('A5:G5');
  ws.mergeCells('H5:H6');
  ws.mergeCells('I5:I6');
  ws.mergeCells('J5:L5');
  ws.mergeCells('M5:O5');
  ws.mergeCells('P5:R5');

  for (let c = 1; c <= 18; c++) {
    styleHeaderCell(r5.getCell(c), 'FFD9E1F2');
    styleHeaderCell(r6.getCell(c), 'FFEDF2F7');
  }

  let totTotal = 0;
  let totExempt = 0;
  let totNacBase = 0;
  let totNacTax = 0;
  let totImpBase = 0;
  let totImpTax = 0;
  let totRet = 0;

  for (const e of entries) {
    const sign = e.documentType === 'NOTA_CREDITO' ? -1 : 1;
    const total = r2(sign * e.totalAmount);
    const exempt = r2(sign * e.exemptAmount);
    const nacBase = !e.isImport ? r2(sign * e.taxableBase) : 0;
    const nacTax = !e.isImport ? r2(sign * e.taxAmount) : 0;
    const impBase = e.isImport ? r2(sign * e.taxableBase) : 0;
    const impTax = e.isImport ? r2(sign * e.taxAmount) : 0;
    const ret = r2(sign * (e.ivaRetained || 0));

    totTotal = r2(totTotal + total);
    totExempt = r2(totExempt + exempt);
    totNacBase = r2(totNacBase + nacBase);
    totNacTax = r2(totNacTax + nacTax);
    totImpBase = r2(totImpBase + impBase);
    totImpTax = r2(totImpTax + impTax);
    totRet = r2(totRet + ret);

    const row = ws.addRow([
      isoDate(e.date),
      e.documentNumber,
      e.controlNumber || '',
      e.documentType,
      e.affectedInvoice || '',
      e.supplierName,
      e.supplierRif,
      total,
      exempt,
      nacBase,
      !e.isImport ? Number(e.taxRate || 0) : 0,
      nacTax,
      impBase,
      e.isImport ? Number(e.taxRate || 0) : 0,
      impTax,
      ret,
      e.retentionVoucher || '',
      isoDate(e.retentionDate),
    ]);
    applyBorders(row, 1, 18, [8, 9, 10, 12, 13, 15, 16]);
    row.getCell(11).numFmt = '0%';
    row.getCell(14).numFmt = '0%';
  }

  const totRow = ws.addRow([
    `TOTAL COMPRAS ${monthName} ${year}`, '', '', '', '', '', '',
    totTotal, totExempt, totNacBase, '', totNacTax, totImpBase, '', totImpTax, totRet, '', '',
  ]);
  ws.mergeCells(`A${totRow.number}:G${totRow.number}`);
  applyBorders(totRow, 1, 18, [8, 9, 10, 12, 13, 15, 16]);
  for (let c = 1; c <= 18; c++) {
    totRow.getCell(c).font = { bold: true, size: 9, name: 'Calibri' };
    totRow.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  }

  ws.addRow([]);
  // Bloques de resumen SENIAT al pie
  const addSummaryBlock = (title, colHeaders, rowsData) => {
    const hdr = ws.addRow(['', '', '', '', '', title, ...colHeaders]);
    for (let c = 6; c <= 9; c++) styleHeaderCell(hdr.getCell(c), 'FFE2E8F0');
    for (const rData of rowsData) {
      const r = ws.addRow(['', '', '', '', '', ...rData]);
      applyBorders(r, 6, 9, [7, 8, 9]);
    }
    ws.addRow([]);
  };

  addSummaryBlock('RESUMEN COMPRAS', ['BASE IMPONIBLE', 'CREDITO FISCAL', 'RETENCIONES'], [
    ['Compras Exentas y no Sujetas Sin Derecho a Crédito Fiscal', purchaseSummary.exempt, 0, 0],
    ['Importación Gravadas por Alícuota General', purchaseSummary.impGeneralBase, purchaseSummary.impGeneralTax, 0],
    ['Compras Internas Gravadas solo por Alícuota General', purchaseSummary.nacGeneralBase, purchaseSummary.nacGeneralTax, 0],
    ['Compras Afectadas Alícuota General mas Adicional', purchaseSummary.nacAdditionalBase, purchaseSummary.nacAdditionalTax, 0],
    ['Compras Internas Gravadas por Alícuota Reducida', purchaseSummary.nacReducedBase, purchaseSummary.nacReducedTax, 0],
    ['Total Compras', purchaseSummary.totalBase, purchaseSummary.totalTax, purchaseSummary.retained],
  ]);

  addSummaryBlock('DISCRIMINACION VENTAS', ['BASE IMPONIBLE', 'DEBITO FISCAL', 'RETENCIONES'], [
    ['Ventas Gravadas Alícuota General Contribuyente', salesSummary.contribBase, salesSummary.contribTax, salesSummary.contribRetained],
    ['Ventas Gravadas Alícuota General no Contribuyente', salesSummary.noContribBase, salesSummary.noContribTax, salesSummary.noContribRetained],
    ['Total Ventas General', r2(salesSummary.contribBase + salesSummary.noContribBase), r2(salesSummary.contribTax + salesSummary.noContribTax), salesSummary.totalRetained],
  ]);

  addSummaryBlock('RESUMEN VENTAS', ['BASE IMPONIBLE', 'DEBITO FISCAL', 'RETENCIONES'], [
    ['Ventas Internas no Gravadas', salesSummary.exemptInternal, 0, 0],
    ['Ventas por Exportación', salesSummary.exportBase, 0, 0],
    ['Ventas Gravadas Alícuota General', salesSummary.generalBase, salesSummary.generalTax, 0],
    ['Ventas Gravadas Alícuota Reducida', salesSummary.reducedBase, salesSummary.reducedTax, 0],
    ['Ventas Gravadas Alícuota General mas Adicional', salesSummary.additionalBase, salesSummary.additionalTax, 0],
    ['Total Ventas General', salesSummary.totalBase, salesSummary.totalTax, salesSummary.totalRetained],
  ]);

  ws.columns.forEach((col, i) => {
    col.width = i === 5 ? 48 : i === 0 || i === 6 ? 15 : 14;
  });

  const buffer = await wb.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `Libro_Compras_SENIAT_${company.rif}_${monthName}_${year}.xlsx`
  );
}

/**
 * Exporta Libro de Ventas SENIAT en formato Excel (.xlsx) idéntico al modelo de la contadora.
 */
export async function exportSalesBookExcel({ company, year, month, entries, purchases = [] }) {
  const wb = new ExcelJS.Workbook();
  const monthName = getMonthName(month).toUpperCase();
  const ws = wb.addWorksheet(`VENTAS ${monthName}`);
  const { purchaseSummary, salesSummary } = computeSeniatSummary(purchases, entries);

  ws.addRow([company.name.toUpperCase()]);
  ws.addRow([`RIF Nº ${company.rif}`]);
  ws.addRow([`VENTAS CORRESPONDIENTE AL MES DE ${monthName} ${year}`]);
  ws.addRow([]);

  for (let r = 1; r <= 3; r++) {
    ws.getRow(r).getCell(1).font = { bold: true, size: 11, name: 'Calibri' };
  }

  const r5 = ws.addRow([
    'FECHA',
    'RIF',
    'NOMBRE O RAZON SOCIAL',
    'TIPO DE DOCUMENTO',
    'Nº FACTURA',
    'Nº CONTROL/ MAQUINA FISCAL',
    'REPORTE Z Nº',
    'Nº FACTURA AFECTADA',
    'TOTAL VENTAS INCLUYE IVA',
    'ALICUOTA',
    'EXPORTACION',
    'A CONTRIBUYENTE', '', '',
    'A NO CONTRIBUYENTE', '', '',
    'RETENCIONES', '', '',
  ]);
  const r6 = ws.addRow([
    '', '', '', '', '', '', '', '', '', '', '',
    'VENTAS EXENTAS', 'BASE IMPONIBLE', 'IVA',
    'VENTAS EXENTAS', 'BASE IMPONIBLE', 'IVA',
    'IVA RETENIDO', 'Nº COMPROBANTE', 'FECHA RETENCION',
  ]);

  for (let c = 1; c <= 11; c++) {
    const colLetter = ws.getColumn(c).letter;
    ws.mergeCells(`${colLetter}5:${colLetter}6`);
  }
  ws.mergeCells('L5:N5');
  ws.mergeCells('O5:Q5');
  ws.mergeCells('R5:T5');

  for (let c = 1; c <= 20; c++) {
    styleHeaderCell(r5.getCell(c), 'FFD9E1F2');
    styleHeaderCell(r6.getCell(c), 'FFEDF2F7');
  }

  let totTotal = 0;
  let totExport = 0;
  let totConEx = 0;
  let totConBase = 0;
  let totConIva = 0;
  let totNoConEx = 0;
  let totNoConBase = 0;
  let totNoConIva = 0;
  let totRet = 0;

  for (const e of entries) {
    const sign = e.documentType === 'NOTA_CREDITO' ? -1 : 1;
    const total = r2(sign * e.totalAmount);
    const exp = e.isExport ? r2(sign * (e.taxableBase + e.exemptAmount)) : 0;
    const conEx = e.isTaxpayer && !e.isExport ? r2(sign * e.exemptAmount) : 0;
    const conBase = e.isTaxpayer && !e.isExport ? r2(sign * e.taxableBase) : 0;
    const conIva = e.isTaxpayer && !e.isExport ? r2(sign * e.taxAmount) : 0;
    const noConEx = !e.isTaxpayer && !e.isExport ? r2(sign * e.exemptAmount) : 0;
    const noConBase = !e.isTaxpayer && !e.isExport ? r2(sign * e.taxableBase) : 0;
    const noConIva = !e.isTaxpayer && !e.isExport ? r2(sign * e.taxAmount) : 0;
    const ret = r2(sign * (e.ivaRetained || 0));

    totTotal = r2(totTotal + total);
    totExport = r2(totExport + exp);
    totConEx = r2(totConEx + conEx);
    totConBase = r2(totConBase + conBase);
    totConIva = r2(totConIva + conIva);
    totNoConEx = r2(totNoConEx + noConEx);
    totNoConBase = r2(totNoConBase + noConBase);
    totNoConIva = r2(totNoConIva + noConIva);
    totRet = r2(totRet + ret);

    const row = ws.addRow([
      isoDate(e.date),
      e.clientRif || '',
      e.clientName,
      e.documentType,
      e.documentNumber,
      e.controlNumber || '',
      e.reportZNumber || '',
      e.affectedInvoice || '',
      total,
      e.isExport ? 0 : Number(e.taxRate || 0),
      exp,
      conEx,
      conBase,
      conIva,
      noConEx,
      noConBase,
      noConIva,
      ret,
      e.retentionVoucher || '',
      isoDate(e.retentionDate),
    ]);
    applyBorders(row, 1, 20, [9, 11, 12, 13, 14, 15, 16, 17, 18]);
    row.getCell(10).numFmt = '0%';
  }

  const totRow = ws.addRow([
    `TOTAL VENTAS MES DE ${monthName} ${year}`, '', '', '', '', '', '', '',
    totTotal, '', totExport, totConEx, totConBase, totConIva, totNoConEx, totNoConBase, totNoConIva, totRet, '', '',
  ]);
  ws.mergeCells(`A${totRow.number}:H${totRow.number}`);
  applyBorders(totRow, 1, 20, [9, 11, 12, 13, 14, 15, 16, 17, 18]);
  for (let c = 1; c <= 20; c++) {
    totRow.getCell(c).font = { bold: true, size: 9, name: 'Calibri' };
    totRow.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  }

  ws.addRow([]);
  const addSummaryBlock = (title, colHeaders, rowsData) => {
    const hdr = ws.addRow(['', '', title, ...colHeaders]);
    for (let c = 3; c <= 6; c++) styleHeaderCell(hdr.getCell(c), 'FFE2E8F0');
    for (const rData of rowsData) {
      const r = ws.addRow(['', '', ...rData]);
      applyBorders(r, 3, 6, [4, 5, 6]);
    }
    ws.addRow([]);
  };

  addSummaryBlock('DISCRIMINACION VENTAS', ['BASE IMPONIBLE', 'DEBITO FISCAL', 'RETENCIONES'], [
    ['Ventas Gravadas Alícuota General Contribuyente', salesSummary.contribBase, salesSummary.contribTax, salesSummary.contribRetained],
    ['Ventas Gravadas Alícuota General no Contribuyente', salesSummary.noContribBase, salesSummary.noContribTax, salesSummary.noContribRetained],
    ['Total Ventas General', r2(salesSummary.contribBase + salesSummary.noContribBase), r2(salesSummary.contribTax + salesSummary.noContribTax), salesSummary.totalRetained],
  ]);

  addSummaryBlock('RESUMEN VENTAS', ['BASE IMPONIBLE', 'DEBITO FISCAL', 'RETENCIONES'], [
    ['Ventas Internas no Gravadas', salesSummary.exemptInternal, 0, 0],
    ['Ventas por Exportación', salesSummary.exportBase, 0, 0],
    ['Ventas Gravadas Alícuota General', salesSummary.generalBase, salesSummary.generalTax, 0],
    ['Ventas Gravadas Alícuota Reducida', salesSummary.reducedBase, salesSummary.reducedTax, 0],
    ['Ventas Gravadas Alícuota General mas Adicional', salesSummary.additionalBase, salesSummary.additionalTax, 0],
    ['Total Ventas General', salesSummary.totalBase, salesSummary.totalTax, salesSummary.totalRetained],
  ]);

  addSummaryBlock('RESUMEN COMPRAS', ['BASE IMPONIBLE', 'CREDITO FISCAL', 'RETENCIONES'], [
    ['Compras Exentas y no Sujetas Sin Derecho a Crédito Fiscal', purchaseSummary.exempt, 0, 0],
    ['Importación Gravadas por Alícuota General', purchaseSummary.impGeneralBase, purchaseSummary.impGeneralTax, 0],
    ['Compras Internas Gravadas solo por Alícuota General', purchaseSummary.nacGeneralBase, purchaseSummary.nacGeneralTax, 0],
    ['Compras Afectadas Alícuota General mas Adicional', purchaseSummary.nacAdditionalBase, purchaseSummary.nacAdditionalTax, 0],
    ['Compras Internas Gravadas por Alícuota Reducida', purchaseSummary.nacReducedBase, purchaseSummary.nacReducedTax, 0],
    ['Total Compras', purchaseSummary.totalBase, purchaseSummary.totalTax, purchaseSummary.retained],
  ]);

  ws.columns.forEach((col, i) => {
    col.width = i === 2 ? 48 : i === 0 || i === 1 ? 15 : 13;
  });

  const buffer = await wb.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `Libro_Ventas_SENIAT_${company.rif}_${monthName}_${year}.xlsx`
  );
}
