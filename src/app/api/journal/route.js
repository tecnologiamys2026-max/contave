import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getNextEntryNumber, round2 } from '@/lib/accounting';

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

    const entries = await prisma.journalEntry.findMany({
      where,
      include: {
        lines: {
          include: { account: true },
          orderBy: { id: 'asc' },
        },
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
    });

    return NextResponse.json({ entries });
  } catch (error) {
    console.error('Error GET /api/journal:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { companyId, date, description, lines } = body;

    if (!companyId || !date || !description || !Array.isArray(lines) || lines.length < 2) {
      return NextResponse.json(
        { error: 'Debe ingresar fecha, descripción y al menos 2 líneas' },
        { status: 400 }
      );
    }

    const totalDebit = round2(lines.reduce((s, l) => s + Number(l.debit || 0), 0));
    const totalCredit = round2(lines.reduce((s, l) => s + Number(l.credit || 0), 0));

    if (Math.abs(totalDebit - totalCredit) >= 0.01) {
      return NextResponse.json(
        { error: `El asiento no cuadra: Debe (${totalDebit}) ≠ Haber (${totalCredit})` },
        { status: 400 }
      );
    }

    const parsedDate = new Date(`${date}T12:00:00Z`);
    const entryNumber = await getNextEntryNumber(Number(companyId), 'MAN');

    const entry = await prisma.journalEntry.create({
      data: {
        companyId: Number(companyId),
        entryNumber,
        date: parsedDate,
        periodYear: parsedDate.getUTCFullYear(),
        periodMonth: parsedDate.getUTCMonth() + 1,
        description: description.trim(),
        sourceType: 'MANUAL',
        isBalanced: true,
        lines: {
          create: lines.map((l) => ({
            accountId: Number(l.accountId),
            description: l.description?.trim() || description.trim(),
            debit: round2(Number(l.debit || 0)),
            credit: round2(Number(l.credit || 0)),
          })),
        },
      },
      include: { lines: { include: { account: true } } },
    });

    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    console.error('Error POST /api/journal:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get('id'));
    if (!id) return NextResponse.json({ error: 'id requerido' }, { status: 400 });

    const existing = await prisma.journalEntry.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
    if (existing.sourceType !== 'MANUAL') {
      return NextResponse.json(
        { error: 'Los asientos automáticos se eliminan desde su Libro de Compras o Ventas' },
        { status: 400 }
      );
    }

    await prisma.journalEntry.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error DELETE /api/journal:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

