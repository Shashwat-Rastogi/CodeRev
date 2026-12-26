import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const problem = await prisma.problem
    .findFirst({
      where: { OR: [{ slug: id }, { id }] },
      select: { title: true, slug: true, difficulty: true },
    })
    .catch(() => null);

  if (!problem) {
    return {
      title: 'Problem Workspace',
      alternates: { canonical: `/problems/${id}` },
    };
  }

  return {
    title: `${problem.title} (${problem.difficulty})`,
    description: `Solve ${problem.title} on CodeRev in Python, C++, JavaScript, Java, or Go with automated mistake diagnosis and spaced repetition.`,
    alternates: {
      canonical: `/problems/${problem.slug}`,
    },
  };
}

export default function ProblemDetailLayout({ children }: { children: React.ReactNode }) {
  return children;
}
