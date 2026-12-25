import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const token = cookieStore.get('codeforge_session')?.value;
  const session = token ? verifyToken(token) : null;

  if (!session?.userId || session.role !== 'ADMIN') {
    redirect('/login');
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { role: true, tokenVersion: true },
  });

  const tokenVersion = session.tokenVersion ?? 0;
  if (!user || user.role !== 'ADMIN' || user.tokenVersion !== tokenVersion) {
    redirect('/login');
  }

  return <>{children}</>;
}
