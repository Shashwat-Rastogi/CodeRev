import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { Attempt, summariseMistakes } from '@/lib/mistakes';
import { prisma } from '@/lib/prisma';
import { rateLimitResponseAsync } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const MAX_FAILURES = 200;

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimitResponseAsync(request, 'mistakes', 30, 60_000);
    if (limited) return limited;
    const { user } = await requireUser(request);
    if (!user) return NextResponse.json({ error: 'Sign in to see your mistakes.' }, { status: 401 });

    const select = {
      problemId: true, language: true, status: true, code: true, failedTestCase: true, createdAt: true,
      problem: { select: { slug: true, title: true } },
    } as const;
    const failures = await prisma.submission.findMany({
      where: { userId: user.id, status: { not: 'Accepted' } }, orderBy: { createdAt: 'desc' }, take: MAX_FAILURES, select,
    });
    const fixes = failures.length === 0 ? [] : await prisma.submission.findMany({
      where: { userId: user.id, status: 'Accepted', problemId: { in: [...new Set(failures.map((failure) => failure.problemId))] } },
      orderBy: { createdAt: 'desc' }, take: MAX_FAILURES, select,
    });
    const attempts: Attempt[] = [...failures, ...fixes].map(({ problem, ...rest }) => ({ ...rest, ...problem }));
    // Only lines of the user's own code and verdicts leave here, never hidden tests.
    return NextResponse.json({ failures: failures.length, mistakes: summariseMistakes(attempts) });
  } catch (error: unknown) {
    logger.error('mistakes.failed', { error });
    return NextResponse.json({ error: 'Could not load your mistakes. Please try again.' }, { status: 500 });
  }
}
