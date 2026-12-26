import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import { logger } from '@/lib/logger';
import { BOT_USER_ID } from '@/lib/battle';

export const dynamic = 'force-dynamic';

function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set('codeforge_session', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });
  return response;
}

export async function DELETE(req: NextRequest) {
  try {
    const limitResponse = await rateLimitResponseAsync(
      req,
      'auth:account-delete',
      5,
      15 * 60 * 1000,
      'Too many account deletion requests. Please try again later.',
    );
    if (limitResponse) return limitResponse;

    const auth = await requireUser(req);
    if (auth.error || !auth.user) {
      return auth.error || NextResponse.json({ error: 'Authentication required to delete an account.' }, { status: 401 });
    }
    const authUserId = auth.user.id;

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      (body as { confirmation?: unknown }).confirmation !== 'DELETE'
    ) {
      return NextResponse.json(
        { error: 'Please type DELETE to confirm permanent account deletion.' },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: authUserId },
        select: { id: true, email: true },
      });

      if (!user) {
        return { found: false as const };
      }

      const participations = await tx.roomParticipant.findMany({
        where: { userId: user.id },
        select: { roomId: true },
      });

      const roomIds = Array.from(new Set(participations.map((p) => p.roomId)));
      for (const roomId of roomIds) {
        const room = await tx.customRoom.findUnique({
          where: { id: roomId },
          include: { participants: true },
        });
        if (!room) continue;

        const sortedParticipants = [...room.participants].sort(
          (a, b) => a.joinedAt.getTime() - b.joinedAt.getTime(),
        );
        const hostParticipant = sortedParticipants[0];
        const isHost = hostParticipant?.userId === user.id;
        const remaining = sortedParticipants.filter((p) => p.userId !== user.id);

        if (remaining.every((participant) => participant.userId === BOT_USER_ID)) {
          await tx.customRoom.delete({ where: { id: room.id } });
        } else if (isHost) {
          await tx.customRoom.update({
            where: { id: room.id },
            data: { hostName: remaining[0].userName },
          });
        }
      }

      const normalizedEmail = user.email.trim().toLowerCase();
      const emailCandidates = Array.from(new Set([normalizedEmail, user.email]));

      await tx.customRoom.updateMany({ where: { winnerId: user.id }, data: { winnerId: null } });
      await tx.roomParticipant.deleteMany({ where: { userId: user.id } });
      await tx.emailVerification.deleteMany({ where: { email: { in: emailCandidates } } });
      await tx.userProgress.deleteMany({ where: { userId: user.id } });
      await tx.mockInterviewSession.deleteMany({ where: { userId: user.id } });
      await tx.revisionCard.deleteMany({ where: { userId: user.id } });
      await tx.contestParticipant.deleteMany({ where: { userId: user.id } });
      await tx.userRating.deleteMany({ where: { userId: user.id } });
      await tx.submission.deleteMany({ where: { userId: user.id } });
      await tx.user.delete({ where: { id: user.id } });

      return { found: true as const };
    });

    if (!result.found) {
      logger.warn('auth.account.delete_not_found', { userId: authUserId });
      return clearSessionCookie(
        NextResponse.json({ error: 'Account not found or already deleted.' }, { status: 404 }),
      );
    }

    logger.info('auth.account.deleted', { userId: authUserId });

    return clearSessionCookie(NextResponse.json({ success: true }));
  } catch (error: unknown) {
    logger.error('auth.account.delete_error', { error });
    return NextResponse.json(
      { error: 'Unable to delete account right now. Please try again later.' },
      { status: 500 },
    );
  }
}
