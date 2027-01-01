import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { VISIBLE_PROBLEMS } from '@/lib/hiddenProblems';
import { getFallbackDrillSources } from '@/lib/catalogFallback';
import { logger } from '@/lib/logger';
import { DrillCandidate, pickQuestions, toDrillCandidate } from '@/lib/patternDrill';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import { getTtlCached } from '@/lib/ttlCache';

export const dynamic = 'force-dynamic';

const MAX_QUESTIONS = 20;

async function loadCandidates(): Promise<DrillCandidate[]> {
  return getTtlCached('pattern-drill:candidates', 10 * 60 * 1000, async () => {
    let sources = await prisma.problem.findMany({
      where: VISIBLE_PROBLEMS,
      select: { slug: true, title: true, statement: true, constraints: true, difficulty: true, editorial: true },
    }).catch((error: unknown) => {
      logger.warn('pattern_drill.database_unavailable', { error });
      return [];
    });
    if (sources.length === 0) sources = getFallbackDrillSources();
    return sources.map(toDrillCandidate).filter((candidate): candidate is DrillCandidate => candidate !== null);
  });
}

function listParam(value: string | null, max: number): string[] {
  return (value ?? '').slice(0, 8_000).split(',').map((item) => item.trim()).filter(Boolean).slice(0, max);
}

export async function GET(request: NextRequest) {
  const limited = await rateLimitResponseAsync(request, 'pattern-drill', 30, 60 * 1000);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const count = Number(searchParams.get('count') ?? 10);
  if (!Number.isInteger(count) || count < 1 || count > MAX_QUESTIONS) {
    return NextResponse.json({ error: `count must be an integer between 1 and ${MAX_QUESTIONS}` }, { status: 400 });
  }

  try {
    const questions = pickQuestions(await loadCandidates(), {
      count,
      weak: listParam(searchParams.get('weak'), 20),
      exclude: listParam(searchParams.get('exclude'), 100),
    });
    if (questions.length === 0) {
      return NextResponse.json({ error: 'No drill questions are available right now.' }, { status: 503 });
    }
    return NextResponse.json({ questions });
  } catch (error: unknown) {
    logger.error('pattern_drill.failed', { error });
    return NextResponse.json({ error: 'Failed to load the drill.' }, { status: 500 });
  }
}
