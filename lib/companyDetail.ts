import { prisma } from '@/lib/prisma';
import { VISIBLE_PROBLEMS } from '@/lib/hiddenProblems';
import { getTtlCached } from '@/lib/ttlCache';

export interface CompanyProblemItem {
  id: string;
  slug: string;
  title: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  /** Null until somebody has submitted a solution. */
  acceptanceRate: number | null;
  topicTags: string[];
}

/** Resolves to null when the company does not exist or has no problems. */
export function getCompanyDetail(slug: string) {
  const slugName = slug.toLowerCase();
  const companyName = slugName.charAt(0).toUpperCase() + slugName.slice(1);

  return getTtlCached(`public:company:${slugName}:v3`, 30_000, async () => {
    // Find matching company in DB
    const dbCompany = await prisma.company.findFirst({
      where: {
        name: {
          equals: companyName,
        },
      },
      include: {
        companyProblems: {
          where: { problem: VISIBLE_PROBLEMS },
          include: {
            problem: {
              select: {
                id: true,
                slug: true,
                title: true,
                difficulty: true,
                topicTags: true,
              },
            },
          },
          orderBy: { problem: { title: 'asc' } },
        },
      },
    });

  // Also query problems that mention this company tag in problem.companyTags
    const taggedProblems = await prisma.problem.findMany({
      where: {
        ...VISIBLE_PROBLEMS,
        companyTags: {
          contains: companyName,
        },
      },
      take: 20,
      select: {
        id: true,
        slug: true,
        title: true,
        difficulty: true,
        topicTags: true,
      },
    });

    const sourceProblems = dbCompany && dbCompany.companyProblems.length > 0
      ? dbCompany.companyProblems.map((companyProblem) => companyProblem.problem)
      : taggedProblems;

    if (sourceProblems.length === 0) return null;

    const problemIds = sourceProblems.map((problem) => problem.id);
    const submissionGroups = await prisma.submission.groupBy({
      by: ['problemId', 'status'],
      where: { problemId: { in: problemIds } },
      _count: { _all: true },
    });
    const submissionStats = new Map<string, { total: number; accepted: number }>();
    for (const group of submissionGroups) {
      const stats = submissionStats.get(group.problemId) || { total: 0, accepted: 0 };
      stats.total += group._count._all;
      if (group.status === 'Accepted') stats.accepted += group._count._all;
      submissionStats.set(group.problemId, stats);
    }

    const problemList: CompanyProblemItem[] = sourceProblems.map((problem) => {
      let tags: string[] = [];
      try {
        const parsed = JSON.parse(problem.topicTags || '[]');
        tags = Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        tags = [];
      }
      const stats = submissionStats.get(problem.id) || { total: 0, accepted: 0 };
      return {
        id: problem.id,
        slug: problem.slug,
        title: problem.title,
        difficulty: problem.difficulty as 'EASY' | 'MEDIUM' | 'HARD',
        acceptanceRate: stats.total > 0 ? Math.round((stats.accepted / stats.total) * 1000) / 10 : null,
        topicTags: tags,
      };
    });

    return {
      company: {
        id: dbCompany?.id || slugName,
        name: dbCompany?.name || companyName,
        slug: slugName,
        logo: `/companies/${slugName}.svg`,
        description: dbCompany?.description || `${companyName} Top Interview Questions & System Design Prep`,
        problemCount: problemList.length,
      },
      problems: problemList,
    };
  });
}

export type CompanyDetailData = NonNullable<Awaited<ReturnType<typeof getCompanyDetail>>>;
