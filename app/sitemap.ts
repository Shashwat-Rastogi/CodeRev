import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';
import { DSA_TOPICS } from '@/lib/topics';

export const dynamic = 'force-dynamic';

const STATIC_ROUTES: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  priority: number;
}> = [
  { path: '/', changeFrequency: 'weekly', priority: 1.0 },
  { path: '/problems', changeFrequency: 'daily', priority: 0.9 },
  { path: '/contests', changeFrequency: 'daily', priority: 0.9 },
  { path: '/company', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/company/system-design', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/leaderboard', changeFrequency: 'daily', priority: 0.8 },
  { path: '/visualizer', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/pattern-drill', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/mock-interview', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/revision', changeFrequency: 'daily', priority: 0.7 },
  { path: '/privacy', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/terms', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/account-deletion', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/contact', changeFrequency: 'yearly', priority: 0.4 },
];

const FALLBACK_COMPANY_SLUGS = [
  'google',
  'amazon',
  'microsoft',
  'meta',
  'apple',
  'netflix',
  'uber',
  'flipkart',
];

function resolveBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    'http://localhost:3000';
  try {
    return new URL(raw).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = resolveBaseUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    ...STATIC_ROUTES.map((route) => ({
      url: `${baseUrl}${route.path}`,
      lastModified: now,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })),
    ...DSA_TOPICS.map((topic) => ({
      url: `${baseUrl}/topics/${topic.slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];

  const companySlugs = new Set<string>(FALLBACK_COMPANY_SLUGS);

  try {
    const [problems, companies] = await Promise.all([
      prisma.problem.findMany({
        select: { slug: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.company.findMany({
        select: { name: true },
      }),
    ]);

    for (const company of companies) {
      const slug = company.name.trim().toLowerCase().replace(/\s+/g, '-');
      if (slug) companySlugs.add(slug);
    }

    for (const problem of problems) {
      entries.push({
        url: `${baseUrl}/problems/${encodeURIComponent(problem.slug)}`,
        lastModified: problem.createdAt ?? now,
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } catch {
  }

  for (const slug of companySlugs) {
    entries.push({
      url: `${baseUrl}/company/${encodeURIComponent(slug)}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    });
  }

  return entries;
}
