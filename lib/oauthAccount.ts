import crypto from 'crypto';
import { NextResponse } from 'next/server';
import type { User } from '@prisma/client';
import { hashPassword, signDetached } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export type OAuthProvider = 'google' | 'github';

export interface OAuthIdentity {
  provider: OAuthProvider;
  providerId: string;
}

export interface PendingLink extends OAuthIdentity {
  accountId: string;
  email: string;
  tokenVersion: number;
  expiresAt: number;
}

export const PENDING_LINK_COOKIE = 'codeforge_pending_link';
const PENDING_LINK_SECONDS = 15 * 60;
const PURPOSE = 'oauth-link';

const identityField = ({ provider, providerId }: OAuthIdentity) =>
  provider === 'google' ? { googleId: providerId } : { githubId: providerId };

/**
 * Connects a Google or GitHub identity to the account that already uses its verified email.
 *
 * Accounts from before email verification may have been opened by somebody who never owned
 * the address. So the first connection needs the account's password, or a new one that
 * replaces it. Returns null while that is still missing: nothing has changed then.
 */
export async function linkOAuthIdentity(existing: User, identity: OAuthIdentity): Promise<User | null> {
  if (!existing.googleId && !existing.githubId) return null;
  return prisma.user.update({ where: { id: existing.id }, data: identityField(identity) });
}

/** Sends the visitor to the page that asks for the password, remembering what the provider proved. */
export function askForPassword(baseUrl: string, existing: User, identity: OAuthIdentity, returnTo: string): NextResponse {
  const response = NextResponse.redirect(`${baseUrl}/login/link?next=${encodeURIComponent(returnTo)}`);
  response.cookies.delete(`codeforge_${identity.provider}_state`);
  response.cookies.set(PENDING_LINK_COOKIE, createPendingLink(existing, identity), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: PENDING_LINK_SECONDS,
    path: '/',
  });
  return response;
}

export function createPendingLink(existing: User, identity: OAuthIdentity): string {
  const link: PendingLink = {
    ...identity,
    accountId: existing.id,
    email: existing.email,
    tokenVersion: existing.tokenVersion,
    expiresAt: Date.now() + PENDING_LINK_SECONDS * 1000,
  };
  const payload = Buffer.from(JSON.stringify(link)).toString('base64url');
  return `${payload}.${signDetached(PURPOSE, payload)}`;
}

export function readPendingLink(token: string | undefined): PendingLink | null {
  const [payload, signature, extra] = (token ?? '').split('.');
  if (!payload || !signature || extra !== undefined) return null;
  try {
    const expected = Buffer.from(signDetached(PURPOSE, payload));
    const actual = Buffer.from(signature);
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null;
    const link = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as PendingLink;
    return link.expiresAt > Date.now() ? link : null;
  } catch {
    return null;
  }
}

/**
 * Finishes a pending link once the password was checked. With `newPassword` the old password
 * stops working and every other session ends. Returns null if the account changed meanwhile.
 */
export async function completePendingLink(link: PendingLink, newPassword?: string): Promise<User | null> {
  const updated = await prisma.user.updateMany({
    where: { id: link.accountId, tokenVersion: link.tokenVersion, googleId: null, githubId: null },
    data: {
      ...identityField(link),
      ...(newPassword ? { passwordHash: hashPassword(newPassword), tokenVersion: { increment: 1 } } : {}),
    },
  });
  return updated.count === 1 ? prisma.user.findUnique({ where: { id: link.accountId } }) : null;
}
