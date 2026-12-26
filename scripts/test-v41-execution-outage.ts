import assert from 'node:assert/strict';
import { isInfrastructureFailureVerdict, toStandardExecutionStatus } from '../lib/types';
import { learnFromFailedAttempt } from '../lib/revisionLearning';

process.env.JUDGE0_API_URL = 'https://judge0-v41.test/submissions?wait=true';
delete process.env.JUDGE0_API_URL_2;
process.env.PISTON_API_URL = 'https://piston-v41.test/api/v2/piston';
delete process.env.FREEMODEL_API_KEY;
delete process.env.FREEMODEL_API_KEY_2;
delete process.env.FREEMODEL_API_KEY_3;

async function run() {
  const { executeCode } = await import('../lib/piston');
  const originalFetch = globalThis.fetch;

  try {
    // 1. Provider connection failure
    globalThis.fetch = async () => {
      throw new TypeError('fetch failed');
    };
    const connErr = await executeCode('python', 'print(1)', '');
    assert.equal(connErr.verdict, 'Judge Unavailable');
    assert.equal(connErr.infrastructureError, true);
    assert.equal(connErr.errorCode, 'PROVIDER_CONNECTION_ERROR');
    assert.equal(toStandardExecutionStatus(connErr.verdict), 'INTERNAL_ERROR');

    // 2. Provider timeout
    globalThis.fetch = async () => {
      const err = new Error('The operation was aborted due to timeout');
      err.name = 'TimeoutError';
      throw err;
    };
    const timeoutErr = await executeCode('python', 'print(1)', '');
    assert.equal(timeoutErr.verdict, 'Judge Unavailable');
    assert.equal(timeoutErr.infrastructureError, true);
    assert.equal(timeoutErr.errorCode, 'PROVIDER_TIMEOUT');

    // 3. Invalid JSON
    globalThis.fetch = async () => new Response('<html>bad gateway</html>', { status: 200 });
    const jsonErr = await executeCode('python', 'print(1)', '');
    assert.equal(jsonErr.verdict, 'Judge Unavailable');
    assert.equal(jsonErr.infrastructureError, true);
    assert.equal(jsonErr.errorCode, 'INVALID_PROVIDER_RESPONSE');

    // 4. Invalid provider status (Judge0 status 13 = Internal Error)
    globalThis.fetch = async (input) => {
      if (String(input).includes('judge0')) {
        return new Response(JSON.stringify({ status: { id: 13 }, stdout: '', stderr: '' }), { status: 200 });
      }
      return new Response(JSON.stringify({ invalid: true }), { status: 200 });
    };
    const invalidStatus = await executeCode('python', 'print(1)', '');
    assert.equal(invalidStatus.verdict, 'Judge Unavailable');
    assert.equal(invalidStatus.infrastructureError, true);
    assert.equal(invalidStatus.errorCode, 'INVALID_PROVIDER_RESPONSE');

    // 5. Provider HTTP 5xx
    globalThis.fetch = async () => new Response('upstream 502', { status: 502 });
    const http5xx = await executeCode('python', 'print(1)', '');
    assert.equal(http5xx.verdict, 'Judge Unavailable');
    assert.equal(http5xx.infrastructureError, true);
    assert.equal(http5xx.errorCode, 'PROVIDER_HTTP_ERROR');

    // 6. Valid compilation error
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ status: { id: 6 }, compile_output: 'error: expected ;' }), { status: 200 });
    const compErr = await executeCode('cpp', 'int main(){}', '');
    assert.equal(compErr.verdict, 'Compilation Error');
    assert.equal(Boolean(compErr.infrastructureError), false);

    // 7. Valid user runtime error (Judge0 status 11 = Runtime Error NZEC)
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ status: { id: 11 }, stderr: 'ZeroDivisionError' }), { status: 200 });
    const userRe = await executeCode('python', '1/0', '');
    assert.equal(userRe.verdict, 'Runtime Error');
    assert.equal(Boolean(userRe.infrastructureError), false);

    // 8. Valid wrong answer (Judge0 status 4)
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ status: { id: 4 }, stdout: '99' }), { status: 200 });
    const wrongAns = await executeCode('python', 'print(99)', '');
    assert.equal(wrongAns.verdict, 'Wrong Answer');
    assert.equal(Boolean(wrongAns.infrastructureError), false);

    // 9. Valid accepted submission (Judge0 status 3)
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ status: { id: 3 }, stdout: '42', time: '0.02', memory: 2048 }), { status: 200 });
    const accepted = await executeCode('python', 'print(42)', '');
    assert.equal(accepted.verdict, 'Accepted');
    assert.equal(accepted.stdout, '42');
    assert.equal(Boolean(accepted.infrastructureError), false);

    // 10. Infrastructure failure never enters diagnosis or revision pipeline
    assert.equal(isInfrastructureFailureVerdict('Judge Unavailable'), true);
    assert.equal(isInfrastructureFailureVerdict('Runtime Error'), false);
    const noLearning = await learnFromFailedAttempt({
      prisma: {} as never,
      userId: 'user-1',
      problem: { id: 'prob-1', topicTags: '["Arrays"]' },
      verdict: 'Judge Unavailable',
      failedTestCase: { input: '1', expectedOutput: '1', actualOutput: '', error: 'unavailable' },
      code: 'print(1)',
    });
    assert.equal(noLearning, null);

    console.log('V4.1 Execution Outage Regression Suite: 10/10 PASSED');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
