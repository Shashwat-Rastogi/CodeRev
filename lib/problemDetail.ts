import { prisma } from '@/lib/prisma';
import { isHiddenProblem, VISIBLE_PROBLEMS } from '@/lib/hiddenProblems';
import { getFallbackProblemByIdOrSlug } from '@/lib/catalogFallback';
import { standardizeCodeTemplates } from '@/lib/cppTemplate';

/**
 * Loads one problem by id or slug. Returns null when it does not exist, and
 * throws when the database failed and the static catalog has no copy either,
 * so callers never report an existing problem as missing.
 */
export async function getProblemDetail(id: string, includeEditorial: boolean) {
  if (isHiddenProblem(id)) return null;
  let databaseError: unknown = null;

  try {
    const problem = await prisma.problem.findFirst({
      where: {
        ...VISIBLE_PROBLEMS,
        OR: [{ id: id }, { slug: id }],
      },
      select: {
        id: true,
        slug: true,
        title: true,
        statement: true,
        inputFormat: true,
        outputFormat: true,
        constraints: true,
        difficulty: true,
        topicTags: true,
        companyTags: true,
        editorial: true,
        timeLimit: true,
        memoryLimit: true,
        createdAt: true,
        testCases: {
          where: { isSample: true },
          select: {
            id: true,
            input: true,
            expectedOutput: true,
            isSample: true,
            explanation: true,
          },
        },
        codeTemplates: {
          select: {
            id: true,
            language: true,
            code: true,
          },
        },
      },
    });

    if (problem) {
      let parsedTopicTags: string[] = [];
      let parsedCompanyTags: string[] = [];

      try {
        parsedTopicTags = JSON.parse(problem.topicTags);
      } catch {
        parsedTopicTags = [];
      }

      try {
        parsedCompanyTags = JSON.parse(problem.companyTags);
      } catch {
        parsedCompanyTags = [];
      }

      const responseData = {
        id: problem.id,
        slug: problem.slug,
        title: problem.title,
        statement: problem.statement,
        inputFormat: problem.inputFormat,
        outputFormat: problem.outputFormat,
        constraints: problem.constraints,
        difficulty: problem.difficulty,
        topicTags: parsedTopicTags,
        companyTags: parsedCompanyTags,
        timeLimit: problem.timeLimit,
        memoryLimit: problem.memoryLimit,
        editorial: includeEditorial ? problem.editorial : null,
        testCases: problem.testCases,
        codeTemplates: standardizeCodeTemplates(problem.codeTemplates),
        createdAt: problem.createdAt,
      };

      return responseData;
    }
  } catch (error: unknown) {
    databaseError = error;
    console.warn(`Database single problem query failed for ${id}, falling back to static catalog:`, error);
  }

  // Graceful fallback to static dataset if problem not found in DB or DB is unseeded
  const fallback = getFallbackProblemByIdOrSlug(id, includeEditorial);
  if (fallback) {
    return fallback;
  }

  if (databaseError) throw databaseError;
  return null;
}
