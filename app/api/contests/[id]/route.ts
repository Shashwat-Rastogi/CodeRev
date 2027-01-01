import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { contestTitle } from '@/lib/contestSchedule';
import { getSessionFromRequest } from '@/lib/auth';
import { finalizeContestRatings } from '@/lib/contestRatings';
import { ensureContestProblemLinks } from '@/lib/contestProblems';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = getSessionFromRequest(req);

    let contest = await prisma.contest.findUnique({
      where: { id },
      include: {
        contestProblems: {
          orderBy: { order: 'asc' },
          include: {
            problem: {
              select: {
                id: true,
                slug: true,
                title: true,
                difficulty: true,
                topicTags: true,
                timeLimit: true,
                memoryLimit: true,
                statement: true,
                inputFormat: true,
                outputFormat: true,
                constraints: true,
                codeTemplates: { select: { language: true, code: true } },
                testCases: { where: { isSample: true }, select: { input: true, expectedOutput: true } },
              },
            },
          },
        },
        contestParticipants: { select: { userId: true } },
      },
    });

    if (!contest) {
      return NextResponse.json({ error: 'Contest not found' }, { status: 404 });
    }

    await ensureContestProblemLinks(contest.id);
    await finalizeContestRatings(contest);
    contest = await prisma.contest.findUnique({
      where: { id: contest.id },
      include: {
        contestProblems: {
          orderBy: { order: 'asc' },
          include: {
            problem: {
              select: {
                id: true,
                slug: true,
                title: true,
                difficulty: true,
                topicTags: true,
                timeLimit: true,
                memoryLimit: true,
                statement: true,
                inputFormat: true,
                outputFormat: true,
                constraints: true,
                codeTemplates: { select: { language: true, code: true } },
                testCases: { where: { isSample: true }, select: { input: true, expectedOutput: true } },
              },
            },
          },
        },
        contestParticipants: { select: { userId: true } },
      },
    });

    if (!contest) return NextResponse.json({ error: 'Contest not found' }, { status: 404 });

    const now = new Date();
    let calculatedStatus = contest.status;
    if (now >= new Date(contest.startTime) && now <= new Date(contest.endTime)) {
      calculatedStatus = 'ACTIVE';
    } else if (now < new Date(contest.startTime)) {
      calculatedStatus = 'UPCOMING';
    } else if (now > new Date(contest.endTime)) {
      calculatedStatus = 'ENDED';
    }

    const isRegistered = session?.userId
      ? contest.contestParticipants.some((p) => p.userId === session.userId)
      : false;

    let problems = contest.contestProblems.map((cp, idx) => {
      const pointValues = [100, 250, 500, 1000];
      return {
        id: cp.problem.id,
        contestProblemId: cp.id,
        slug: cp.problem.slug,
        title: cp.problem.title,
        difficulty: cp.problem.difficulty,
        points: cp.points || pointValues[idx % 4],
        order: cp.order || idx + 1,
        statement: cp.problem.statement,
        inputFormat: cp.problem.inputFormat,
        outputFormat: cp.problem.outputFormat,
        constraints: cp.problem.constraints,
        codeTemplates: cp.problem.codeTemplates,
        sampleTests: cp.problem.testCases,
        topicTags: JSON.parse(cp.problem.topicTags || '[]'),
      };
    });

    if (calculatedStatus === 'UPCOMING') {
      // Revealing the set early would give anyone who looks a head start.
      problems = [];
    }

    const durationSeconds = Math.max(
      0,
      Math.floor((new Date(contest.endTime).getTime() - new Date(contest.startTime).getTime()) / 1000)
    );
    const remainingSeconds = Math.max(
      0,
      Math.ceil((new Date(contest.endTime).getTime() - now.getTime()) / 1000)
    );

    return NextResponse.json({
      contest: {
        id: contest.id,
        title: contestTitle(contest.title),
        description: contest.description,
        startTime: contest.startTime,
        endTime: contest.endTime,
        isRated: contest.isRated,
        status: calculatedStatus,
        durationSeconds,
        remainingSeconds,
        startsInSeconds: Math.max(0, Math.ceil((contest.startTime.getTime() - now.getTime()) / 1000)),
        participantCount: contest.contestParticipants.length,
        isRegistered,
        problems,
      },
    });
  } catch (error: unknown) {
    console.error('Error in /api/contests/[id]:', error);
    return NextResponse.json(
      { error: 'Failed to fetch contest detail' },
      { status: 500 }
    );
  }
}
