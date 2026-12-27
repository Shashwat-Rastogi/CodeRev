import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const payload = getSessionFromRequest(req);
    if (!payload?.userId) {
      return NextResponse.json({ user: null });
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        tokenVersion: true,
      },
    });

    if (!user || user.tokenVersion !== (payload.tokenVersion ?? 0)) {
      return NextResponse.json({ user: null });
    }

    const { tokenVersion: _tokenVersion, ...profile } = user;
    return NextResponse.json({ user: profile });
  } catch (error: unknown) {
    console.error('Error in /api/auth/me:', error);
    return NextResponse.json({ user: null });
  }
}
