import assert from 'node:assert/strict';
import * as Sentry from '@sentry/nextjs';
import { logger } from '../lib/logger';

async function run() {
  const captured: Array<{ method: 'log' | 'warn' | 'error'; line: string }> = [];
  const origLog = console.log;
  const origWarn = console.warn;
  const origError = console.error;

  console.log = (msg?: unknown) => {
    captured.push({ method: 'log', line: String(msg) });
  };
  console.warn = (msg?: unknown) => {
    captured.push({ method: 'warn', line: String(msg) });
  };
  console.error = (msg?: unknown) => {
    captured.push({ method: 'error', line: String(msg) });
  };

  try {
    const circular: Record<string, unknown> = { label: 'node' };
    circular.self = circular;

    let deep: Record<string, unknown> = { leaf: 'ok' };
    for (let i = 0; i < 10; i++) {
      deep = { nested: deep };
    }

    const longString = 'x'.repeat(650);

    logger.info('obs.test_info', {
      timestamp: 'spoofed',
      level: 'error',
      event: 'spoofed',
      userId: 'u_123',
      password: 'plaintext-password',
      passwordHash: 'hashed-secret',
      token: 'jwt-token-value',
      secret: 'top-secret',
      authorization: 'Bearer abc',
      cookie: 'codeforge_session=xyz',
      apiKey: 'key-123',
      code: '123456',
      database_url: 'postgresql://user:pass@localhost:5432/db',
      dsn: 'https://key@example.ingest.sentry.io/1',
      nested: {
        PASSWORD: 'upper',
        SENTRY_DSN: 'https://secret@sentry.io/2',
        items: [{ api_key: 'nested-key', safe: 'ok' }],
      },
      longString,
      circular,
      deep,
    });

    logger.warn('obs.test_warn', { reason: 'rate_limit' });
    logger.error('obs.test_error', { error: new Error('Sample failure') });

    assert.equal(captured.length, 3);
    assert.equal(captured[0].method, 'log');
    assert.equal(captured[1].method, 'warn');
    assert.equal(captured[2].method, 'error');

    assert.ok(!captured[0].line.includes('\n'));
    const infoEntry = JSON.parse(captured[0].line) as Record<string, unknown>;
    assert.equal(infoEntry.level, 'info');
    assert.equal(infoEntry.event, 'obs.test_info');
    assert.notEqual(infoEntry.timestamp, 'spoofed');
    assert.equal(infoEntry.userId, 'u_123');

    assert.equal(infoEntry.password, '[REDACTED]');
    assert.equal(infoEntry.passwordHash, '[REDACTED]');
    assert.equal(infoEntry.token, '[REDACTED]');
    assert.equal(infoEntry.secret, '[REDACTED]');
    assert.equal(infoEntry.authorization, '[REDACTED]');
    assert.equal(infoEntry.cookie, '[REDACTED]');
    assert.equal(infoEntry.apiKey, '[REDACTED]');
    assert.equal(infoEntry.code, '[REDACTED]');
    assert.equal(infoEntry.database_url, '[REDACTED]');
    assert.equal(infoEntry.dsn, '[REDACTED]');

    const nested = infoEntry.nested as Record<string, unknown>;
    assert.equal(nested.PASSWORD, '[REDACTED]');
    assert.equal(nested.SENTRY_DSN, '[REDACTED]');
    const items = nested.items as Array<Record<string, unknown>>;
    assert.equal(items[0].api_key, '[REDACTED]');
    assert.equal(items[0].safe, 'ok');

    const truncated = String(infoEntry.longString);
    assert.ok(truncated.endsWith('...[truncated]'));
    assert.ok(truncated.length < longString.length);

    const circularOut = infoEntry.circular as Record<string, unknown>;
    assert.equal(circularOut.self, '[Circular]');
    assert.ok(JSON.stringify(infoEntry.deep).includes('[MAX_DEPTH]'));

    const warnEntry = JSON.parse(captured[1].line) as Record<string, unknown>;
    assert.equal(warnEntry.level, 'warn');
    assert.equal(warnEntry.event, 'obs.test_warn');

    const errorEntry = JSON.parse(captured[2].line) as Record<string, unknown>;
    assert.equal(errorEntry.level, 'error');
    assert.equal(errorEntry.event, 'obs.test_error');
    const serializedErr = errorEntry.error as Record<string, unknown>;
    assert.equal(serializedErr.message, 'Sample failure');

    const prevServerDsn = process.env.SENTRY_DSN;
    const prevClientDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
    delete process.env.SENTRY_DSN;
    delete process.env.NEXT_PUBLIC_SENTRY_DSN;

    try {
      await import('../sentry.server.config');
      await import('../sentry.edge.config');
      await import('../instrumentation-client');
      const { onRequestError } = await import('../instrumentation');

      assert.equal(Sentry.getClient(), undefined);

      await onRequestError(
        new Error('Request boom'),
        { path: '/api/health', method: 'GET', headers: {} },
        { routerKind: 'App Router', routePath: '/api/health', routeType: 'route' },
      );

      assert.equal(captured.length, 4);
      const reqErrEntry = JSON.parse(captured[3].line) as Record<string, unknown>;
      assert.equal(reqErrEntry.level, 'error');
      assert.equal(reqErrEntry.event, 'next.request_error');
      assert.equal(reqErrEntry.path, '/api/health');
    } finally {
      if (prevServerDsn !== undefined) process.env.SENTRY_DSN = prevServerDsn;
      if (prevClientDsn !== undefined) process.env.NEXT_PUBLIC_SENTRY_DSN = prevClientDsn;
    }
  } finally {
    console.log = origLog;
    console.warn = origWarn;
    console.error = origError;
  }

  console.log('Observability verification: structured logging, redaction, truncation, and Sentry no-op guards passed.');
}

run().catch((error) => {
  console.error('Observability verification failed:', error);
  process.exit(1);
});
