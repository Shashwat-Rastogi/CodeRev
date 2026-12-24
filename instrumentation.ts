import * as Sentry from '@sentry/nextjs';
import { logger } from '@/lib/logger';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { validateStartupEnv } = await import('@/lib/env');
    const result = validateStartupEnv();
    for (const warning of result.warnings) {
      logger.warn('env.startup_warning', { warning });
    }
    if (process.env.SENTRY_DSN?.trim()) {
      await import('./sentry.server.config');
    }
  } else if (process.env.NEXT_RUNTIME === 'edge') {
    if (process.env.SENTRY_DSN?.trim()) {
      await import('./sentry.edge.config');
    }
  }
}

export function onRequestError(
  err: unknown,
  request: Parameters<typeof Sentry.captureRequestError>[1],
  context: Parameters<typeof Sentry.captureRequestError>[2],
) {
  logger.error('next.request_error', {
    path: request.path,
    method: request.method,
    routerKind: context.routerKind,
    routePath: context.routePath,
    routeType: context.routeType,
    error: err,
  });
  if (process.env.SENTRY_DSN?.trim()) {
    Sentry.captureRequestError(err, request, context);
  }
}
