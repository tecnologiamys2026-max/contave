import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { DEFAULT_CHART_OF_ACCOUNTS } from '@/lib/chart-of-accounts';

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

    // Sincronizar nuevas cuentas del Plan Maestro en una empresa existente
    if (body.action === 'syncMaster' && body.companyId) {
      const companyId = Number(body.companyId);
      const existing = await prisma.account.findMany({
        where: { companyId },
        select: { code: true },
      });
      const existingCodes = new Set(existing.map((a) => a.code));
      const missing = DEFAULT_CHART_OF_ACCOUNTS.filter((a) => !existingCodes.has(a.code));

      if (missing.length > 0) {
        await prisma.account.createMany({
          data: missing.map((acc) => ({
            companyId,
            code: acc.code,
            name: acc.name,
            level: acc.level,
            type: acc.type,
            normalBalance: acc.normalBalance,
            isDetail: acc.isDetail,
            active: true,
            systemTag: acc.systemTag ?? null,
          })),
        });
      }

      return NextResponse.json({ added: missing.length });
    }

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
        normalBalance:
          normalBalance ||
          (['ACTIVO', 'COSTO', 'GASTO'].includes(type) ? 'DEUDOR' : 'ACREEDOR'),
        isDetail: isDetail !== undefined ? Boolean(isDetail) : true,
        active: true,
      },
    });

    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    console.error('Error POST /api/accounts:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const body = await req.json();

    // Activar/desactivar una cuenta individual
    if (body.id !== undefined) {
      const id = Number(body.id);
      const data = {};
      if (body.active !== undefined) data.active = Boolean(body.active);
      if (body.name !== undefined && String(body.name).trim()) {
        data.name = String(body.name).trim().toUpperCase();
      }
      const account = await prisma.account.update({
        where: { id },
        data,
      });
      return NextResponse.json({ account });
    }

    // Parametrización masiva por empresa (activar/desactivar lista de ids)
    if (body.companyId && Array.isArray(body.activeIds)) {
      const companyId = Number(body.companyId);
      const activeIds = body.activeIds.map(Number);
      await prisma.account.updateMany({
        where: { companyId, isDetail: true },
        data: { active: false },
      });
      if (activeIds.length > 0) {
        await prisma.account.updateMany({
          where: { companyId, id: { in: activeIds } },
          data: { active: true },
        });
      }
      return NextResponse.json({ updated: true });
    }

    return NextResponse.json({ error: 'Solicitud inválida' }, { status: 400 });
  } catch (error) {
    console.error('Error PATCH /api/accounts:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
