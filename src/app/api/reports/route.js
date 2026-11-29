import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { round2 } from '@/lib/accounting';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const companyId = Number(searchParams.get('companyId'));
    const year = Number(searchParams.get('year'));
    const month = Number(searchParams.get('month'));

    if (!companyId) {
      return NextResponse.json({ error: 'companyId requerido' }, { status: 400 });
    }

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    const accounts = await prisma.account.findMany({
      where: { companyId },
      orderBy: { code: 'asc' },
    });

    const journalWhere = { companyId };
    if (year) journalWhere.periodYear = year;
    if (month) journalWhere.periodMonth = month;

    const prevYear = year ? year - 1 : null;
    const prevJournalWhere = prevYear ? { companyId, periodYear: prevYear } : null;
    if (prevJournalWhere && month) prevJournalWhere.periodMonth = month;

    const [journalEntries, prevJournalEntries] = await Promise.all([
      prisma.journalEntry.findMany({
        where: journalWhere,
        include: { lines: { include: { account: true } } },
        orderBy: [{ date: 'asc' }, { id: 'asc' }],
      }),
      prevJournalWhere
        ? prisma.journalEntry.findMany({
            where: prevJournalWhere,
            include: { lines: { include: { account: true } } },
          })
        : Promise.resolve([]),
    ]);

    const prevMap = new Map();
    for (const acc of accounts) {
      prevMap.set(acc.id, { totalDebit: 0, totalCredit: 0 });
    }
    for (const entry of prevJournalEntries) {
      for (const line of entry.lines) {
        const pNode = prevMap.get(line.accountId);
        if (!pNode) continue;
        pNode.totalDebit = round2(pNode.totalDebit + line.debit);
        pNode.totalCredit = round2(pNode.totalCredit + line.credit);
      }
    }

    // 1. Mayor Analítico & Balance de Comprobación por cuenta
    const accountMap = new Map();
    for (const acc of accounts) {
      const prev = prevMap.get(acc.id) || { totalDebit: 0, totalCredit: 0 };
      const prevBalance =
        acc.normalBalance === 'DEUDOR'
          ? round2(prev.totalDebit - prev.totalCredit)
          : round2(prev.totalCredit - prev.totalDebit);
      accountMap.set(acc.id, {
        ...acc,
        totalDebit: 0,
        totalCredit: 0,
        balance: 0,
        prevDebit: prev.totalDebit,
        prevCredit: prev.totalCredit,
        prevBalance,
        movements: [],
      });
    }

    for (const entry of journalEntries) {
      for (const line of entry.lines) {
        const node = accountMap.get(line.accountId);
        if (!node) continue;
        node.totalDebit = round2(node.totalDebit + line.debit);
        node.totalCredit = round2(node.totalCredit + line.credit);
        const runningBalance =
          node.normalBalance === 'DEUDOR'
            ? round2(node.totalDebit - node.totalCredit)
            : round2(node.totalCredit - node.totalDebit);
        node.balance = runningBalance;
        node.movements.push({
          date: entry.date,
          entryNumber: entry.entryNumber,
          sourceType: entry.sourceType,
          description: line.description || entry.description,
          debit: line.debit,
          credit: line.credit,
          runningBalance,
        });
      }
    }

    const activeDetailAccounts = Array.from(accountMap.values()).filter(
      (a) =>
        a.isDetail &&
        (a.totalDebit > 0 || a.totalCredit > 0 || a.prevDebit > 0 || a.prevCredit > 0)
    );

    // Sumas del Balance de Comprobación
    const trialBalanceTotals = activeDetailAccounts.reduce(
      (acc, item) => {
        const debitSaldo =
          item.totalDebit > item.totalCredit ? round2(item.totalDebit - item.totalCredit) : 0;
        const creditSaldo =
          item.totalCredit > item.totalDebit ? round2(item.totalCredit - item.totalDebit) : 0;
        return {
          totalDebit: round2(acc.totalDebit + item.totalDebit),
          totalCredit: round2(acc.totalCredit + item.totalCredit),
          debitSaldo: round2(acc.debitSaldo + debitSaldo),
          creditSaldo: round2(acc.creditSaldo + creditSaldo),
        };
      },
      { totalDebit: 0, totalCredit: 0, debitSaldo: 0, creditSaldo: 0 }
    );

    // 2. Estado de Resultados
    const ingresos = activeDetailAccounts.filter((a) => a.type === 'INGRESO');
    const costos = activeDetailAccounts.filter((a) => a.type === 'COSTO');
    const gastos = activeDetailAccounts.filter((a) => a.type === 'GASTO');

    const totalIngresos = round2(
      ingresos.reduce((s, a) => s + (a.totalCredit - a.totalDebit), 0)
    );
    const totalCostos = round2(
      costos.reduce((s, a) => s + (a.totalDebit - a.totalCredit), 0)
    );
    const totalGastos = round2(
      gastos.reduce((s, a) => s + (a.totalDebit - a.totalCredit), 0)
    );
    const utilidadBruta = round2(totalIngresos - totalCostos);
    const utilidadNeta = round2(utilidadBruta - totalGastos);

    const prevTotalIngresos = round2(
      ingresos.reduce((s, a) => s + (a.prevCredit - a.prevDebit), 0)
    );
    const prevTotalCostos = round2(
      costos.reduce((s, a) => s + (a.prevDebit - a.prevCredit), 0)
    );
    const prevTotalGastos = round2(
      gastos.reduce((s, a) => s + (a.prevDebit - a.prevCredit), 0)
    );
    const prevUtilidadBruta = round2(prevTotalIngresos - prevTotalCostos);
    const prevUtilidadNeta = round2(prevUtilidadBruta - prevTotalGastos);

    // 3. Estado de Situación Financiera (Balance General)
    const activos = activeDetailAccounts.filter((a) => a.type === 'ACTIVO');
    const pasivos = activeDetailAccounts.filter((a) => a.type === 'PASIVO');
    const patrimonio = activeDetailAccounts.filter((a) => a.type === 'PATRIMONIO');

    const totalActivos = round2(
      activos.reduce((s, a) => s + (a.totalDebit - a.totalCredit), 0)
    );
    const totalPasivos = round2(
      pasivos.reduce((s, a) => s + (a.totalCredit - a.totalDebit), 0)
    );
    const totalPatrimonioBase = round2(
      patrimonio.reduce((s, a) => s + (a.totalCredit - a.totalDebit), 0)
    );
    const totalPatrimonioConResultado = round2(totalPatrimonioBase + utilidadNeta);

    const prevTotalActivos = round2(
      activos.reduce((s, a) => s + (a.prevDebit - a.prevCredit), 0)
    );
    const prevTotalPasivos = round2(
      pasivos.reduce((s, a) => s + (a.prevCredit - a.prevDebit), 0)
    );
    const prevTotalPatrimonioBase = round2(
      patrimonio.reduce((s, a) => s + (a.prevCredit - a.prevDebit), 0)
    );
    const prevTotalPatrimonioConResultado = round2(prevTotalPatrimonioBase + prevUtilidadNeta);

    // 4. Resumen IVA (Forma 30) basado en Libros de Compras y Ventas
    const bookWhere = { companyId };
    if (year) bookWhere.periodYear = year;
    if (month) bookWhere.periodMonth = month;

    const [purchases, sales] = await Promise.all([
      prisma.purchaseBookEntry.findMany({ where: bookWhere }),
      prisma.salesBookEntry.findMany({ where: bookWhere }),
    ]);

    const sign = (docType) => (docType === 'NOTA_CREDITO' ? -1 : 1);

    const salesSummary = {
      noGravadas: 0,
      exportacion: 0,
      generalBase: 0,
      generalIva: 0,
      reducidaBase: 0,
      reducidaIva: 0,
      adicionalBase: 0,
      adicionalIva: 0,
      contribuyenteBase: 0,
      contribuyenteIva: 0,
      noContribuyenteBase: 0,
      noContribuyenteIva: 0,
      ivaRetenido: 0,
    };

    for (const s of sales) {
      const f = sign(s.documentType);
      salesSummary.noGravadas = round2(salesSummary.noGravadas + f * s.exemptAmount);
      salesSummary.ivaRetenido = round2(salesSummary.ivaRetenido + f * (s.ivaRetained || 0));

      if (s.isExport) {
        salesSummary.exportacion = round2(salesSummary.exportacion + f * s.taxableBase);
      } else if (Math.abs(s.taxRate - 0.08) < 0.01) {
        salesSummary.reducidaBase = round2(salesSummary.reducidaBase + f * s.taxableBase);
        salesSummary.reducidaIva = round2(salesSummary.reducidaIva + f * s.taxAmount);
      } else if (Math.abs(s.taxRate - 0.22) < 0.01) {
        salesSummary.adicionalBase = round2(salesSummary.adicionalBase + f * s.taxableBase);
        salesSummary.adicionalIva = round2(salesSummary.adicionalIva + f * s.taxAmount);
      } else {
        salesSummary.generalBase = round2(salesSummary.generalBase + f * s.taxableBase);
        salesSummary.generalIva = round2(salesSummary.generalIva + f * s.taxAmount);
      }

      if (s.isTaxpayer) {
        salesSummary.contribuyenteBase = round2(salesSummary.contribuyenteBase + f * s.taxableBase);
        salesSummary.contribuyenteIva = round2(salesSummary.contribuyenteIva + f * s.taxAmount);
      } else {
        salesSummary.noContribuyenteBase = round2(salesSummary.noContribuyenteBase + f * s.taxableBase);
        salesSummary.noContribuyenteIva = round2(salesSummary.noContribuyenteIva + f * s.taxAmount);
      }
    }

    const purchaseSummary = {
      exentas: 0,
      importGeneralBase: 0,
      importGeneralIva: 0,
      internasGeneralBase: 0,
      internasGeneralIva: 0,
      internasReducidaBase: 0,
      internasReducidaIva: 0,
      internasAdicionalBase: 0,
      internasAdicionalIva: 0,
      ivaRetenido: 0,
    };

    for (const p of purchases) {
      const f = sign(p.documentType);
      purchaseSummary.exentas = round2(purchaseSummary.exentas + f * p.exemptAmount);
      purchaseSummary.ivaRetenido = round2(purchaseSummary.ivaRetenido + f * (p.ivaRetained || 0));

      if (p.isImport) {
        purchaseSummary.importGeneralBase = round2(purchaseSummary.importGeneralBase + f * p.taxableBase);
        purchaseSummary.importGeneralIva = round2(purchaseSummary.importGeneralIva + f * p.taxAmount);
      } else if (Math.abs(p.taxRate - 0.08) < 0.01) {
        purchaseSummary.internasReducidaBase = round2(purchaseSummary.internasReducidaBase + f * p.taxableBase);
        purchaseSummary.internasReducidaIva = round2(purchaseSummary.internasReducidaIva + f * p.taxAmount);
      } else if (Math.abs(p.taxRate - 0.22) < 0.01) {
        purchaseSummary.internasAdicionalBase = round2(purchaseSummary.internasAdicionalBase + f * p.taxableBase);
        purchaseSummary.internasAdicionalIva = round2(purchaseSummary.internasAdicionalIva + f * p.taxAmount);
      } else {
        purchaseSummary.internasGeneralBase = round2(purchaseSummary.internasGeneralBase + f * p.taxableBase);
        purchaseSummary.internasGeneralIva = round2(purchaseSummary.internasGeneralIva + f * p.taxAmount);
      }
    }

    const totalDebitosFiscales = round2(
      salesSummary.generalIva + salesSummary.reducidaIva + salesSummary.adicionalIva
    );
    const totalCreditosFiscales = round2(
      purchaseSummary.importGeneralIva +
        purchaseSummary.internasGeneralIva +
        purchaseSummary.internasReducidaIva +
        purchaseSummary.internasAdicionalIva
    );
    const excedenteAnterior = round2(company?.previousIvaCredit || 0);
    const cuotaTributaria = round2(
      totalDebitosFiscales - totalCreditosFiscales - excedenteAnterior - salesSummary.ivaRetenido
    );

    return NextResponse.json({
      trialBalance: {
        accounts: activeDetailAccounts,
        totals: trialBalanceTotals,
      },
      incomeStatement: {
        ingresos,
        costos,
        gastos,
        totalIngresos,
        totalCostos,
        totalGastos,
        utilidadBruta,
        utilidadNeta,
        prevTotalIngresos,
        prevTotalCostos,
        prevTotalGastos,
        prevUtilidadBruta,
        prevUtilidadNeta,
      },
      balanceSheet: {
        activos,
        pasivos,
        patrimonio,
        totalActivos,
        totalPasivos,
        totalPatrimonioBase,
        utilidadNeta,
        totalPatrimonioConResultado,
        totalPasivoYPatrimonio: round2(totalPasivos + totalPatrimonioConResultado),
        prevTotalActivos,
        prevTotalPasivos,
        prevTotalPatrimonioBase,
        prevUtilidadNeta,
        prevTotalPatrimonioConResultado,
        prevTotalPasivoYPatrimonio: round2(prevTotalPasivos + prevTotalPatrimonioConResultado),
      },
      ivaSummary: {
        salesSummary,
        purchaseSummary,
        totalDebitosFiscales,
        totalCreditosFiscales,
        excedenteAnterior,
        ivaRetenidoSufrido: salesSummary.ivaRetenido,
        ivaAPagar: cuotaTributaria > 0 ? cuotaTributaria : 0,
        excedenteProximoMes: cuotaTributaria < 0 ? Math.abs(cuotaTributaria) : 0,
      },
    });
  } catch (error) {
    console.error('Error GET /api/reports:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

