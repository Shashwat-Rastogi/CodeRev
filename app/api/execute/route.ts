import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { judgeTests, shownAnswer, TestOutcome } from '@/lib/judge/run';
import { executeCode, isSupportedLanguage } from '@/lib/piston';
import { isInfrastructureFailureVerdict, TestCaseResult } from '@/lib/types';
import { checkRateLimitAsync } from '@/lib/rateLimit';
import { getActiveSession } from '@/lib/auth';
import { learnFromFailedAttempt } from '@/lib/revisionLearning';
import { logger } from '@/lib/logger';
import { dailyQuotaResponse } from '@/lib/quota';
import { invalidRequestResponse, readJsonObject } from '@/lib/request';

export const dynamic = 'force-dynamic';
/** The remote judge may be busy and then needs a second try. */
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const requestLimit = await checkRateLimitAsync(request, 'code-execution', 30, 60 * 1000);
    if (!requestLimit.allowed) {
      logger.warn('execute.rate_limited', { retryAfter: requestLimit.retryAfter });
      return NextResponse.json(
        { error: 'Execution rate limit reached. Please try again shortly.', retryAfter: requestLimit.retryAfter },
        { status: 429, headers: { 'Retry-After': String(requestLimit.retryAfter) } },
      );
    }
    const body = await readJsonObject(request);
    // `recordLearning: false` keeps generated tests out of the user's revision deck.
    const { problemId, language, code, customInput, recordLearning } = body;
    const session = await getActiveSession(request);
    const quotaResponse = await dailyQuotaResponse(
      request,
      'execute',
      session?.userId ? 300 : 50,
      'Daily code execution limit reached. Please sign in or try again tomorrow.',
    );
    if (quotaResponse) return quotaResponse;

    if (typeof language !== 'string' || typeof code !== 'string' || !language.trim() || !code.trim()) {
      return NextResponse.json(
        { error: 'Language and code are required' },
        { status: 400 }
      );
    }
    if (problemId !== undefined && problemId !== null && typeof problemId !== 'string') {
      return NextResponse.json({ error: 'problemId must be a string' }, { status: 400 });
    }
    if (customInput !== undefined && customInput !== null && typeof customInput !== 'string') {
      return NextResponse.json({ error: 'customInput must be a string' }, { status: 400 });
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
    if (typeof customInput === 'string' && customInput.length > 50_000) {
      return NextResponse.json({ error: 'Custom input exceeds the 50KB limit' }, { status: 413 });
    }

    const problem = problemId
      ? await prisma.problem.findUnique({
          where: { id: problemId },
          include: { testCases: { where: { isSample: true } } },
        })
      : null;

    if (problemId && !problem) {
      return NextResponse.json({ error: 'Problem not found' }, { status: 404 });
    }

    // Scenario 1: Custom input execution
    if (customInput !== undefined && customInput !== null) {
      const result = await executeCode(language, code, customInput, problem?.slug);
      if (result.infrastructureError || isInfrastructureFailureVerdict(result.verdict)) {
        logger.warn('execute.judge_unavailable', {
          language,
          problemSlug: problem?.slug ?? null,
          errorCode: result.errorCode ?? 'PROVIDER_CONNECTION_ERROR',
        });
        return NextResponse.json(
          {
            error: result.stderr || 'Code execution service is temporarily unavailable. Please retry.',
            verdict: 'Judge Unavailable',
            errorCode: result.errorCode ?? 'PROVIDER_CONNECTION_ERROR',
            retryable: true,
          },
          { status: 503 },
        );
      }
      const failedAttempt = result.verdict !== 'Accepted'
        ? {
            input: customInput,
            expectedOutput: 'N/A (Custom Run)',
            actualOutput: result.stdout,
            error: result.stderr,
          }
        : null;
      const learning = session?.userId && problem && recordLearning !== false
        ? await learnFromFailedAttempt({
            prisma,
            userId: session.userId,
            problem,
            verdict: result.verdict,
            failedTestCase: failedAttempt,
          }).catch((error: unknown) => {
            logger.error('execute.learning_custom_failed', { error });
            return null;
          })
        : null;

      logger.info('execute.custom_completed', {
        language,
        problemSlug: problem?.slug ?? null,
        verdict: result.verdict,
        executionTime: result.executionTime,
        userId: session?.userId ?? null,
      });

      return NextResponse.json({
        verdict: result.verdict,
        stdout: result.stdout,
        stderr: result.stderr,
        executionTime: result.executionTime,
        memory: result.memory,
        learning,
        testResults: [
          {
            passed: result.verdict === 'Accepted',
            input: customInput,
            expectedOutput: 'N/A (Custom Run)',
            actualOutput: result.stdout,
            error: result.stderr,
            executionTime: result.executionTime,
            memory: result.memory,
            verdict: result.verdict,
          },
        ],
      });
    }

    // Scenario 2: Sample test cases execution for a given problem
    if (problemId) {
      const selectedProblem = problem;
      if (!selectedProblem) {
        return NextResponse.json({ error: 'Problem not found' }, { status: 404 });
      }
      const sampleTestCases = selectedProblem.testCases;
      if (!sampleTestCases || sampleTestCases.length === 0) {
        return NextResponse.json(
          { error: 'This problem has no sample tests yet. Enter custom input to run your code.' },
          { status: 409 },
        );
      }

      // One run answers all examples. A crash ends the run, so the examples after it get another one.
      const outcomes: TestOutcome<(typeof sampleTestCases)[number]>[] = [];
      let totalExecutionTime = 0;
      let maxMemory = 0;
      for (let rest = sampleTestCases; rest.length > 0; rest = sampleTestCases.filter((test) => !outcomes.some((outcome) => outcome.test === test))) {
        const report = await judgeTests(language, code, rest, selectedProblem);
        if (report.unavailable) {
          const errorCode = report.unavailable.errorCode ?? 'PROVIDER_CONNECTION_ERROR';
          logger.warn('execute.judge_unavailable', { language, problemSlug: selectedProblem.slug, errorCode });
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
        totalExecutionTime += report.time;
        maxMemory = Math.max(maxMemory, report.memory);
        outcomes.push(...report.outcomes);
        if (report.verdict === 'Compilation Error' || report.verdict === 'TLE') break;
      }

      const failed = outcomes.find((outcome) => !outcome.passed);
      const overallVerdict = failed?.verdict ?? 'Accepted';
      const failedTestCaseInfo = failed
        ? { input: failed.test.input, expectedOutput: failed.test.expectedOutput, actualOutput: shownAnswer(failed), error: failed.error }
        : null;
      const testResults: TestCaseResult[] = outcomes.map((outcome) => ({
        testCaseId: outcome.test.id,
        passed: outcome.passed,
        input: outcome.test.input,
        expectedOutput: outcome.test.expectedOutput,
        actualOutput: shownAnswer(outcome),
        printed: outcome.printed || undefined,
        error: outcome.error,
        executionTime: outcome.time,
        memory: maxMemory,
        verdict: outcome.verdict,
      }));
      const executionTime = Number(totalExecutionTime.toFixed(3));
      const learning = session?.userId
        ? await learnFromFailedAttempt({
            prisma,
            userId: session.userId,
            problem: selectedProblem,
            verdict: overallVerdict,
            failedTestCase: failedTestCaseInfo,
          }).catch((error: unknown) => {
            logger.error('execute.learning_sample_failed', { error });
            return null;
          })
        : null;

      logger.info('execute.samples_completed', {
        language,
        problemId,
        problemSlug: selectedProblem.slug,
        verdict: overallVerdict,
        testCount: sampleTestCases.length,
        executionTime,
        userId: session?.userId ?? null,
      });

      return NextResponse.json({
        verdict: overallVerdict,
        stdout: outcomes.map(shownAnswer).find(Boolean) ?? '',
        stderr: outcomes.find((outcome) => outcome.error)?.error ?? '',
        executionTime,
        memory: maxMemory,
        learning,
        testResults,
      });
    }

    // Default raw code execution if no problemId or customInput
    const result = await executeCode(language, code, '');
    return NextResponse.json({
      verdict: result.verdict,
      stdout: result.stdout,
      stderr: result.stderr,
      executionTime: result.executionTime,
      memory: result.memory,
      testResults: [],
    });
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    logger.error('execute.failed', { error });
    return NextResponse.json(
      { error: 'Execution error' },
      { status: 500 }
    );
  }
}
