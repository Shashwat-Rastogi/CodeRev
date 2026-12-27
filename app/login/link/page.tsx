import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { PENDING_LINK_COOKIE, readPendingLink } from '@/lib/oauthAccount';
import { LinkAccountForm } from './LinkAccountForm';

export const dynamic = 'force-dynamic';

export default async function LinkAccountPage() {
  const link = readPendingLink((await cookies()).get(PENDING_LINK_COOKIE)?.value);
  if (!link) redirect('/login?error=link_expired');
  return <LinkAccountForm email={link.email} providerName={link.provider === 'google' ? 'Google' : 'GitHub'} />;
}
