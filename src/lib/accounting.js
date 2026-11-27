import { prisma } from './prisma';
import { DEFAULT_CHART_OF_ACCOUNTS } from './chart-of-accounts';

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

/**
 * Crea el Plan de Cuentas estándar para una empresa recién creada.
 */
export async function seedCompanyChartOfAccounts(companyId) {
  const existing = await prisma.account.count({ where: { companyId } });
  if (existing > 0) return;

  await prisma.account.createMany({
    data: DEFAULT_CHART_OF_ACCOUNTS.map((acc) => ({
      companyId,
      code: acc.code,
      name: acc.name,
      level: acc.level,
      type: acc.type,
      normalBalance: acc.normalBalance,
      isDetail: acc.isDetail,
      systemTag: acc.systemTag ?? null,
    })),
  });
}

/**
 * Obtiene el siguiente número de comprobante secuencial para una empresa/mes.
 */
export async function getNextEntryNumber(companyId, prefix = 'COMP') {
  const count = await prisma.journalEntry.count({ where: { companyId } });
  return `${prefix}-${String(count + 1).padStart(5, '0')}`;
}

/**
 * Genera el Asiento Contable automático en el Libro Diario a partir de una Compra.
 * Regla contable:
 * - FACTURA / NOTA_DEBITO:
 *   DEBE: Cuenta de Gasto/Costo (Base + Exento) + IVA Crédito Fiscal (taxAmount)
 *   HABER: Cuenta de Pago (Caja/Banco/CxP) por (Total - ivaRetained) [+ IVA Retención por Pagar si aplica]
 * - NOTA_CREDITO: se invierten Debe y Haber.
 */
