import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { requireAdmin } from '@/lib/auth';
import { standardizeCodeTemplates, standardizeCppStarterCode } from '@/lib/cppTemplate';
import { invalidRequestResponse, readJsonObject } from '@/lib/request';

export interface TestCaseInput {
  input: string;
  expectedOutput: string;
  explanation?: string;
}

export interface CodeTemplateInput {
  language: string;
  code: string;
}

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authError = await requireAdmin(request);
    if (authError) return authError;

    const { id } = await params;

    const problem = await prisma.problem.findUnique({
      where: { id },
      include: {
        testCases: true,
        codeTemplates: true,
      },
    });

    if (!problem) {
      return NextResponse.json({ error: 'Problem not found' }, { status: 404 });
    }

    return NextResponse.json({
      ...problem,
      codeTemplates: standardizeCodeTemplates(problem.codeTemplates),
      topicTags: safeParseJsonArray(problem.topicTags),
      companyTags: safeParseJsonArray(problem.companyTags),
    });
  } catch (error: unknown) {
    console.error('Error fetching admin problem detail:', error);
    return NextResponse.json(
      { error: 'Failed to fetch problem detail' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authError = await requireAdmin(request);
    if (authError) return authError;

    const { id } = await params;
    const body = await readJsonObject(request);

    const existingProblem = await prisma.problem.findUnique({ where: { id } });
    if (!existingProblem) {
      return NextResponse.json({ error: 'Problem not found' }, { status: 404 });
    }

    const {
      title,
      slug,
      statement,
      inputFormat,
      outputFormat,
      constraints,
      difficulty,
      topicTags,
      companyTags,
      editorial,
      timeLimit,
      memoryLimit,
      sampleTestCases,
      hiddenTestCases,
      codeTemplates,
    } = body;

    const updateData: Prisma.ProblemUpdateInput = {};
    if (title !== undefined) updateData.title = title;
    if (slug !== undefined) {
      if (typeof slug !== 'string' || !slug.trim()) {
        return NextResponse.json({ error: 'slug must be a non-empty string' }, { status: 400 });
      }
      const cleanSlug = slug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      if (!cleanSlug) {
        return NextResponse.json({ error: 'slug must contain alphanumeric characters' }, { status: 400 });
      }
      const existingWithSlug = await prisma.problem.findFirst({
        where: { slug: cleanSlug, id: { not: id } },
        select: { id: true },
      });
      if (existingWithSlug) {
        return NextResponse.json({ error: 'Another problem already uses this slug' }, { status: 409 });
      }
      updateData.slug = cleanSlug;
    }
    if (statement !== undefined) updateData.statement = statement;
    if (inputFormat !== undefined) updateData.inputFormat = inputFormat;
    if (outputFormat !== undefined) updateData.outputFormat = outputFormat;
    if (constraints !== undefined) updateData.constraints = constraints;
    if (difficulty !== undefined) {
      const normalizedDifficulty = typeof difficulty === 'string' ? difficulty.toUpperCase() : '';
      if (!['EASY', 'MEDIUM', 'HARD'].includes(normalizedDifficulty)) {
        return NextResponse.json({ error: 'difficulty must be EASY, MEDIUM, or HARD' }, { status: 400 });
      }
      updateData.difficulty = normalizedDifficulty;
    }
    if (editorial !== undefined) updateData.editorial = editorial;
    if (timeLimit !== undefined) {
      const parsedTimeLimit = Number(timeLimit);
      if (!Number.isFinite(parsedTimeLimit) || parsedTimeLimit <= 0 || parsedTimeLimit > 60) {
        return NextResponse.json({ error: 'timeLimit must be a number greater than 0 and at most 60 seconds' }, { status: 400 });
      }
      updateData.timeLimit = parsedTimeLimit;
    }
    if (memoryLimit !== undefined) {
      const parsedMemoryLimit = Number(memoryLimit);
      if (!Number.isInteger(parsedMemoryLimit) || parsedMemoryLimit < 1 || parsedMemoryLimit > 4096) {
        return NextResponse.json({ error: 'memoryLimit must be an integer between 1 and 4096 MB' }, { status: 400 });
      }
      updateData.memoryLimit = parsedMemoryLimit;
    }

    if (topicTags !== undefined) {
      if (Array.isArray(topicTags)) {
        updateData.topicTags = JSON.stringify(topicTags);
      } else if (typeof topicTags === 'string' && topicTags.trim().startsWith('[')) {
        try {
          const parsed = JSON.parse(topicTags);
          if (!Array.isArray(parsed)) {
            return NextResponse.json({ error: 'topicTags must be a JSON array' }, { status: 400 });
          }
          updateData.topicTags = JSON.stringify(parsed);
        } catch {
          return NextResponse.json({ error: 'topicTags must be valid JSON' }, { status: 400 });
        }
      } else {
        updateData.topicTags = JSON.stringify([topicTags].filter(Boolean));
      }
    }

    if (companyTags !== undefined) {
      if (Array.isArray(companyTags)) {
        updateData.companyTags = JSON.stringify(companyTags);
      } else if (typeof companyTags === 'string' && companyTags.trim().startsWith('[')) {
        try {
          const parsed = JSON.parse(companyTags);
          if (!Array.isArray(parsed)) {
            return NextResponse.json({ error: 'companyTags must be a JSON array' }, { status: 400 });
          }
          updateData.companyTags = JSON.stringify(parsed);
        } catch {
          return NextResponse.json({ error: 'companyTags must be valid JSON' }, { status: 400 });
        }
      } else {
        updateData.companyTags = JSON.stringify([companyTags].filter(Boolean));
      }
    }

    // All or nothing, so a failed save cannot leave a problem without its tests.
    await prisma.$transaction(async (tx) => {
      // Update base problem
      await tx.problem.update({
        where: { id },
        data: updateData,
      });

      // Handle test cases update if provided
      if (sampleTestCases !== undefined || hiddenTestCases !== undefined) {
        await tx.testCase.deleteMany({ where: { problemId: id } });

        const allTestCases = [
          ...(sampleTestCases || []).map((tc: TestCaseInput) => ({
            problemId: id,
            input: tc.input || '',
            expectedOutput: tc.expectedOutput || '',
            isSample: true,
            explanation: tc.explanation || null,
          })),
          ...(hiddenTestCases || []).map((tc: TestCaseInput) => ({
            problemId: id,
            input: tc.input || '',
            expectedOutput: tc.expectedOutput || '',
            isSample: false,
            explanation: tc.explanation || null,
          })),
        ];

        if (allTestCases.length > 0) {
          await tx.testCase.createMany({
            data: allTestCases,
          });
        }
      }

      // Handle code templates update if provided
      if (codeTemplates !== undefined) {
        await tx.codeTemplate.deleteMany({ where: { problemId: id } });

        const templatesData = (codeTemplates || []).map((t: CodeTemplateInput) => {
          const lang = t.language.toLowerCase();
          return {
            problemId: id,
            language: lang,
            code: lang === 'cpp' ? standardizeCppStarterCode(t.code) : t.code,
          };
        });

        if (templatesData.length > 0) {
          await tx.codeTemplate.createMany({
            data: templatesData,
          });
        }
      }
    });

    const updatedProblem = await prisma.problem.findUnique({
      where: { id },
      include: {
        testCases: true,
        codeTemplates: true,
      },
    });

    return NextResponse.json({
      ...updatedProblem,
      topicTags: safeParseJsonArray(updatedProblem?.topicTags || '[]'),
      companyTags: safeParseJsonArray(updatedProblem?.companyTags || '[]'),
    });
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    console.error('Error updating problem:', error);
    return NextResponse.json(
      { error: 'Failed to update problem' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authError = await requireAdmin(request);
    if (authError) return authError;

    const { id } = await params;

    const existingProblem = await prisma.problem.findUnique({ where: { id } });
    if (!existingProblem) {
      return NextResponse.json({ error: 'Problem not found' }, { status: 404 });
    }

    await prisma.problem.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: 'Problem deleted successfully',
    });
  } catch (error: unknown) {
    console.error('Error deleting problem:', error);
    return NextResponse.json(
      { error: 'Failed to delete problem' },
      { status: 500 }
    );
  }
}

function safeParseJsonArray(str: string): string[] {
  try {
    const parsed = JSON.parse(str);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
