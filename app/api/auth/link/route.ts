import { NextRequest, NextResponse } from 'next/server';
import { setSessionCookie, signToken, verifyPassword } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { completePendingLink, PENDING_LINK_COOKIE, readPendingLink } from '@/lib/oauthAccount';
import { prisma } from '@/lib/prisma';
import { rateLimitByKeyAsync } from '@/lib/rateLimit';
import { invalidRequestResponse, readJsonObject } from '@/lib/request';

export const dynamic = 'force-dynamic';

const expired = () =>
  NextResponse.json({ error: 'This step has expired. Please continue with Google or GitHub again.' }, { status: 400 });

/** Connects Google or GitHub to an older password account, after its password or a replacement is given. */
export async function POST(req: NextRequest) {
  try {
    const link = readPendingLink(req.cookies.get(PENDING_LINK_COOKIE)?.value);
    if (!link) return expired();

    const { password, newPassword } = await readJsonObject(req);
    const limited = await rateLimitByKeyAsync(
      link.accountId,
      'auth:link',
      10,
      15 * 60 * 1000,
      'Too many attempts for this account. Please try again later.',
    );
    if (limited) return limited;

    if (newPassword !== undefined) {
      if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
        return NextResponse.json({ error: 'New password must be between 8 and 128 characters long' }, { status: 400 });
      }
    } else {
      const account = await prisma.user.findUnique({ where: { id: link.accountId }, select: { passwordHash: true } });
      if (!account) return expired();
      if (typeof password !== 'string' || password.length > 128 || !verifyPassword(password, account.passwordHash)) {
        return NextResponse.json({ error: 'That password is not right' }, { status: 401 });
      }
    }

    const user = await completePendingLink(link, newPassword);
    if (!user) return expired();

    logger.info('auth.link.succeeded', { userId: user.id, provider: link.provider, passwordReplaced: newPassword !== undefined });
    const response = NextResponse.json({ success: true });
    response.cookies.delete(PENDING_LINK_COOKIE);
    return setSessionCookie(response, signToken(user));
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    logger.error('auth.link.error', { error });
    return NextResponse.json({ error: 'Sign-in is temporarily unavailable. Please try again shortly.' }, { status: 500 });
  }
}