export async function createJournalForPurchase(purchase) {
  const accounts = await prisma.account.findMany({
    where: { companyId: purchase.companyId, isDetail: true },
  });

  const findByTag = (tag) => accounts.find((a) => a.systemTag === tag);

  const expenseAcc =
    accounts.find((a) => a.id === purchase.expenseAccountId) ||
    findByTag('COMPRAS') ||
    findByTag('GASTO_DEFAULT');
  const paymentAcc =
    accounts.find((a) => a.id === purchase.paymentAccountId) ||
    findByTag('BANCO') ||
    findByTag('CAJA');
  const ivaCreditAcc = findByTag('IVA_CREDITO');
  const ivaRetPayableAcc = findByTag('IVA_RET_PAGAR');

  if (!expenseAcc || !paymentAcc) return null;

  const isCreditNote = purchase.documentType === 'NOTA_CREDITO';
  const subtotal = round2(purchase.exemptAmount + purchase.taxableBase);
  const tax = round2(purchase.taxAmount);
  const retained = round2(purchase.ivaRetained || 0);
  const netPayable = round2(purchase.totalAmount - retained);

  const lines = [];

  if (!isCreditNote) {
    if (subtotal > 0) {
      lines.push({
        accountId: expenseAcc.id,
        description: `Compra ${purchase.documentType} ${purchase.documentNumber} - ${purchase.supplierName}`,
        debit: subtotal,
        credit: 0,
      });
    }
    if (tax > 0 && ivaCreditAcc) {
      lines.push({
        accountId: ivaCreditAcc.id,
        description: `IVA Crédito Fiscal Fac. ${purchase.documentNumber}`,
        debit: tax,
        credit: 0,
      });
    }
    if (retained > 0 && ivaRetPayableAcc) {
      lines.push({
        accountId: ivaRetPayableAcc.id,
        description: `Retención IVA Comprob. ${purchase.retentionVoucher || ''}`,
        debit: 0,
        credit: retained,
      });
    }
    if (netPayable > 0) {
      lines.push({
        accountId: paymentAcc.id,
        description: `Pago / CxP ${purchase.supplierName} Fac. ${purchase.documentNumber}`,
        debit: 0,
        credit: netPayable,
      });
    }
  } else {
    if (netPayable > 0) {
      lines.push({
        accountId: paymentAcc.id,
        description: `Nota de Crédito ${purchase.documentNumber} - ${purchase.supplierName}`,
        debit: netPayable,
        credit: 0,
      });
    }
    if (subtotal > 0) {
      lines.push({
        accountId: expenseAcc.id,
        description: `Reverso Compra NC ${purchase.documentNumber}`,
        debit: 0,
        credit: subtotal,
      });
    }
    if (tax > 0 && ivaCreditAcc) {
      lines.push({
        accountId: ivaCreditAcc.id,
        description: `Reverso IVA Crédito Fiscal NC ${purchase.documentNumber}`,
        debit: 0,
        credit: tax,
      });
    }
  }

  const totalDebit = round2(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = round2(lines.reduce((s, l) => s + l.credit, 0));

  const entryNumber = await getNextEntryNumber(purchase.companyId, 'COMP');

  const journal = await prisma.journalEntry.create({
    data: {
      companyId: purchase.companyId,
      entryNumber,
      date: purchase.date,
      periodYear: purchase.periodYear,
      periodMonth: purchase.periodMonth,
      description: `Registro Compra ${purchase.documentType} #${purchase.documentNumber} (${purchase.supplierName})`,
      sourceType: 'COMPRA',
      isBalanced: Math.abs(totalDebit - totalCredit) < 0.01,
      lines: { create: lines },
    },
  });

  await prisma.purchaseBookEntry.update({
    where: { id: purchase.id },
    data: { journalEntryId: journal.id },
  });

  return journal;
}

/**
 * Genera el Asiento Contable automático en el Libro Diario a partir de una Venta.
 * Regla contable:
 * - FACTURA / NOTA_DEBITO / REPORTE_Z:
 *   DEBE: Cuenta de Cobro (Caja/Banco/CxC) por (Total - ivaRetained) + IVA Retenido por Cobrar (ivaRetained)
 *   HABER: Cuenta de Ingreso/Ventas (Base + Exento) + IVA Débito Fiscal (taxAmount)
 * - NOTA_CREDITO: se invierten Debe y Haber.
 */
export async function createJournalForSale(sale) {
  const accounts = await prisma.account.findMany({
    where: { companyId: sale.companyId, isDetail: true },
  });

  const findByTag = (tag) => accounts.find((a) => a.systemTag === tag);

  const incomeAcc =
    accounts.find((a) => a.id === sale.incomeAccountId) || findByTag('VENTAS');
  const collectionAcc =
    accounts.find((a) => a.id === sale.collectionAccountId) ||
    findByTag('BANCO') ||
    findByTag('CAJA');
  const ivaDebitAcc = findByTag('IVA_DEBITO');
  const ivaRetReceivableAcc = findByTag('IVA_RET_COBRAR');

  if (!incomeAcc || !collectionAcc) return null;

  const isCreditNote = sale.documentType === 'NOTA_CREDITO';
  const subtotal = round2(sale.exemptAmount + sale.taxableBase);
  const tax = round2(sale.taxAmount);
  const retained = round2(sale.ivaRetained || 0);
  const netReceivable = round2(sale.totalAmount - retained);

  const lines = [];

  if (!isCreditNote) {
    if (netReceivable > 0) {
      lines.push({
        accountId: collectionAcc.id,
        description: `Cobro / CxC ${sale.clientName} Doc. ${sale.documentNumber}`,
        debit: netReceivable,
        credit: 0,
      });
    }
    if (retained > 0 && ivaRetReceivableAcc) {
      lines.push({
        accountId: ivaRetReceivableAcc.id,
        description: `IVA Retenido por Cliente Comprob. ${sale.retentionVoucher || ''}`,
        debit: retained,
        credit: 0,
      });
    }
    if (subtotal > 0) {
      lines.push({
        accountId: incomeAcc.id,
        description: `Venta ${sale.documentType} ${sale.documentNumber} - ${sale.clientName}`,
        debit: 0,
        credit: subtotal,
      });
    }
    if (tax > 0 && ivaDebitAcc) {
      lines.push({
        accountId: ivaDebitAcc.id,
        description: `IVA Débito Fiscal Doc. ${sale.documentNumber}`,
        debit: 0,
        credit: tax,
      });
    }
  } else {
    if (subtotal > 0) {
      lines.push({
        accountId: incomeAcc.id,
        description: `Devolución Venta NC ${sale.documentNumber}`,
        debit: subtotal,
        credit: 0,
      });
    }
    if (tax > 0 && ivaDebitAcc) {
      lines.push({
        accountId: ivaDebitAcc.id,
        description: `Reverso IVA Débito Fiscal NC ${sale.documentNumber}`,
        debit: tax,
        credit: 0,
      });
    }
    if (netReceivable > 0) {
      lines.push({
        accountId: collectionAcc.id,
        description: `Nota de Crédito Venta ${sale.documentNumber} - ${sale.clientName}`,
        debit: 0,
        credit: netReceivable,
      });
    }
  }

  const totalDebit = round2(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = round2(lines.reduce((s, l) => s + l.credit, 0));

  const entryNumber = await getNextEntryNumber(sale.companyId, 'VENT');

  const journal = await prisma.journalEntry.create({
    data: {
      companyId: sale.companyId,
      entryNumber,
      date: sale.date,
      periodYear: sale.periodYear,
      periodMonth: sale.periodMonth,
      description: `Registro Venta ${sale.documentType} #${sale.documentNumber} (${sale.clientName})`,
      sourceType: 'VENTA',
      isBalanced: Math.abs(totalDebit - totalCredit) < 0.01,
      lines: { create: lines },
    },
  });

  await prisma.salesBookEntry.update({
    where: { id: sale.id },
    data: { journalEntryId: journal.id },
  });

  return journal;
}

