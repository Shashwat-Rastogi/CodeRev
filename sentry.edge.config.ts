import * as Sentry from '@sentry/nextjs';

const dsn = process.env.SENTRY_DSN?.trim() || '';

if (dsn) {
  Sentry.init({
    dsn,
    enabled: Boolean(dsn),
    tracesSampleRate: 0.1,
    sendDefaultPii: false,
  });
}
