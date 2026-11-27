import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const companyId = Number(searchParams.get('companyId'));
    if (!companyId) {
      return NextResponse.json({ error: 'companyId requerido' }, { status: 400 });
    }

    const accounts = await prisma.account.findMany({
      where: { companyId },
      orderBy: { code: 'asc' },
    });

    const thirdParties = await prisma.thirdParty.findMany({
      where: { companyId },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json({ accounts, thirdParties });
  } catch (error) {
    console.error('Error GET /api/accounts:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { companyId, code, name, level, type, normalBalance, isDetail } = body;

    if (!companyId || !code || !name || !type) {
      return NextResponse.json({ error: 'Campos incompletos' }, { status: 400 });
    }

    const account = await prisma.account.create({
      data: {
        companyId: Number(companyId),
        code: String(code).trim(),
        name: name.trim().toUpperCase(),
        level: Number(level) || 5,
        type,
        normalBalance: normalBalance || (['ACTIVO', 'COSTO', 'GASTO'].includes(type) ? 'DEUDOR' : 'ACREEDOR'),
        isDetail: isDetail !== undefined ? Boolean(isDetail) : true,
      },
    });

    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    console.error('Error POST /api/accounts:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

