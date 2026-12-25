import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import type { RevisionCardDTO, RevisionDeckResponse } from '@/lib/types';
import { isRevisionQuality, nextRevisionInterval } from '@/lib/revisionSchedule';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireUser(req);

    if (auth.error || !auth.user) {
      return NextResponse.json({
        cards: [],
        dueCards: [],
        stats: {
          totalCards: 0,
          dueTodayCount: 0,
          masteredCount: 0,
          learnedMistakeCount: 0,
          nextDueDate: null,
        },
      } satisfies RevisionDeckResponse);
    }

    const targetUserId = auth.user.id;

    const cards = await prisma.revisionCard.findMany({
      where: { userId: targetUserId },
      include: {
        problem: {
          select: {
            id: true,
            title: true,
            slug: true,
            difficulty: true,
            topicTags: true,
            editorial: true,
            statement: true,
          },
        },
      },
      orderBy: { dueDate: 'asc' },
    });

    const now = new Date();
    const dueCards = cards.filter((c) => c.dueDate <= now);
    const masteredCount = cards.filter((c) => c.repetitions >= 3).length;
    const nextDueCard = cards.find((c) => c.dueDate > now) || null;
    const serializeCard = (card: (typeof cards)[number]): RevisionCardDTO => ({
      id: card.id,
      problemId: card.problemId,
      pattern: card.pattern,
      keyTakeaway: card.keyTakeaway,
      timeComplexity: card.timeComplexity,
      spaceComplexity: card.spaceComplexity,
      interval: card.interval,
      repetitions: card.repetitions,
      dueDate: card.dueDate.toISOString(),
      lastReviewedAt: card.lastReviewedAt?.toISOString() || null,
      failureCount: card.failureCount,
      lastFailureType: card.lastFailureType,
      lastError: card.lastError,
      lastFailedInput: card.lastFailedInput,
      lastExpectedOutput: card.lastExpectedOutput,
      lastActualOutput: card.lastActualOutput,
      learnedAt: card.learnedAt?.toISOString() || null,
      createdAt: card.createdAt.toISOString(),
      problem: card.problem,
    });

    const response: RevisionDeckResponse = {
      cards: cards.map(serializeCard),
      dueCards: dueCards.map(serializeCard),
      stats: {
        totalCards: cards.length,
        dueTodayCount: dueCards.length,
        masteredCount,
        learnedMistakeCount: cards.filter((c) => c.failureCount > 0).length,
        nextDueDate: nextDueCard?.dueDate.toISOString() || null,
      },
    };

    return NextResponse.json(response);
  } catch (error: unknown) {
    console.error('Error fetching revision cards:', error);
    return NextResponse.json({ error: 'Failed to fetch revision flashcards' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const limitResponse = await rateLimitResponseAsync(
      req,
      'revision:review',
      60,
      60 * 1000,
      'Revision update rate limit reached. Please try again shortly.',
    );
    if (limitResponse) return limitResponse;

    const auth = await requireUser(req);
    if (auth.error || !auth.user) {
      return auth.error || NextResponse.json({ error: 'Sign in to review flashcards.' }, { status: 401 });
    }
    const payload = { userId: auth.user.id };
    const body = await req.json();
    const { cardId, quality } = body; // quality: 'HARD' | 'GOOD' | 'EASY'

    if (typeof cardId !== 'string' || typeof quality !== 'string' || !cardId || !quality) {
      return NextResponse.json({ error: 'cardId and quality are required' }, { status: 400 });
    }

    const card = await prisma.revisionCard.findUnique({
      where: { id: cardId },
    });

    if (!card || card.userId !== payload.userId) {
      return NextResponse.json({ error: 'Flashcard not found' }, { status: 404 });
    }

    if (!isRevisionQuality(quality)) {
      return NextResponse.json({ error: 'quality must be AGAIN, HARD, GOOD, or EASY' }, { status: 400 });
    }

    const nextRepetitions = quality === 'AGAIN' ? 0 : card.repetitions + 1;
    const nextInterval = nextRevisionInterval(card.interval, quality);

    const nextDueDate = new Date(Date.now() + nextInterval * 24 * 60 * 60 * 1000);

    const updatedCard = await prisma.revisionCard.update({
      where: { id: cardId },
      data: {
        interval: nextInterval,
        repetitions: nextRepetitions,
        dueDate: nextDueDate,
        lastReviewedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      card: updatedCard,
      nextDueDate,
    });
  } catch (error: unknown) {
    console.error('Error updating revision card:', error);
    return NextResponse.json({ error: 'Failed to update revision flashcard' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if (auth.error || !auth.user) {
      return auth.error || NextResponse.json({ error: 'Sign in to edit revision notes.' }, { status: 401 });
    }
    const body = await req.json();
    const { cardId, notes } = body as { cardId?: unknown; notes?: unknown };
    if (typeof cardId !== 'string' || !cardId) {
      return NextResponse.json({ error: 'cardId is required' }, { status: 400 });
    }
    if (typeof notes !== 'string' || notes.length > 2000) {
      return NextResponse.json({ error: 'notes must be text of at most 2000 characters' }, { status: 400 });
    }

    const card = await prisma.revisionCard.findUnique({ where: { id: cardId } });
    if (!card || card.userId !== auth.user.id) {
      return NextResponse.json({ error: 'Flashcard not found' }, { status: 404 });
    }

    const updatedCard = await prisma.revisionCard.update({
      where: { id: cardId },
      data: { notes: notes.trim() || null },
    });

    return NextResponse.json({ success: true, card: updatedCard });
  } catch (error: unknown) {
    console.error('Error saving revision notes:', error);
    return NextResponse.json({ error: 'Failed to save revision notes' }, { status: 500 });
  }
}
