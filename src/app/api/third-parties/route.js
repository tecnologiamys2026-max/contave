import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const companyId = Number(searchParams.get('companyId'));
    if (!companyId) {
      return NextResponse.json({ error: 'companyId requerido' }, { status: 400 });
    }

    const thirdParties = await prisma.thirdParty.findMany({
      where: { companyId },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json({ thirdParties });
  } catch (error) {
    console.error('Error GET /api/third-parties:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { companyId, type, personType, name, rif, address, phone } = body;

    if (!companyId || !name || !rif) {
      return NextResponse.json(
        { error: 'Nombre y RIF son obligatorios' },
        { status: 400 }
      );
    }

    const cleanRif = rif.trim().toUpperCase();
    const thirdParty = await prisma.thirdParty.upsert({
      where: { companyId_rif: { companyId: Number(companyId), rif: cleanRif } },
      update: {
        type: type || 'AMBOS',
        personType: personType || (cleanRif.startsWith('V') || cleanRif.startsWith('E') ? 'PN' : 'PJ'),
        name: name.trim().toUpperCase(),
        address: address || null,
        phone: phone || null,
      },
      create: {
        companyId: Number(companyId),
        type: type || 'PROVEEDOR',
        personType: personType || (cleanRif.startsWith('V') || cleanRif.startsWith('E') ? 'PN' : 'PJ'),
        name: name.trim().toUpperCase(),
        rif: cleanRif,
        address: address || null,
        phone: phone || null,
      },
    });

    return NextResponse.json({ thirdParty }, { status: 201 });
  } catch (error) {
    console.error('Error POST /api/third-parties:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get('id'));
    if (!id) return NextResponse.json({ error: 'id requerido' }, { status: 400 });

    await prisma.thirdParty.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error DELETE /api/third-parties:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

