import { prisma } from '@/lib/prisma';
import { VISIBLE_PROBLEMS } from '@/lib/hiddenProblems';
import { Prisma } from '@prisma/client';
import { VISUALIZED_SLUGS } from '@/lib/visualizerCatalog';
import { getFallbackProblems } from '@/lib/catalogFallback';

export interface ProblemListQuery {
  difficulty?: string;
  topic?: string;
  company?: string;
  search?: string;
  ids?: string[];
  visualizedOnly?: boolean;
  solved?: string | null;
  userId?: string | null;
  page: number;
  limit: number;
  prioritizeVisualizers?: boolean;
}

export async function listProblems({
  difficulty,
  topic,
  company,
  search,
  ids = [],
  visualizedOnly = false,
  solved = null,
  userId = null,
  page,
  limit,
  prioritizeVisualizers = false,
}: ProblemListQuery) {
  try {
    // Fetch user solved problem IDs if userId provided
    let solvedProblemIds = new Set<string>();
    if (userId) {
      try {
        const acceptedSubmissions = await prisma.submission.findMany({
          where: {
            userId,
            status: 'Accepted',
          },
          select: {
            problemId: true,
          },
        });
        solvedProblemIds = new Set(acceptedSubmissions.map((s) => s.problemId));
      } catch {
        solvedProblemIds = new Set();
      }
    }

    const whereClause: Prisma.ProblemWhereInput = { ...VISIBLE_PROBLEMS };

    if (ids.length > 0) {
      whereClause.id = { in: ids };
    }

    if (visualizedOnly) {
      whereClause.AND = { slug: { in: VISUALIZED_SLUGS } };
    }

    if (difficulty && ['EASY', 'MEDIUM', 'HARD'].includes(difficulty)) {
      whereClause.difficulty = difficulty;
    }

    if (search) {
      whereClause.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { statement: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (topic) {
      whereClause.topicTags = { contains: topic, mode: 'insensitive' };
    }

    if (company) {
      whereClause.companyTags = { contains: company, mode: 'insensitive' };
    }

    if (userId && (solved === 'true' || solved === 'false')) {
      whereClause.submissions = solved === 'true'
        ? { some: { userId, status: 'Accepted' } }
        : { none: { userId, status: 'Accepted' } };
    }

    const selectFields = {
      id: true, slug: true, title: true, statement: true, inputFormat: true,
      outputFormat: true, constraints: true, difficulty: true, topicTags: true,
      companyTags: true, timeLimit: true, memoryLimit: true, createdAt: true,
    } as const;

    // Oldest first, so the well-known starters such as Two Sum open the list.
    const orderBy: Prisma.ProblemOrderByWithRelationInput[] = [{ createdAt: 'asc' }, { slug: 'asc' }];

    // Keep the curated visualizer set ahead of the normal catalog without
    // loading every problem into a serverless function just to sort it.
    const [total, paginated] = prioritizeVisualizers && !visualizedOnly && ids.length === 0
      ? await (async () => {
        const visualizerWhere: Prisma.ProblemWhereInput = {
          AND: [whereClause, { slug: { in: VISUALIZED_SLUGS } }],
        };
        const regularWhere: Prisma.ProblemWhereInput = {
          AND: [whereClause, { slug: { notIn: VISUALIZED_SLUGS } }],
        };
        const [count, visualized] = await prisma.$transaction([
          prisma.problem.count({ where: whereClause }),
          prisma.problem.findMany({ where: visualizerWhere, orderBy, take: VISUALIZED_SLUGS.length, select: selectFields }),
        ]);
        const start = (page - 1) * limit;
        const pageVisualized = visualized.slice(start, start + limit);
        const remaining = limit - pageVisualized.length;
        if (remaining <= 0) return [count, pageVisualized] as const;

        const regularSkip = Math.max(0, start - visualized.length);
        const regular = await prisma.problem.findMany({
          where: regularWhere,
          orderBy,
          skip: regularSkip,
          take: remaining,
          select: selectFields,
        });
        return [count, [...pageVisualized, ...regular]] as const;
      })()
      : await prisma.$transaction([
      prisma.problem.count({ where: whereClause }),
      prisma.problem.findMany({
        where: whereClause,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        select: selectFields,
      }),
    ]);

    // If the database has problems, return them
    if (total > 0) {
      const totalPages = Math.ceil(total / limit) || 1;

      // Format output
      const formattedProblems = paginated.map((p) => {
        let parsedTopicTags: string[] = [];
        let parsedCompanyTags: string[] = [];

        try {
          parsedTopicTags = JSON.parse(p.topicTags);
        } catch {
          parsedTopicTags = [];
        }

        try {
          parsedCompanyTags = JSON.parse(p.companyTags);
        } catch {
          parsedCompanyTags = [];
        }

        return {
          ...p,
          topicTags: parsedTopicTags,
          companyTags: parsedCompanyTags,
          solved: userId ? solvedProblemIds.has(p.id) : false,
        };
      });

      return {
        problems: formattedProblems,
        total,
        page,
        limit,
        totalPages,
      };
    }
  } catch (error: unknown) {
    console.warn('Database problems query failed, falling back to static catalog:', error);
  }

  // Graceful fallback to static 600+ problems catalog if DB is empty, down, or unmigrated
  const fallback = getFallbackProblems({
    difficulty,
    topic,
    company,
    search,
    ids,
    visualizedOnly,
    page,
    limit,
    prioritizeVisualizers,
  });

  return fallback;
}
