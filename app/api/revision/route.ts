import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { VISIBLE_PROBLEMS } from '@/lib/hiddenProblems';
import { requireUser } from '@/lib/auth';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import type { RevisionCardDTO, RevisionDeckResponse } from '@/lib/types';
import { computeSm2Update, isRevisionQuality } from '@/lib/revisionSchedule';
import { invalidRequestResponse, readJsonObject } from '@/lib/request';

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
      where: { userId: targetUserId, problem: VISIBLE_PROBLEMS },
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
        reviewHistory: {
          orderBy: { reviewedAt: 'desc' },
          take: 10,
        },
      },
      orderBy: { dueDate: 'asc' },
    });

    const now = new Date();
    const dueCards = cards.filter((c) => c.dueDate <= now);
    const masteredCount = cards.filter((c) => c.repetitions >= 3 && c.interval >= 7).length;
    const nextDueCard = cards.find((c) => c.dueDate > now) || null;
    const serializeCard = (card: (typeof cards)[number]): RevisionCardDTO => ({
      id: card.id,
      problemId: card.problemId,
      pattern: card.pattern,
      keyTakeaway: card.keyTakeaway,
      timeComplexity: card.timeComplexity,
      spaceComplexity: card.spaceComplexity,
      interval: card.interval,
      easeFactor: card.easeFactor,
      repetitions: card.repetitions,
      dueDate: card.dueDate.toISOString(),
      lastReviewedAt: card.lastReviewedAt?.toISOString() || null,
      failureCount: card.failureCount,
      lastFailureType: card.lastFailureType,
      lastError: card.lastError,
      lastFailedInput: card.lastFailedInput,
      lastExpectedOutput: card.lastExpectedOutput,
      lastActualOutput: card.lastActualOutput,
      notes: card.notes,
      learnedAt: card.learnedAt?.toISOString() || null,
      createdAt: card.createdAt.toISOString(),
      problem: card.problem,
      reviewHistory: (card.reviewHistory || []).map((h) => ({
        id: h.id,
        quality: h.quality,
        previousInterval: h.previousInterval,
        nextInterval: h.nextInterval,
        previousEaseFactor: h.previousEaseFactor,
        nextEaseFactor: h.nextEaseFactor,
        previousDueDate: h.previousDueDate.toISOString(),
        nextDueDate: h.nextDueDate.toISOString(),
        reviewedAt: h.reviewedAt.toISOString(),
      })),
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
    const body = await readJsonObject(req);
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

    const now = new Date();
    const sm2 = computeSm2Update({
      interval: card.interval,
      easeFactor: card.easeFactor,
      repetitions: card.repetitions,
      quality,
      now,
    });

    const [updatedCard, historyEntry] = await prisma.$transaction([
      prisma.revisionCard.update({
        where: { id: cardId },
        data: {
          interval: sm2.nextInterval,
          easeFactor: sm2.nextEaseFactor,
          repetitions: sm2.nextRepetitions,
          dueDate: sm2.nextDueDate,
          lastReviewedAt: now,
        },
      }),
      prisma.revisionReviewHistory.create({
        data: {
          cardId: card.id,
          userId: payload.userId,
          quality,
          previousInterval: card.interval,
          nextInterval: sm2.nextInterval,
          previousEaseFactor: card.easeFactor,
          nextEaseFactor: sm2.nextEaseFactor,
          previousDueDate: card.dueDate,
          nextDueDate: sm2.nextDueDate,
          reviewedAt: now,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      card: updatedCard,
      historyEntry,
      nextDueDate: sm2.nextDueDate,
    });
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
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
    const body = await readJsonObject(req);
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
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    console.error('Error saving revision notes:', error);
    return NextResponse.json({ error: 'Failed to save revision notes' }, { status: 500 });
  }
}
