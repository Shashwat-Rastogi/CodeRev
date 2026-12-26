import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const company = await prisma.company
    .findFirst({
      where: { name: { equals: slug, mode: 'insensitive' } },
      select: { name: true, description: true },
    })
    .catch(() => null);

  const displayName = company?.name || slug.charAt(0).toUpperCase() + slug.slice(1);
  return {
    title: `${displayName} Interview Questions`,
    description:
      company?.description ||
      `Practice ${displayName} DSA and coding interview questions tagged by difficulty and topic on CodeRev.`,
    alternates: {
      canonical: `/company/${slug}`,
    },
  };
}

export default function CompanyDetailLayout({ children }: { children: React.ReactNode }) {
  return children;
}
