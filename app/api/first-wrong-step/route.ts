import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { findFirstWrongStep } from '@/lib/firstWrongStep';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { dailyQuotaResponse } from '@/lib/quota';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import { invalidRequestResponse, readJsonObject } from '@/lib/request';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimitResponseAsync(request, 'first-wrong-step', 6, 60_000, 'Please wait a minute before you look for another wrong step.');
    if (limited) return limited;
    const { user } = await requireUser(request);
    if (!user) return NextResponse.json({ error: 'Sign in to see the first wrong step.' }, { status: 401 });
    const { problemId, code, input, expectedOutput } = await readJsonObject(request);
    if ([problemId, code, input, expectedOutput].some((value) => typeof value !== 'string') || !code.trim() || !input.trim()) {
      return NextResponse.json({ error: 'A problem, code, input and expected output are required' }, { status: 400 });
    }
    if (problemId.length > 128 || code.length > 100_000 || input.length > 2_000 || expectedOutput.length > 2_000) {
      return NextResponse.json({ error: 'This input or code is too long to follow step by step.' }, { status: 413 });
    }
    const quota = await dailyQuotaResponse(request, 'first-wrong-step', 40, 'You have used this a lot today. Come back tomorrow.');
    if (quota) return quota;

    const problem = await prisma.problem.findUnique({ where: { id: problemId }, include: { testCases: { where: { isSample: true } } } });
    if (!problem) return NextResponse.json({ error: 'Problem not found' }, { status: 404 });
    const accepted = await prisma.submission.findFirst({
      where: { userId: user.id, problemId, status: 'Accepted', language: 'python' },
      orderBy: { createdAt: 'desc' },
      select: { code: true },
    });
    const result = await findFirstWrongStep({
      code: code.replace(/\r\n/g, '\n'),
      problem,
      examples: problem.testCases.map((test) => ({ input: test.input, output: test.expectedOutput })),
      failing: { input, output: expectedOutput },
      acceptedCode: accepted?.code,
      allowAi: true,
    });
    logger.info('first_wrong_step.completed', { userId: user.id, problemId, result: result.type });
    if (result.type === 'judge-unavailable') {
      return NextResponse.json({ error: 'The code judge is busy. Please try again in a minute.' }, { status: 503 });
    }
    return NextResponse.json(result);
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    logger.error('first_wrong_step.failed', { error });
    return NextResponse.json({ error: 'Could not follow your code. Please try again.' }, { status: 500 });
  }
}
