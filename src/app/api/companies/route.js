import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { seedCompanyChartOfAccounts } from '@/lib/accounting';
import { ensureDemoData } from '@/lib/seed';
import { getSession } from '@/lib/auth';

export async function GET() {
  try {
    await ensureDemoData();
    const session = await getSession();
    const where = session?.firmId ? { id: session.firmId } : {};
    const firms = await prisma.firm.findMany({
      where,
      include: {
        companies: {
          orderBy: { id: 'asc' },
        },
      },
    });
    return NextResponse.json({ firms });
  } catch (error) {
    console.error('Error GET /api/companies:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { firmId, name, rif, taxpayerType, address, phone, email } = body;

    if (!name || !rif) {
      return NextResponse.json(
        { error: 'Razón social y RIF son obligatorios' },
        { status: 400 }
      );
    }

    let targetFirmId = firmId ? Number(firmId) : null;
    if (!targetFirmId) {
      const firstFirm = await prisma.firm.findFirst();
      targetFirmId = firstFirm?.id;
    }

    const company = await prisma.company.create({
      data: {
        firmId: targetFirmId,
        name: name.trim(),
        rif: rif.trim().toUpperCase(),
        taxpayerType: taxpayerType || 'ORDINARIO',
        address: address || null,
        phone: phone || null,
        email: email || null,
      },
    });

    await seedCompanyChartOfAccounts(company.id);

    return NextResponse.json({ company }, { status: 201 });
  } catch (error) {
    console.error('Error POST /api/companies:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const body = await req.json();
    const {
      id,
      name,
      rif,
      taxpayerType,
      address,
      phone,
      email,
      previousIvaCredit,
      ivaGeneralRate,
      ivaReducedRate,
      ivaAdditionalRate,
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'id requerido' }, { status: 400 });
    }

    const company = await prisma.company.update({
      where: { id: Number(id) },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(rif !== undefined && { rif: rif.trim().toUpperCase() }),
        ...(taxpayerType !== undefined && { taxpayerType }),
        ...(address !== undefined && { address }),
        ...(phone !== undefined && { phone }),
        ...(email !== undefined && { email }),
        ...(previousIvaCredit !== undefined && {
          previousIvaCredit: Number(previousIvaCredit || 0),
        }),
        ...(ivaGeneralRate !== undefined && {
          ivaGeneralRate: Number(ivaGeneralRate || 0.16),
        }),
        ...(ivaReducedRate !== undefined && {
          ivaReducedRate: Number(ivaReducedRate || 0.08),
        }),
        ...(ivaAdditionalRate !== undefined && {
          ivaAdditionalRate: Number(ivaAdditionalRate || 0.22),
        }),
      },
    });

    return NextResponse.json({ company });
  } catch (error) {
    console.error('Error PATCH /api/companies:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

