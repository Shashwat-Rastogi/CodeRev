import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword, verifyPassword, setSessionCookie, signToken } from '@/lib/auth';
import { checkRateLimitAsync, rateLimitByKeyAsync } from '@/lib/rateLimit';
import { logger } from '@/lib/logger';
import { invalidRequestResponse, isEmailAddress, readJsonObject } from '@/lib/request';

export const dynamic = 'force-dynamic';

/** Checked when no account matches, so response time does not reveal which emails have one. */
let decoyHash: string | undefined;

export async function POST(req: NextRequest) {
  try {
    const requestLimit = await checkRateLimitAsync(req, 'auth:password-login', 10, 15 * 60 * 1000);
    if (!requestLimit.allowed) {
      logger.warn('auth.login.rate_limited', { retryAfter: requestLimit.retryAfter });
      return NextResponse.json(
        { error: 'Too many sign-in attempts. Please try again later.', retryAfter: requestLimit.retryAfter },
        { status: 429, headers: { 'Retry-After': String(requestLimit.retryAfter) } },
      );
    }
    const body = await readJsonObject(req);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'A valid sign-in request is required' }, { status: 400 });
    }
    const { email, password } = body;

    if (typeof email !== 'string' || typeof password !== 'string') {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!isEmailAddress(cleanEmail) || password.length > 128) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const emailLimit = await rateLimitByKeyAsync(
      cleanEmail,
      'auth:password-login:email',
      10,
      15 * 60 * 1000,
      'Too many sign-in attempts for this account. Please try again later.',
    );
    if (emailLimit) return emailLimit;

    // Find user
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (!user) {
      verifyPassword(password, (decoyHash ??= hashPassword(crypto.randomUUID())));
      logger.warn('auth.login.failed', { reason: 'user_not_found' });
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Verify password
    const isPasswordValid = verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      logger.warn('auth.login.failed', { userId: user.id, reason: 'invalid_password' });
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    const token = signToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: user.tokenVersion,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });

    logger.info('auth.login.succeeded', { userId: user.id, role: user.role });

    return setSessionCookie(response, token);
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    logger.error('auth.login.error', { error });
    return NextResponse.json(
      { error: 'Sign-in is temporarily unavailable. Please try again shortly.' },
      { status: 500 }
    );
  }
}
