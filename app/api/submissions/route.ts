import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { judgeTests, shownAnswer } from '@/lib/judge/run';
import { isSupportedLanguage } from '@/lib/piston';
import { TestCaseResult } from '@/lib/types';
import { requireUser } from '@/lib/auth';
import { advanceRevisionOnAccepted, learnFromFailedAttempt, MistakeCategory } from '@/lib/revisionLearning';
import { syncAcceptedProgress } from '@/lib/progress';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import { dailyQuotaResponse } from '@/lib/quota';
import { logger } from '@/lib/logger';
import { withIdempotency } from '@/lib/idempotency';
import { invalidRequestResponse, readJsonObject } from '@/lib/request';

export const dynamic = 'force-dynamic';
/** All tests run in one go on a remote judge, which may be busy and then needs a second try. */
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const limitResponse = await rateLimitResponseAsync(
    request,
    'submissions:create',
    20,
    60 * 1000,
    'Too many code submissions. Please try again shortly.',
  );
  if (limitResponse) return limitResponse;

  try {
    const body = await readJsonObject(request);
    const { problemId, language, code } = body;

    if (typeof problemId !== 'string' || typeof language !== 'string' || typeof code !== 'string' || !problemId || !language.trim() || !code.trim()) {
      return NextResponse.json(
        { error: 'problemId, language, and code are required' },
        { status: 400 }
      );
    }
    if (!isSupportedLanguage(language)) {
      return NextResponse.json(
        { error: 'Unsupported language. Choose Python, C++, JavaScript, Java, or Go.' },
        { status: 400 },
      );
    }
    if (language.length > 32 || code.length > 100_000) {
      return NextResponse.json({ error: 'Language or code exceeds the allowed size' }, { status: 413 });
    }

    const auth = await requireUser(request);
    if (auth.error || !auth.user) {
      return auth.error || NextResponse.json({ error: 'Sign in to submit code and save progress.' }, { status: 401 });
    }
    const activeUserId = auth.user.id;
    const quotaResponse = await dailyQuotaResponse(request, 'submit', 300, 'Daily submission limit reached. Please try again tomorrow.');
    if (quotaResponse) return quotaResponse;

    return await withIdempotency(request, `submissions:${activeUserId}`, async () => {
    // Fetch problem and all test cases
    const problem = await prisma.problem.findUnique({
      where: { id: problemId },
      include: { testCases: true },
    });

    if (!problem) {
      return NextResponse.json({ error: 'Problem not found' }, { status: 404 });
    }

    const testCases = problem.testCases;
    if (testCases.length === 0) {
      return NextResponse.json(
        { error: 'Automatic judging is not available for this problem yet. You can still run your code with custom input.' },
        { status: 409 }
      );
    }

    const report = await judgeTests(language, code, testCases, problem);
    if (report.unavailable) {
      const errorCode = report.unavailable.errorCode ?? 'PROVIDER_CONNECTION_ERROR';
      logger.warn('submissions.judge_unavailable', { userId: activeUserId, problemId, language, errorCode });
      return NextResponse.json(
        {
          error: report.unavailable.stderr || 'Code execution service is temporarily unavailable. Please retry.',
          verdict: 'Judge Unavailable',
          errorCode,
          retryable: true,
        },
        { status: 503 },
      );
    }

    const { verdict: overallVerdict, passedCount, memory: maxMemory, failed } = report;
    const executionTime = Number(report.time.toFixed(3));
    const failedTestCaseInfo = failed && {
      input: failed.test.input,
      expectedOutput: failed.test.expectedOutput,
      actualOutput: shownAnswer(failed),
      error: failed.error || undefined,
    };
    // Hidden tests stay hidden: the user only sees what their own code did.
    const visibleFailedCase = failed && failedTestCaseInfo && (failed.test.isSample
      ? failedTestCaseInfo
      : { ...failedTestCaseInfo, input: '[hidden test case]', expectedOutput: '[hidden test case]' });
    const testResults: TestCaseResult[] = report.outcomes.map((outcome) => ({
      testCaseId: outcome.test.id,
      isSample: outcome.test.isSample,
      passed: outcome.passed,
      input: outcome.test.isSample ? outcome.test.input : '[hidden test case]',
      expectedOutput: outcome.test.isSample ? outcome.test.expectedOutput : '[hidden test case]',
      actualOutput: shownAnswer(outcome),
      error: outcome.error || undefined,
      executionTime: outcome.time,
      memory: report.memory,
      verdict: outcome.verdict,
    }));

    // Save submission to database
    const submission = await prisma.submission.create({
      data: {
        userId: activeUserId,
        problemId,
        code,
        language,
        status: overallVerdict,
        executionTime,
        memory: maxMemory,
        failedTestCase: failedTestCaseInfo ? JSON.stringify(failedTestCaseInfo) : null,
      },
    });

    // Update user progress if Accepted
    if (overallVerdict === 'Accepted') {
      try {
        await syncAcceptedProgress(activeUserId);
      } catch (error: unknown) {
        logger.error('submissions.progress_sync_failed', { userId: activeUserId, error });
      }

      // Keep successful problems in the deck while preserving any learned failure history.
      try {
        let parsedTopics = [];
        try { parsedTopics = JSON.parse(problem.topicTags || '[]'); } catch {}
        const pattern = parsedTopics[0] || 'General DSA';

        const existingCard = await prisma.revisionCard.findUnique({
          where: {
            userId_problemId: {
              userId: activeUserId,
              problemId: problem.id,
            },
          },
          select: { id: true },
        });

        if (existingCard) {
          await advanceRevisionOnAccepted({
            prisma,
            userId: activeUserId,
            problemId: problem.id,
          });
        } else {
          const nextDueDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
          await prisma.revisionCard.create({
            data: {
              userId: activeUserId,
              problemId: problem.id,
              pattern,
              keyTakeaway: `Mastered ${problem.title}. Review optimal approach and edge cases.`,
              dueDate: nextDueDate,
            },
          });
        }
      } catch (error: unknown) {
        logger.error('submissions.revision_card_failed', { userId: activeUserId, problemId, error });
      }
    }

    let learning: Awaited<ReturnType<typeof learnFromFailedAttempt>> = null;

    if (overallVerdict !== 'Accepted' && visibleFailedCase) {
      try {
        learning = await learnFromFailedAttempt({
          prisma,
          userId: activeUserId,
          problem,
          verdict: overallVerdict,
          failedTestCase: visibleFailedCase,
          passedCount,
          totalCount: testCases.length,
          code,
        });
      } catch (error: unknown) {
        logger.error('submissions.learning_failed', { userId: activeUserId, problemId, error });
      }
    }

    logger.info('submissions.created', {
      submissionId: submission.id,
      userId: activeUserId,
      problemId,
      language,
      verdict: overallVerdict,
      passedCount,
      totalCount: testCases.length,
      executionTime,
    });

    return NextResponse.json({
      id: submission.id,
      verdict: overallVerdict,
      passedCount,
      totalCount: testCases.length,
      executionTime,
      memory: maxMemory,
      failedTestCase: visibleFailedCase,
      learning,
      diagnosis: learning?.diagnosis ?? null,
      testResults,
      createdAt: submission.createdAt,
    });
    });
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    logger.error('submissions.create_failed', { error });
    return NextResponse.json(
      { error: 'Submission processing error' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const problemId = searchParams.get('problemId');
    const rawPage = searchParams.get('page');
    const rawLimit = searchParams.get('limit');
    const page = rawPage === null ? 1 : Number(rawPage);
    const limit = rawLimit === null ? 20 : Number(rawLimit);
    if (!Number.isInteger(page) || page < 1 || page > 10_000) {
      return NextResponse.json({ error: 'page must be an integer between 1 and 10000' }, { status: 400 });
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return NextResponse.json({ error: 'limit must be an integer between 1 and 100' }, { status: 400 });
    }

    const auth = await requireUser(request);
    if (auth.error || !auth.user) {
      return NextResponse.json({
        submissions: [],
        total: 0,
        page,
        limit,
        totalPages: 0,
      });
    }

    if (searchParams.get('view') === 'solved') {
      const solved = await prisma.submission.findMany({
        where: { userId: auth.user.id, status: 'Accepted' },
        distinct: ['problemId'],
        select: { problemId: true },
      });
      return NextResponse.json({ solvedProblemIds: solved.map((submission) => submission.problemId) });
    }

    const whereClause: Prisma.SubmissionWhereInput = {};
    if (problemId) whereClause.problemId = problemId;
    whereClause.userId = auth.user.id;

    const total = await prisma.submission.count({ where: whereClause });
    const submissions = await prisma.submission.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        problem: {
          select: {
            id: true,
            title: true,
            slug: true,
          },
        },
      },
    });

    const safeSubmissions = submissions.map((submission) => {
      let safeFailedTestCase = submission.failedTestCase;
      if (submission.failedTestCase) {
        try {
          const parsed = JSON.parse(submission.failedTestCase) as { actualOutput?: string; error?: string };
          safeFailedTestCase = JSON.stringify({
            input: '[hidden test case]',
            expectedOutput: '[hidden test case]',
            actualOutput: parsed.actualOutput || '',
            error: parsed.error,
          });
        } catch {
          safeFailedTestCase = JSON.stringify({
            input: '[hidden test case]',
            expectedOutput: '[hidden test case]',
            actualOutput: '',
          });
        }
      }
      return { ...submission, failedTestCase: safeFailedTestCase };
    });

    return NextResponse.json({
      submissions: safeSubmissions,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (error: unknown) {
    logger.error('submissions.list_failed', { error });
    return NextResponse.json(
      { error: 'Failed to fetch submissions' },
      { status: 500 }
    );
  }
}
