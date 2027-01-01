import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';
import { contestTitle, ensureUpcomingContest } from '@/lib/contestSchedule';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const now = new Date();
    const session = getSessionFromRequest(req);

    const contestSummarySelect = {
      id: true,
      title: true,
      description: true,
      startTime: true,
      endTime: true,
      isRated: true,
      status: true,
      _count: {
        select: {
          contestProblems: true,
          contestParticipants: true,
        },
      },
    } as const;

    await ensureUpcomingContest(now);
    const dbContests = await prisma.contest.findMany({
      orderBy: { startTime: 'desc' },
      take: 50,
      select: contestSummarySelect,
    });

    const registeredContestIds = new Set<string>();
    if (session?.userId && dbContests.length > 0) {
      const registrations = await prisma.contestParticipant.findMany({
        where: {
          userId: session.userId,
          contestId: { in: dbContests.map((contest) => contest.id) },
        },
        select: { contestId: true },
      });
      for (const registration of registrations) {
        registeredContestIds.add(registration.contestId);
      }
    }

    const contests = dbContests.map((c) => {
      let calculatedStatus = c.status;
      if (now >= new Date(c.startTime) && now <= new Date(c.endTime)) {
        calculatedStatus = 'ACTIVE';
      } else if (now < new Date(c.startTime)) {
        calculatedStatus = 'UPCOMING';
      } else if (now > new Date(c.endTime)) {
        calculatedStatus = 'ENDED';
      }

      return {
        id: c.id,
        title: contestTitle(c.title),
        description: c.description,
        startTime: c.startTime,
        endTime: c.endTime,
        isRated: c.isRated,
        status: calculatedStatus,
        problemCount: c._count.contestProblems || 4,
        participantCount: c._count.contestParticipants,
        isRegistered: registeredContestIds.has(c.id),
      };
    });

    return NextResponse.json({ contests });
  } catch (error: unknown) {
    logger.error('contests.list_failed', { error });
    return NextResponse.json({ error: 'Contests are temporarily unavailable. Please try again shortly.' }, { status: 503 });
  }
}
