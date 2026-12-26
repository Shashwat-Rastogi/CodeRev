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
    let locked: boolean;
    try {
      const acquired = await redisCommand(upstash, ['SET', redisKey, '__PENDING__', 'PX', LOCK_TTL_MS, 'NX']);
      if (acquired !== 'OK') {
        const existing = await redisCommand(upstash, ['GET', redisKey]);
        if (typeof existing !== 'string' || existing === '__PENDING__') return inProgressResponse();
        return replayResponse(JSON.parse(existing) as StoredResponse);
      }
      locked = true;
    } catch (error) {
      console.warn('[idempotency] Upstash Redis unavailable, falling back to memory:', error);
      locked = false;
    }
    // The handler runs outside the try block above: a failure in it, or while storing
    // its response, must never fall through to the memory path and run it twice.
    if (locked) {
      const store = (command: unknown[]) => redisCommand(upstash, command).catch((error) => {
        console.warn('[idempotency] could not store the response:', error);
      });
      return runAndStore(handler, {
        save: (stored) => store(['SET', redisKey, JSON.stringify(stored), 'PX', RESPONSE_TTL_MS]),
        release: () => store(['DEL', redisKey]),
      });
    }
  }

  const now = Date.now();
  const existing = memoryStore.get(redisKey);
  if (existing && existing.expiresAt > now) {
    if (existing.state === 'pending') return inProgressResponse();
    if (existing.response) return replayResponse(existing.response);
  }

  purgeExpiredMemory(now);
  memoryStore.set(redisKey, { state: 'pending', expiresAt: now + LOCK_TTL_MS });
  return runAndStore(handler, {
    save: async (response) => {
      memoryStore.set(redisKey, { state: 'completed', expiresAt: Date.now() + RESPONSE_TTL_MS, response });
    },
    release: async () => {
      memoryStore.delete(redisKey);
    },
  });
}

function inProgressResponse(): NextResponse {
  return NextResponse.json(
    { error: 'A request with this Idempotency-Key is already in progress.' },
    { status: 409 },
  );
}

async function runAndStore(
  handler: () => Promise<NextResponse>,
  storage: { save: (response: StoredResponse) => Promise<unknown>; release: () => Promise<unknown> },
): Promise<NextResponse> {
  let response: NextResponse;
  try {
    response = await handler();
  } catch (error) {
    await storage.release();
    throw error;
  }
  const body = response.status < 500 ? await response.clone().json().catch(() => null) : null;
  if (body === null) await storage.release();
  else await storage.save({ status: response.status, body });
  return response;
}
