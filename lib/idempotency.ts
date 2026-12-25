import { NextRequest, NextResponse } from 'next/server';

interface StoredResponse {
  status: number;
  body: unknown;
}

interface MemoryEntry {
  state: 'pending' | 'completed';
  expiresAt: number;
  response?: StoredResponse;
}

const memoryStore = new Map<string, MemoryEntry>();
const MAX_MEMORY_ENTRIES = 2_000;
const LOCK_TTL_MS = 60_000;
const RESPONSE_TTL_MS = 24 * 60 * 60 * 1000;

function extractKey(request: NextRequest): string | null {
  const raw = request.headers.get('idempotency-key')?.trim();
  if (!raw || raw.length < 8 || raw.length > 128) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(raw)) return null;
  return raw;
}

function getUpstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, '');
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url, token };
}

async function redisCommand(
  config: { url: string; token: string },
  command: unknown[],
): Promise<unknown> {
  const response = await fetch(config.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.token}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(3000),
    body: JSON.stringify(command),
  });
  if (!response.ok) {
    throw new Error(`Upstash Redis HTTP ${response.status}`);
  }
  const payload = (await response.json()) as { result?: unknown };
  return payload.result;
}

function replayResponse(stored: StoredResponse): NextResponse {
  return NextResponse.json(stored.body, {
    status: stored.status,
    headers: { 'X-Idempotent-Replay': 'true' },
  });
}

function purgeExpiredMemory(now: number) {
  if (memoryStore.size < MAX_MEMORY_ENTRIES) return;
  for (const [k, v] of memoryStore) {
    if (v.expiresAt <= now) memoryStore.delete(k);
  }
  if (memoryStore.size >= MAX_MEMORY_ENTRIES) memoryStore.clear();
}

export async function withIdempotency(
  request: NextRequest,
  scope: string,
  handler: () => Promise<NextResponse>,
): Promise<NextResponse> {
  const key = extractKey(request);
  if (!key) return handler();

  const redisKey = `idempotency:${scope}:${key}`;
  const upstash = getUpstashConfig();

  if (upstash) {
    try {
      const acquired = await redisCommand(upstash, ['SET', redisKey, '__PENDING__', 'PX', LOCK_TTL_MS, 'NX']);
      if (acquired !== 'OK') {
        const existing = await redisCommand(upstash, ['GET', redisKey]);
        if (existing === '__PENDING__' || existing === null) {
          return NextResponse.json(
            { error: 'A request with this Idempotency-Key is already in progress.' },
            { status: 409 },
          );
        }
        if (typeof existing === 'string') {
          try {
            const parsed = JSON.parse(existing) as StoredResponse;
            return replayResponse(parsed);
          } catch {
          }
        }
      }

      try {
        const response = await handler();
        if (response.status < 500) {
          const cloned = response.clone();
          const body = await cloned.json().catch(() => null);
          if (body !== null) {
            await redisCommand(upstash, [
              'SET',
              redisKey,
              JSON.stringify({ status: response.status, body }),
              'PX',
              RESPONSE_TTL_MS,
            ]);
          } else {
            await redisCommand(upstash, ['DEL', redisKey]);
          }
        } else {
          await redisCommand(upstash, ['DEL', redisKey]);
        }
        return response;
      } catch (err) {
        await redisCommand(upstash, ['DEL', redisKey]).catch(() => undefined);
        throw err;
      }
    } catch (error) {
      console.warn('[idempotency] Upstash Redis unavailable, falling back to memory:', error);
    }
  }

  const now = Date.now();
  const existing = memoryStore.get(redisKey);
  if (existing && existing.expiresAt > now) {
    if (existing.state === 'pending') {
      return NextResponse.json(
        { error: 'A request with this Idempotency-Key is already in progress.' },
        { status: 409 },
      );
    }
    if (existing.response) {
      return replayResponse(existing.response);
    }
  }

  purgeExpiredMemory(now);
  memoryStore.set(redisKey, { state: 'pending', expiresAt: now + LOCK_TTL_MS });

  try {
    const response = await handler();
    if (response.status < 500) {
      const cloned = response.clone();
      const body = await cloned.json().catch(() => null);
      if (body !== null) {
        memoryStore.set(redisKey, {
          state: 'completed',
          expiresAt: Date.now() + RESPONSE_TTL_MS,
          response: { status: response.status, body },
        });
      } else {
        memoryStore.delete(redisKey);
      }
    } else {
      memoryStore.delete(redisKey);
    }
    return response;
  } catch (err) {
    memoryStore.delete(redisKey);
    throw err;
  }
}
