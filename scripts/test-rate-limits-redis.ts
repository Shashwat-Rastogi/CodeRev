import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';

process.env.UPSTASH_REDIS_REST_URL = 'https://redis.upstash.test';
process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';

async function run() {
  const { checkRateLimitAsync, rateLimitResponseAsync } = await import('../lib/rateLimit');
  const originalFetch = globalThis.fetch;

  try {
    let count = 0;
    globalThis.fetch = async (input, init) => {
      const url = String(input);
      assert.equal(url, 'https://redis.upstash.test/pipeline');
      assert.equal((init?.headers as Record<string, string>)?.Authorization, 'Bearer test-token');
      count += 1;
      return new Response(
        JSON.stringify([
          { result: count },
          { result: count === 1 ? 1 : 0 },
          { result: 45_000 },
        ]),
        { status: 200 },
      );
    };

    const request = new NextRequest('http://localhost/api/test', {
      headers: { 'x-vercel-forwarded-for': '203.0.113.10' },
    });

    const first = await checkRateLimitAsync(request, 'redis-test', 1, 60_000);
    assert.equal(first.allowed, true);
    assert.equal(first.retryAfter, 45);

    const blocked = await rateLimitResponseAsync(request, 'redis-test', 1, 60_000, 'too many');
    assert.ok(blocked);
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get('Retry-After'), '45');

    console.log('Upstash Redis rate-limit verification passed.');
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
