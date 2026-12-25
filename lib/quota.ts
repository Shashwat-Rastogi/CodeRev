import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';

const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
const memoryQuota = new Map<string, { count: number; resetAt: number }>();

function quotaIdentity(request: NextRequest): string {
  const session = getSessionFromRequest(request);
  if (session?.userId) return `user:${session.userId}`;
  const vercelIp = request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  const forwardedIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return `ip:${vercelIp || forwardedIp || 'local-client'}`;
}

export async function checkDailyQuota(
  request: NextRequest,
  scope: string,
  dailyLimit: number,
): Promise<{ allowed: boolean; retryAfter: number }> {
  const identity = quotaIdentity(request);
  const dayKey = new Date().toISOString().slice(0, 10);
  const key = `quota:${scope}:${dayKey}:${identity}`;

  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, '');
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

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
          ['INCR', key],
          ['PEXPIRE', key, DAILY_WINDOW_MS, 'NX'],
          ['PTTL', key],
        ]),
      });
      if (response.ok) {
        const results = (await response.json()) as Array<{ result?: number }>;
        const count = Number(results?.[0]?.result ?? 1);
        const pttl = Number(results?.[2]?.result ?? DAILY_WINDOW_MS);
        return {
          allowed: count <= dailyLimit,
          retryAfter: Math.max(1, Math.ceil((pttl > 0 ? pttl : DAILY_WINDOW_MS) / 1000)),
        };
      }
    } catch (error) {
      console.warn('[quota] Upstash Redis unavailable, falling back to memory:', error);
    }
  }

  const now = Date.now();
  const existing = memoryQuota.get(key);
  if (!existing || existing.resetAt <= now) {
    if (memoryQuota.size >= 5000) memoryQuota.clear();
    memoryQuota.set(key, { count: 1, resetAt: now + DAILY_WINDOW_MS });
    return { allowed: true, retryAfter: Math.ceil(DAILY_WINDOW_MS / 1000) };
  }
  existing.count += 1;
  return {
    allowed: existing.count <= dailyLimit,
    retryAfter: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export async function dailyQuotaResponse(
  request: NextRequest,
  scope: string,
  dailyLimit: number,
  message = 'Daily usage quota reached. Please try again tomorrow.',
): Promise<NextResponse | null> {
  const result = await checkDailyQuota(request, scope, dailyLimit);
  if (result.allowed) return null;
  return NextResponse.json(
    { error: message, retryAfter: result.retryAfter },
    { status: 429, headers: { 'Retry-After': String(result.retryAfter) } },
  );
}
