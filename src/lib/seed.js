import { prisma } from './prisma';
import { hashPassword } from './auth';
import {
  seedCompanyChartOfAccounts,
  createJournalForPurchase,
  createJournalForSale,
  round2,
} from './accounting';

export async function ensureDemoData() {
  const firmCount = await prisma.firm.count();
  if (firmCount > 0) return;

  const firm = await prisma.firm.create({
    data: {
      name: 'Ríos & Asociados Contadores Públicos',
      rif: 'J-40123456-7',
      email: 'contacto@rioscontadores.ve',
      phone: '0414-0000000',
      address: 'Caracas, Venezuela',
      users: {
        create: {
          name: 'Lcda. Mayra Ríos',
          email: 'mayra@rioscontadores.ve',
          passwordHash: hashPassword('contave123'),
          role: 'ADMIN',
        },
      },
    },
  });

  // Empresa demo 1 (basada en los datos reales compartidos)
  const company1 = await prisma.company.create({
    data: {
      firmId: firm.id,
      name: 'Salus Clean, C.A.',
      rif: 'J-12789123-1',
      taxpayerType: 'ORDINARIO',
      address: 'Av. San Martín, Caracas',
      phone: '0424-4311210',
      email: 'administracion@salusclean.ve',
    },
  });

  await seedCompanyChartOfAccounts(company1.id);

  // Empresa demo 2
  const company2 = await prisma.company.create({
    data: {
      firmId: firm.id,
      name: 'Inversiones TechVE, C.A.',
      rif: 'J-50226790-5',
      taxpayerType: 'ORDINARIO',
      address: 'Valencia, Carabobo',
    },
  });

  await seedCompanyChartOfAccounts(company2.id);

  // Obtener cuentas de Salus Clean para cargar compras y ventas de ejemplo (Abril 2026)
  const accounts = await prisma.account.findMany({
    where: { companyId: company1.id, isDetail: true },
  });
  const byTag = (tag) => accounts.find((a) => a.systemTag === tag);

  const comprasAcc = byTag('COMPRAS');
  const gastoAcc = byTag('GASTO_DEFAULT');
  const bancoAcc = byTag('BANCO');
  const ventasAcc = byTag('VENTAS');
  const capitalAcc = accounts.find((a) => a.code === '311010');

  // Asiento de apertura de capital
  if (bancoAcc && capitalAcc) {
    await prisma.journalEntry.create({
      data: {
        companyId: company1.id,
        entryNumber: 'APER-00001',
        date: new Date('2026-04-01T12:00:00Z'),
        periodYear: 2026,
        periodMonth: 4,
        description: 'Asiento de Apertura / Saldo Inicial en Banco',
        sourceType: 'MANUAL',
        isBalanced: true,
        lines: {
          create: [
            {
              accountId: bancoAcc.id,
              description: 'Saldo inicial en Banco Nacional',
              debit: 500000,
              credit: 0,
            },
            {
              accountId: capitalAcc.id,
              description: 'Capital Social Suscrito y Pagado',
              debit: 0,
              credit: 500000,
            },
          ],
        },
      },
    });
  }

  // Proveedores de ejemplo
  const farmatodo = await prisma.thirdParty.create({
    data: {
      companyId: company1.id,
      type: 'PROVEEDOR',
      personType: 'PJ',
      name: 'FARMATODO, C.A.',
      rif: 'J-00020200-1',
    },
  });

  const multimax = await prisma.thirdParty.create({
    data: {
      companyId: company1.id,
      type: 'PROVEEDOR',
      personType: 'PJ',
      name: 'MULTIMAX STORE, C.A.',
      rif: 'J-50226790-5',
    },
  });

  const clienteDemo = await prisma.thirdParty.create({
    data: {
      companyId: company1.id,
      type: 'CLIENTE',
      personType: 'PJ',
      name: 'DISTRIBUIDORA CENTRAL, C.A.',
      rif: 'J-30112233-4',
    },
  });

  // Cargar Compras de ejemplo (Abril 2026) con asiento automático
  const samplePurchases = [
    {
      date: new Date('2026-04-05T12:00:00Z'),
      documentNumber: '36583',
      controlNumber: 'Z1F0022340',
      supplierName: farmatodo.name,
      supplierRif: farmatodo.rif,
      thirdPartyId: farmatodo.id,
      totalAmount: 15462.17,
      expenseAccountId: gastoAcc?.id,
    },
    {
      date: new Date('2026-04-12T12:00:00Z'),
      documentNumber: '27411',
      controlNumber: 'Z7C7025788',
      supplierName: multimax.name,
      supplierRif: multimax.rif,
      thirdPartyId: multimax.id,
      totalAmount: 173275.51,
      expenseAccountId: comprasAcc?.id,
    },
  ];

  for (const p of samplePurchases) {
    const base = round2(p.totalAmount / 1.16);
    const tax = round2(p.totalAmount - base);
    const created = await prisma.purchaseBookEntry.create({
      data: {
        companyId: company1.id,
        periodYear: 2026,
        periodMonth: 4,
        date: p.date,
        documentNumber: p.documentNumber,
        controlNumber: p.controlNumber,
        documentType: 'FACTURA',
        thirdPartyId: p.thirdPartyId,
        supplierName: p.supplierName,
        supplierRif: p.supplierRif,
        isImport: false,
        totalAmount: p.totalAmount,
        exemptAmount: 0,
        taxableBase: base,
        taxRate: 0.16,
        taxAmount: tax,
        ivaRetained: 0,
        expenseAccountId: p.expenseAccountId,
        paymentAccountId: bancoAcc?.id,
      },
    });
    await createJournalForPurchase(created);
  }

  // Cargar Ventas de ejemplo (Abril 2026) con asiento automático
  const sampleSales = [
    {
      date: new Date('2026-04-15T12:00:00Z'),
      documentNumber: '000054',
      controlNumber: '00-000054',
      clientName: clienteDemo.name,
      clientRif: clienteDemo.rif,
      thirdPartyId: clienteDemo.id,
      isTaxpayer: true,
      totalAmount: 290000,
      ivaRetained: 30000,
      retentionVoucher: '2026040000008',
      retentionDate: new Date('2026-04-16T12:00:00Z'),
    },
    {
      date: new Date('2026-04-20T12:00:00Z'),
      documentNumber: 'Z-00142',
      controlNumber: 'Z1A0091234',
      reportZNumber: '0142',
      documentType: 'REPORTE_Z',
      clientName: 'VENTAS CONSUMIDOR FINAL',
      clientRif: '',
      isTaxpayer: false,
      totalAmount: 116000,
      ivaRetained: 0,
    },
  ];

  for (const s of sampleSales) {
    const base = round2(s.totalAmount / 1.16);
    const tax = round2(s.totalAmount - base);
    const created = await prisma.salesBookEntry.create({
      data: {
        companyId: company1.id,
        periodYear: 2026,
        periodMonth: 4,
        date: s.date,
        clientRif: s.clientRif || null,
        clientName: s.clientName,
        thirdPartyId: s.thirdPartyId || null,
        documentType: s.documentType || 'FACTURA',
        documentNumber: s.documentNumber,
        controlNumber: s.controlNumber,
        reportZNumber: s.reportZNumber || null,
        isTaxpayer: s.isTaxpayer,
        isExport: false,
        totalAmount: s.totalAmount,
        exemptAmount: 0,
        taxableBase: base,
        taxRate: 0.16,
        taxAmount: tax,
        ivaRetained: s.ivaRetained,
        retentionVoucher: s.retentionVoucher || null,
        retentionDate: s.retentionDate || null,
        incomeAccountId: ventasAcc?.id,
        collectionAccountId: bancoAcc?.id,
      },
    });
    await createJournalForSale(created);
  }
}

