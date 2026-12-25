import { NextResponse } from 'next/server';
import { hasConfiguredEmailVerification } from '@/lib/email';
import { isEmailOtpEnabled } from '@/lib/features';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

function healthResponse(
  body: Record<string, unknown>,
  status: number,
) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}

export async function GET() {
  const hasDatabase = Boolean(process.env.DATABASE_URL?.trim());
  const hasJwtSecret = Boolean(process.env.JWT_SECRET?.trim());
  const emailOtpEnabled = isEmailOtpEnabled();
  const hasEmailVerification = hasConfiguredEmailVerification();
  const requiresEmailVerification = process.env.NODE_ENV === 'production' && emailOtpEnabled;

  if (!hasDatabase || !hasJwtSecret || (requiresEmailVerification && !hasEmailVerification)) {
    logger.warn('health.not_ready', {
      hasDatabase,
      hasJwtSecret,
      hasEmailVerification,
      emailOtpEnabled,
    });
    return healthResponse(
      {
        status: 'not_ready',
        checks: {
          database: hasDatabase ? 'configured' : 'missing',
          authentication: hasJwtSecret ? 'configured' : 'missing',
          emailVerification: !emailOtpEnabled
            ? 'disabled'
            : hasEmailVerification
            ? 'configured'
            : 'missing',
        },
      },
      503,
    );
  }

  try {
    const { prisma } = await import('@/lib/prisma');
    await prisma.$queryRaw`SELECT 1`;

    return healthResponse({
      status: 'ok',
      checks: {
        database: 'ok',
        authentication: 'configured',
        emailVerification: !emailOtpEnabled
          ? 'disabled'
          : hasEmailVerification
          ? 'configured'
          : 'dev_fallback',
      },
    }, 200);
  } catch (error: unknown) {
    logger.error('health.database_probe_failed', {
      error: error instanceof Error ? error.message : 'unknown error',
    });
    return healthResponse(
      {
        status: 'not_ready',
        checks: {
          database: 'unavailable',
          authentication: 'configured',
          emailVerification: hasEmailVerification ? 'configured' : 'missing',
        },
      },
      503,
    );
  }
}
