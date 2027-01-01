import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { canBeChanged, finishDefense, isMissingTable, JudgeUnavailableError, newDefenseData, prepareChange, viewDefense } from '@/lib/defense';
import { HIDDEN_PROBLEM_SLUGS } from '@/lib/hiddenProblems';
import { RANDOM_PROBLEMS } from '@/lib/judge/checkers';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { dailyQuotaResponse } from '@/lib/quota';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import { invalidRequestResponse, readJsonObject } from '@/lib/request';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const signInFirst = () => NextResponse.json({ error: 'Sign in to defend your code.' }, { status: 401 });
const notReady = () => NextResponse.json({ error: 'Defend Your Code is not switched on yet.' }, { status: 503 });

/** Without `slug`: every solved problem. With it: that problem and the round in progress. */
export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimitResponseAsync(request, 'defense:read', 60, 60_000);
    if (limited) return limited;
    const { user } = await requireUser(request);
    if (!user) return signInFirst();
    const slug = new URL(request.url).searchParams.get('slug');

    if (!slug) {
      const [solved, rounds] = await Promise.all([
        prisma.submission.findMany({
          where: { userId: user.id, status: 'Accepted', problem: { slug: { notIn: [...HIDDEN_PROBLEM_SLUGS, ...RANDOM_PROBLEMS] } } },
          distinct: ['problemId'],
          orderBy: { createdAt: 'desc' },
          select: { problem: { select: { id: true, slug: true, title: true, difficulty: true } } },
        }),
        prisma.defense.findMany({ where: { userId: user.id, status: { in: ['PASSED', 'FAILED'] } }, select: { problemId: true, status: true } }),
      ]);
      const passed = new Set(rounds.filter((round) => round.status === 'PASSED').map((round) => round.problemId));
      const tried = new Set(rounds.map((round) => round.problemId));
      const problems = solved.map(({ problem: { id, ...problem } }) => ({
        ...problem,
        state: passed.has(id) ? 'defended' : tried.has(id) ? 'failed' : 'new',
      }));
      return NextResponse.json({ problems, defended: problems.filter((problem) => problem.state === 'defended').length });
    }

    const problem = await prisma.problem.findUnique({ where: { slug: slug.slice(0, 256) }, include: { testCases: true } });
    if (!problem) return NextResponse.json({ error: 'Problem not found' }, { status: 404 });
    const [accepted, defended, latest] = await Promise.all([
      prisma.submission.findFirst({ where: { userId: user.id, problemId: problem.id, status: 'Accepted' }, select: { id: true } }),
      prisma.defense.findFirst({ where: { userId: user.id, problemId: problem.id, status: 'PASSED' }, select: { id: true } }),
      prisma.defense.findFirst({ where: { userId: user.id, problemId: problem.id }, orderBy: { createdAt: 'desc' } }),
    ]);
    const open = latest && (latest.status === 'ATTACK' || latest.status === 'PREDICT') ? latest : null;
    const round = open && open.expiresAt <= new Date() ? await finishDefense(prisma, open, problem, false) : open;
    return NextResponse.json({
      problem: {
        slug: problem.slug,
        title: problem.title,
        statement: problem.statement,
        constraints: problem.constraints,
        examples: problem.testCases.filter((test) => test.isSample).map((test) => ({ input: test.input, output: test.expectedOutput })),
      },
      solved: Boolean(accepted),
      defended: Boolean(defended),
      round: round ? viewDefense(round) : null,
    });
  } catch (error: unknown) {
    if (isMissingTable(error)) return notReady();
    logger.error('defense.read_failed', { error });
    return NextResponse.json({ error: 'Could not load your defenses. Please try again.' }, { status: 500 });
  }
}

/** Starts a round on the newest accepted solution, or returns the one already in progress. */
export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimitResponseAsync(request, 'defense:start', 5, 60_000, 'You are starting rounds very quickly. Wait a minute and try again.');
    if (limited) return limited;
    const { user } = await requireUser(request);
    if (!user) return signInFirst();
    const { slug } = await readJsonObject(request);
    if (typeof slug !== 'string' || !slug || slug.length > 256) return NextResponse.json({ error: 'A problem is required' }, { status: 400 });

    const problem = await prisma.problem.findUnique({ where: { slug }, include: { testCases: true } });
    if (!problem) return NextResponse.json({ error: 'Problem not found' }, { status: 404 });
    if (RANDOM_PROBLEMS.has(slug)) return NextResponse.json({ error: 'This problem gives random answers, so it cannot be defended.' }, { status: 422 });
    const active = await prisma.defense.findFirst({
      where: { userId: user.id, problemId: problem.id, status: { in: ['ATTACK', 'PREDICT'] }, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (active) return NextResponse.json({ round: viewDefense(active) });

    const submission = await prisma.submission.findFirst({
      where: { userId: user.id, problemId: problem.id, status: 'Accepted' },
      orderBy: { createdAt: 'desc' },
    });
    if (!submission) return NextResponse.json({ error: 'Solve this problem first, then come back to defend it.' }, { status: 409 });
    if (!canBeChanged(submission.code, submission.language)) {
      return NextResponse.json(
        { error: 'Your solution is too short to change just one small thing in it. Defend another problem, or solve this one a different way.' },
        { status: 422 },
      );
    }
    const quota = await dailyQuotaResponse(request, 'defense', 30, 'You have used all your rounds for today. Come back tomorrow.');
    if (quota) return quota;

    const change = await prepareChange(submission.code, submission.language, problem);
    if (!change) {
      return NextResponse.json(
        { error: 'AlgoLamp could not find a small change that breaks this solution. Try again, or defend another problem.' },
        { status: 422 },
      );
    }
    const round = await prisma.defense.create({ data: newDefenseData(user.id, problem, submission.code, submission.language, change) });
    logger.info('defense.started', { userId: user.id, problemId: problem.id, language: submission.language, kind: round.changeKind });
    return NextResponse.json({ round: viewDefense(round) });
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    if (isMissingTable(error)) return notReady();
    if (error instanceof JudgeUnavailableError) {
      return NextResponse.json({ error: 'The code judge is busy. Please try again in a minute.' }, { status: 503 });
    }
    logger.error('defense.start_failed', { error });
    return NextResponse.json({ error: 'Could not start the round. Please try again.' }, { status: 500 });
  }
}
