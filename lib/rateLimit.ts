import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

function clientAddress(request: NextRequest): string {
  const session = getSessionFromRequest(request);
  if (session?.userId) return `user:${session.userId}`;
  const vercelAddress = request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  const forwardedAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = request.headers.get('x-real-ip')?.trim();
  return vercelAddress || forwardedAddress || realIp || 'local-client';
}

/** Drops finished windows first, then the oldest ones, so a flood cannot reset everyone's limits at once. */
function makeRoom(now: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  for (const key of buckets.keys()) {
    if (buckets.size < MAX_BUCKETS) return;
    buckets.delete(key);
  }
}

export function checkRateLimit(
  request: NextRequest,
  scope: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const key = `${scope}:${clientAddress(request)}`;
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    makeRoom(now);
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfter: Math.ceil(windowMs / 1000) };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    retryAfter: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export async function checkRateLimitAsync(
  request: NextRequest,
  scope: string,
  limit: number,
  windowMs: number,
): Promise<{ allowed: boolean; retryAfter: number }> {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, '');
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!upstashUrl || !upstashToken) {
    return checkRateLimit(request, scope, limit, windowMs);
  }

  const key = `ratelimit:${scope}:${clientAddress(request)}`;

  try {
    const response = await fetch(`${upstashUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${upstashToken}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(3000),
      body: JSON.stringify([
        ['INCR', key],
        ['PEXPIRE', key, windowMs, 'NX'],
        ['PTTL', key],
      ]),
    });

    if (!response.ok) {
      throw new Error(`Upstash Redis HTTP ${response.status}`);
    }

    const results = (await response.json()) as Array<{ result?: number; error?: string }>;
    const count = Number(results?.[0]?.result ?? 1);
    const pttl = Number(results?.[2]?.result ?? windowMs);
    const retryAfter = Math.max(1, Math.ceil((pttl > 0 ? pttl : windowMs) / 1000));

    return {
      allowed: count <= limit,
      retryAfter,
    };
  } catch (error: unknown) {
    console.warn('[rateLimit] Upstash Redis unavailable, falling back to in-memory limiter:', error);
    return checkRateLimit(request, scope, limit, windowMs);
  }
}

export function rateLimitResponse(
  request: NextRequest,
  scope: string,
  limit: number,
  windowMs: number,
  message = 'Request rate limit reached. Please try again shortly.',
): NextResponse | null {
  const result = checkRateLimit(request, scope, limit, windowMs);
  if (result.allowed) return null;
  return NextResponse.json(
    { error: message, retryAfter: result.retryAfter },
    { status: 429, headers: { 'Retry-After': String(result.retryAfter) } },
  );
}

export async function rateLimitByKeyAsync(
  identityKey: string,
  scope: string,
  limit: number,
  windowMs: number,
  message = 'Request rate limit reached. Please try again shortly.',
): Promise<NextResponse | null> {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, '');
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  const key = `${scope}:${identityKey}`;

  if (upstashUrl && upstashToken) {
    try {
      const response = await fetch(`${upstashUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(3000),
        body: JSON.stringify([
          ['INCR', `ratelimit:${key}`],
          ['PEXPIRE', `ratelimit:${key}`, windowMs, 'NX'],
          ['PTTL', `ratelimit:${key}`],
        ]),
      });
      if (response.ok) {
        const results = (await response.json()) as Array<{ result?: number }>;
        const count = Number(results?.[0]?.result ?? 1);
        const pttl = Number(results?.[2]?.result ?? windowMs);
        const retryAfter = Math.max(1, Math.ceil((pttl > 0 ? pttl : windowMs) / 1000));
        if (count > limit) {
          return NextResponse.json(
            { error: message, retryAfter },
            { status: 429, headers: { 'Retry-After': String(retryAfter) } },
          );
        }
        return null;
      }
    } catch (error) {
      console.warn('[rateLimit] Upstash Redis unavailable, falling back to in-memory limiter:', error);
    }
  }

  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    makeRoom(now);
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  existing.count += 1;
  if (existing.count > limit) {
    const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return NextResponse.json(
      { error: message, retryAfter },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } },
    );
  }
  return null;
}

export async function rateLimitResponseAsync(
  request: NextRequest,
  scope: string,
  limit: number,
  windowMs: number,
  message = 'Request rate limit reached. Please try again shortly.',
): Promise<NextResponse | null> {
  const result = await checkRateLimitAsync(request, scope, limit, windowMs);
  if (result.allowed) return null;
  return NextResponse.json(
    { error: message, retryAfter: result.retryAfter },
    { status: 429, headers: { 'Retry-After': String(result.retryAfter) } },
  );
}
