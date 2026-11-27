import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createJournalForPurchase, round2 } from '@/lib/accounting';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const companyId = Number(searchParams.get('companyId'));
    const year = Number(searchParams.get('year'));
    const month = Number(searchParams.get('month'));

    if (!companyId) {
      return NextResponse.json({ error: 'companyId requerido' }, { status: 400 });
    }

    const where = { companyId };
    if (year) where.periodYear = year;
    if (month) where.periodMonth = month;

    const entries = await prisma.purchaseBookEntry.findMany({
      where,
      include: {
        expenseAccount: true,
        paymentAccount: true,
        journalEntry: true,
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
    });

    return NextResponse.json({ entries });
  } catch (error) {
    console.error('Error GET /api/purchases:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const {
      companyId,
      date,
      documentNumber,
      controlNumber,
      documentType,
      affectedInvoice,
      supplierName,
      supplierRif,
      isImport,
      calcMode, // 'FROM_TOTAL' | 'FROM_BASE'
      totalAmount,
      exemptAmount,
      taxableBase,
      taxRate,
      ivaRetained,
      retentionVoucher,
      retentionDate,
      expenseAccountId,
      paymentAccountId,
    } = body;

    if (!companyId || !date || !documentNumber || !supplierName || !supplierRif) {
      return NextResponse.json(
        { error: 'Fecha, Nº Documento, Proveedor y RIF son obligatorios' },
        { status: 400 }
      );
    }

    const parsedDate = new Date(`${date}T12:00:00Z`);
    const periodYear = parsedDate.getUTCFullYear();
    const periodMonth = parsedDate.getUTCMonth() + 1;
    const rate = Number(taxRate ?? 0.16);
    const exempt = round2(Number(exemptAmount || 0));

    let base = 0;
    let tax = 0;
    let total = 0;

    if (calcMode === 'FROM_BASE') {
      base = round2(Number(taxableBase || 0));
      tax = round2(base * rate);
      total = round2(exempt + base + tax);
    } else {
      // Modo usado por la contadora: parte del Total con IVA
      total = round2(Number(totalAmount || 0));
      const gravadoConIva = Math.max(0, round2(total - exempt));
      if (rate > 0) {
        base = round2(gravadoConIva / (1 + rate));
        tax = round2(gravadoConIva - base);
      } else {
        base = 0;
        tax = 0;
      }
    }

    // Guardar o actualizar proveedor en catálogo automáticamente
    const cleanRif = supplierRif.trim().toUpperCase();
    const thirdParty = await prisma.thirdParty.upsert({
      where: { companyId_rif: { companyId: Number(companyId), rif: cleanRif } },
      update: { name: supplierName.trim().toUpperCase() },
      create: {
        companyId: Number(companyId),
        type: 'PROVEEDOR',
        personType: cleanRif.startsWith('V') || cleanRif.startsWith('E') ? 'PN' : 'PJ',
        name: supplierName.trim().toUpperCase(),
        rif: cleanRif,
      },
    });

    const entry = await prisma.purchaseBookEntry.create({
      data: {
        companyId: Number(companyId),
        periodYear,
        periodMonth,
        date: parsedDate,
        documentNumber: documentNumber.trim(),
        controlNumber: controlNumber?.trim() || null,
        documentType: documentType || 'FACTURA',
        affectedInvoice: affectedInvoice?.trim() || null,
        thirdPartyId: thirdParty.id,
        supplierName: supplierName.trim().toUpperCase(),
        supplierRif: cleanRif,
        isImport: Boolean(isImport),
        totalAmount: total,
        exemptAmount: exempt,
        taxableBase: base,
        taxRate: rate,
        taxAmount: tax,
        ivaRetained: round2(Number(ivaRetained || 0)),
        retentionVoucher: retentionVoucher?.trim() || null,
        retentionDate: retentionDate ? new Date(`${retentionDate}T12:00:00Z`) : null,
        expenseAccountId: expenseAccountId ? Number(expenseAccountId) : null,
        paymentAccountId: paymentAccountId ? Number(paymentAccountId) : null,
      },
    });

    const journal = await createJournalForPurchase(entry);

    return NextResponse.json({ entry, journal }, { status: 201 });
  } catch (error) {
    console.error('Error POST /api/purchases:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get('id'));
    if (!id) return NextResponse.json({ error: 'id requerido' }, { status: 400 });

    const existing = await prisma.purchaseBookEntry.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });

    await prisma.purchaseBookEntry.delete({ where: { id } });
    if (existing.journalEntryId) {
      await prisma.journalEntry.delete({ where: { id: existing.journalEntryId } }).catch(() => {});
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error DELETE /api/purchases:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

