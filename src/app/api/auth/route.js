import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  COOKIE_NAME,
  getSession,
  hashPassword,
  signToken,
  verifyPassword,
} from '@/lib/auth';
import { ensureDemoData } from '@/lib/seed';
import { seedCompanyChartOfAccounts } from '@/lib/accounting';

export async function GET() {
  try {
    await ensureDemoData();
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ user: null });
    }
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      include: { firm: true },
    });
    if (!user) return NextResponse.json({ user: null });
    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        firmId: user.firmId,
        firmName: user.firm.name,
      },
    });
  } catch (error) {
    console.error('Error GET /api/auth:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    await ensureDemoData();
    const body = await req.json();
    const { action } = body;

    if (action === 'logout') {
      const res = NextResponse.json({ ok: true });
      res.cookies.delete(COOKIE_NAME);
      return res;
    }

    if (action === 'demo') {
      const demoUser = await prisma.user.findFirst({
        include: { firm: true },
        orderBy: { id: 'asc' },
      });
      if (!demoUser) {
        return NextResponse.json({ error: 'No hay usuario demo' }, { status: 404 });
      }
      const token = signToken({ userId: demoUser.id, firmId: demoUser.firmId });
      const res = NextResponse.json({
        user: {
          id: demoUser.id,
          name: demoUser.name,
          email: demoUser.email,
          role: demoUser.role,
          firmId: demoUser.firmId,
          firmName: demoUser.firm.name,
        },
      });
      res.cookies.set(COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    if (action === 'login') {
      const { email, password } = body;
      const user = await prisma.user.findUnique({
        where: { email: String(email || '').trim().toLowerCase() },
        include: { firm: true },
      });
      if (!user || !verifyPassword(password || '', user.passwordHash)) {
        return NextResponse.json(
          { error: 'Correo o contraseña incorrectos' },
          { status: 401 }
        );
      }
      const token = signToken({ userId: user.id, firmId: user.firmId });
      const res = NextResponse.json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          firmId: user.firmId,
          firmName: user.firm.name,
        },
      });
      res.cookies.set(COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    if (action === 'register') {
      const { firmName, firmRif, userName, email, password, firstCompanyName, firstCompanyRif } = body;
      if (!firmName || !userName || !email || !password) {
        return NextResponse.json(
          { error: 'Todos los campos principales son obligatorios' },
          { status: 400 }
        );
      }

      const cleanEmail = email.trim().toLowerCase();
      const exists = await prisma.user.findUnique({ where: { email: cleanEmail } });
      if (exists) {
        return NextResponse.json(
          { error: 'Ya existe una cuenta registrada con ese correo' },
          { status: 409 }
        );
      }

      const firm = await prisma.firm.create({
        data: {
          name: firmName.trim(),
          rif: firmRif?.trim().toUpperCase() || null,
          email: cleanEmail,
          users: {
            create: {
              name: userName.trim(),
              email: cleanEmail,
              passwordHash: hashPassword(password),
              role: 'ADMIN',
            },
          },
        },
        include: { users: true },
      });

      const company = await prisma.company.create({
        data: {
          firmId: firm.id,
          name: (firstCompanyName || `${firmName} (Cliente Demo)`).trim(),
          rif: (firstCompanyRif || 'J-00000000-0').trim().toUpperCase(),
          taxpayerType: 'ORDINARIO',
        },
      });

      await seedCompanyChartOfAccounts(company.id);

      const user = firm.users[0];
      const token = signToken({ userId: user.id, firmId: firm.id });
      const res = NextResponse.json(
        {
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            firmId: firm.id,
            firmName: firm.name,
          },
        },
        { status: 201 }
      );
      res.cookies.set(COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
  } catch (error) {
    console.error('Error POST /api/auth:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

