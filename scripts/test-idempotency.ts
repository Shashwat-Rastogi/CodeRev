import assert from 'node:assert/strict';
import { NextRequest, NextResponse } from 'next/server';
import { withIdempotency } from '../lib/idempotency';

async function run() {
  let executions = 0;
  const key = `idem-test-${Date.now()}`;

  const makeRequest = (headerKey?: string) =>
    new NextRequest('http://localhost/api/submissions', {
      method: 'POST',
      headers: headerKey ? { 'Idempotency-Key': headerKey } : {},
    });

  const noHeader = await withIdempotency(makeRequest(), 'test:user1', async () => {
    executions += 1;
    return NextResponse.json({ count: executions }, { status: 200 });
  });
  assert.equal(noHeader.status, 200);
  assert.equal(executions, 1);

  const first = await withIdempotency(makeRequest(key), 'test:user1', async () => {
    executions += 1;
    return NextResponse.json({ count: executions, verdict: 'Accepted' }, { status: 200 });
  });
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('X-Idempotent-Replay'), null);
  assert.equal(executions, 2);

  const second = await withIdempotency(makeRequest(key), 'test:user1', async () => {
    executions += 1;
    return NextResponse.json({ count: executions, verdict: 'Accepted' }, { status: 200 });
  });
  assert.equal(second.status, 200);
  assert.equal(second.headers.get('X-Idempotent-Replay'), 'true');
  assert.equal(executions, 2);
  const secondBody = (await second.json()) as { count: number };
  assert.equal(secondBody.count, 2);

  const otherUser = await withIdempotency(makeRequest(key), 'test:user2', async () => {
    executions += 1;
    return NextResponse.json({ count: executions }, { status: 200 });
  });
  assert.equal(otherUser.status, 200);
  assert.equal(executions, 3);

  console.log('Idempotency verification passed.');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
