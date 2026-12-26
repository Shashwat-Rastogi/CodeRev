import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { executeCode, isSupportedLanguage } from '@/lib/piston';
import { ExecutionVerdict, isInfrastructureFailureVerdict, TestCaseResult } from '@/lib/types';
import { outputsEquivalent } from '@/lib/output';
import { checkRateLimitAsync } from '@/lib/rateLimit';
import { getSessionFromRequest } from '@/lib/auth';
import { learnFromFailedAttempt } from '@/lib/revisionLearning';
import { logger } from '@/lib/logger';
import { dailyQuotaResponse } from '@/lib/quota';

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
    const body = await request.json();
    const { problemId, language, code, customInput } = body;
    const session = getSessionFromRequest(request);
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
      const learning = session?.userId && problem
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
        // Fallback if no sample test cases exist
        const result = await executeCode(language, code, '', selectedProblem.slug);
        if (result.infrastructureError || isInfrastructureFailureVerdict(result.verdict)) {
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
        return NextResponse.json({
          verdict: result.verdict,
          stdout: result.stdout,
          stderr: result.stderr,
          executionTime: result.executionTime,
          memory: result.memory,
          testResults: [],
        });
      }

      let overallVerdict: ExecutionVerdict = 'Accepted';
      let totalExecutionTime = 0;
      let maxMemory = 0;
      const testResults: TestCaseResult[] = [];
      let firstStdout = '';
      let firstStderr = '';
      let failedTestCaseInfo: {
        input: string;
        expectedOutput: string;
        actualOutput: string;
        error?: string;
      } | null = null;

      for (const tc of sampleTestCases) {
        const execResult = await executeCode(language, code, tc.input, selectedProblem.slug);
        if (execResult.infrastructureError || isInfrastructureFailureVerdict(execResult.verdict)) {
          logger.warn('execute.judge_unavailable', {
            language,
            problemSlug: selectedProblem.slug,
            errorCode: execResult.errorCode ?? 'PROVIDER_CONNECTION_ERROR',
          });
          return NextResponse.json(
            {
              error: execResult.stderr || 'Code execution service is temporarily unavailable. Please retry.',
              verdict: 'Judge Unavailable',
              errorCode: execResult.errorCode ?? 'PROVIDER_CONNECTION_ERROR',
              retryable: true,
            },
            { status: 503 },
          );
        }
        totalExecutionTime += execResult.executionTime;
        maxMemory = Math.max(maxMemory, execResult.memory);

        if (!firstStdout && execResult.stdout) firstStdout = execResult.stdout;
        if (!firstStderr && execResult.stderr) firstStderr = execResult.stderr;

        let tcPassed = false;
        let tcVerdict: ExecutionVerdict = execResult.verdict;

        if (execResult.verdict === 'Compilation Error') {
          overallVerdict = 'Compilation Error';
          failedTestCaseInfo = {
            input: tc.input,
            expectedOutput: tc.expectedOutput,
            actualOutput: execResult.stdout,
            error: execResult.stderr,
          };
          testResults.push({
            testCaseId: tc.id,
            passed: false,
            input: tc.input,
            expectedOutput: tc.expectedOutput,
            actualOutput: execResult.stdout,
            error: execResult.stderr,
            executionTime: execResult.executionTime,
            memory: execResult.memory,
            verdict: 'Compilation Error',
          });
          break;
        } else if (execResult.verdict === 'Runtime Error') {
          overallVerdict = 'Runtime Error';
          tcPassed = false;
          if (!failedTestCaseInfo) {
            failedTestCaseInfo = {
              input: tc.input,
              expectedOutput: tc.expectedOutput,
              actualOutput: execResult.stdout,
              error: execResult.stderr,
            };
          }
        } else if (execResult.verdict === 'TLE') {
          overallVerdict = 'TLE';
          tcPassed = false;
          if (!failedTestCaseInfo) {
            failedTestCaseInfo = {
              input: tc.input,
              expectedOutput: tc.expectedOutput,
              actualOutput: execResult.stdout,
              error: 'Time Limit Exceeded',
            };
          }
        } else {
          // Compare outputs stripping trailing whitespace/newlines
          if (outputsEquivalent(execResult.stdout, tc.expectedOutput)) {
            tcPassed = true;
            tcVerdict = 'Accepted';
          } else {
            tcPassed = false;
            tcVerdict = 'Wrong Answer';
            if (overallVerdict === 'Accepted') {
              overallVerdict = 'Wrong Answer';
            }
            if (!failedTestCaseInfo) {
              failedTestCaseInfo = {
                input: tc.input,
                expectedOutput: tc.expectedOutput,
                actualOutput: execResult.stdout,
                error: execResult.stderr,
              };
            }
          }
        }

        testResults.push({
          testCaseId: tc.id,
          passed: tcPassed,
          input: tc.input,
          expectedOutput: tc.expectedOutput,
          actualOutput: execResult.stdout,
          error: execResult.stderr,
          executionTime: execResult.executionTime,
          memory: execResult.memory,
          verdict: tcVerdict,
        });
      }

      const avgTime = Number((totalExecutionTime / sampleTestCases.length).toFixed(3));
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
        executionTime: avgTime,
        userId: session?.userId ?? null,
      });

      return NextResponse.json({
        verdict: overallVerdict,
        stdout: firstStdout,
        stderr: firstStderr,
        executionTime: avgTime,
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
    logger.error('execute.failed', { error });
    return NextResponse.json(
      { error: 'Execution error' },
      { status: 500 }
    );
  }
}
