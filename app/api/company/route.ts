import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTtlCached } from '@/lib/ttlCache';

export const dynamic = 'force-dynamic';

export interface CompanySummary {
  id: string;
  name: string;
  slug: string;
  logo: string;
  description: string;
  problemCount: number | null;
  countUnavailable?: boolean;
}

const TARGET_COMPANIES: Omit<CompanySummary, 'problemCount' | 'countUnavailable'>[] = [
  {
    id: 'google',
    name: 'Google',
    slug: 'google',
    logo: '/companies/google.svg',
    description: 'Search, Cloud, Android & Tech Innovations',
  },
  {
    id: 'amazon',
    name: 'Amazon',
    slug: 'amazon',
    logo: '/companies/amazon.svg',
    description: 'E-Commerce, AWS Cloud Infrastructure & Logistics',
  },
  {
    id: 'microsoft',
    name: 'Microsoft',
    slug: 'microsoft',
    logo: '/companies/microsoft.svg',
    description: 'Windows OS, Azure Cloud, Developer Tools',
  },
  {
    id: 'meta',
    name: 'Meta',
    slug: 'meta',
    logo: '/companies/meta.svg',
    description: 'Social Platforms, AR/VR, Distributed Infrastructure',
  },
  {
    id: 'apple',
    name: 'Apple',
    slug: 'apple',
    logo: '/companies/apple.svg',
    description: 'Consumer Hardware, iOS Ecosystem, Metal & Services',
  },
  {
    id: 'netflix',
    name: 'Netflix',
    slug: 'netflix',
    logo: '/companies/netflix.svg',
    description: 'Streaming Media, Recommendation Engines & Edge Services',
  },
  {
    id: 'uber',
    name: 'Uber',
    slug: 'uber',
    logo: '/companies/uber.svg',
    description: 'Global Ridesharing, Geospatial Indexing & Logistics',
  },
  {
    id: 'flipkart',
    name: 'Flipkart',
    slug: 'flipkart',
    logo: '/companies/flipkart.svg',
    description: 'E-Commerce, Supply Chain Management & High-QPS Microservices',
  },
];

export async function GET(req: NextRequest) {
  try {
    const companies = await getTtlCached('public:companies:v2', 30_000, async () => {
      try {
        const dbCompanies = await prisma.company.findMany({
          include: {
            _count: {
              select: { companyProblems: true },
            },
          },
        });

        if (dbCompanies && dbCompanies.length > 0) {
          const dbMap = new Map(dbCompanies.map((c) => [c.name.toLowerCase(), c]));
          return TARGET_COMPANIES.map((seed): CompanySummary => {
            const dbComp = dbMap.get(seed.name.toLowerCase());
            const count = typeof dbComp?._count.companyProblems === 'number' ? dbComp._count.companyProblems : null;
            return {
              id: dbComp?.id || seed.id,
              name: seed.name,
              slug: seed.slug,
              logo: seed.logo,
              description: dbComp?.description || seed.description,
              problemCount: count,
              countUnavailable: count === null,
            };
          });
        }
      } catch (err) {
        console.warn('Database company query failed, returning unavailable counts:', err);
      }

      return TARGET_COMPANIES.map((seed): CompanySummary => ({
        ...seed,
        problemCount: null,
        countUnavailable: true,
      }));
    });

    return NextResponse.json({ companies });
  } catch (error: unknown) {
    console.error('Error in /api/company:', error);
    return NextResponse.json(
      {
        companies: TARGET_COMPANIES.map((seed): CompanySummary => ({
          ...seed,
          problemCount: null,
          countUnavailable: true,
        })),
      },
      { status: 503 },
    );
  }
}
