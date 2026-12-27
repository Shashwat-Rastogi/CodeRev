import crypto from 'crypto';
import type { User } from '@prisma/client';
import { hashPassword } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * Connects a Google or GitHub identity to the account that already uses its verified email.
 *
 * Accounts from before email verification may have been opened by somebody who never owned
 * the address. The provider has now proved who does, so the first connection retires the old
 * password and signs out every existing session.
 */
export function linkOAuthIdentity(existing: User, identity: { googleId: string } | { githubId: string }): Promise<User> {
  const firstProvider = !existing.googleId && !existing.githubId;
  return prisma.user.update({
    where: { id: existing.id },
    data: {
      ...identity,
      ...(firstProvider
        ? { passwordHash: hashPassword(crypto.randomUUID()), tokenVersion: { increment: 1 } }
        : {}),
    },
  });
}
