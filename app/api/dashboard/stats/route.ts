import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { activeStreak } from '@/lib/progress';
import { getRatingTier } from '@/lib/rating';
import { computeTopicProficiency, TopicProficiencyScore } from '@/lib/intelligence';

export const dynamic = 'force-dynamic';

export interface DashboardStatsResponse {
  user: {
    name: string;
    email: string;
    avatar: string;
    rating: number;
    ratingTier: ReturnType<typeof getRatingTier>;
    streak: number;
  };
  solved: {
    easy: number;
    medium: number;
    hard: number;
    total: number;
    totalEasy: number;
    totalMedium: number;
    totalHard: number;
  };
  accuracy: number;
  avgTime: {
    easy: string;
    medium: string;
    hard: string;
  };
  topicMastery: Array<{
    topic: string;
    solved: number;
    total: number;
    percentage: number;
  }>;
  ratingHistory: Array<{
    date: string;
    rating: number;
    delta: number;
    contestTitle: string;
  }>;
  activityMatrix: Array<{
    date: string;
    count: number;
    level: 0 | 1 | 2 | 3 | 4;
  }>;
  badges: Array<{
    id: string;
    name: string;
    description: string;
    icon: string;
    tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond' | 'Master';
    unlocked: boolean;
    unlockedAt?: string;
    progress?: number;
  }>;
  dueRevisionCount: number;
  weakSpots: Array<{
    pattern: string;
    failureCount: number;
    dueCount: number;
    lastFailureType: string | null;
  }>;
  mistakeBreakdown: Array<{
    category: string;
    count: number;
  }>;
  recommendedNext: {
    id: string;
    slug: string;
    title: string;
    difficulty: string;
    reason: string;
    pattern: string;
  } | null;
  revisionSummary: {
    dueToday: number;
    overdue: number;
    upcoming: number;
    completed: number;
    mastered: number;
  };
  dailyPlan: Array<{
    id: string;
    title: string;
    href: string;
    reason: string;
  }>;
  topicProficiency: Array<
    TopicProficiencyScore & {
      status: 'Not Started' | 'Learning' | 'Developing' | 'Proficient' | 'Strong' | 'Needs Revision';
    }
  >;
  repeatedMistakes: Array<{
    pattern: string;
    category: string;
    occurrences: number;
    affectedProblems: number;
    improving: boolean;
    suggestion: string;
  }>;
  learningOutcomes: {
    attemptedProblems: number;
    firstAttemptSuccessRate: number | null;
    retriedProblems: number;
    independentRetrySuccessRate: number | null;
    repeatMistakeRate: number | null;
    postRevisionImprovement: {
      beforeRate: number | null;
      afterRate: number | null;
      sampleSize: number;
      sufficientData: boolean;
    };
  };
}

import { requireUser } from '@/lib/auth';
import { rateLimitResponseAsync } from '@/lib/rateLimit';

export async function GET(req: NextRequest) {
  try {
    const limitResponse = await rateLimitResponseAsync(
      req,
      'dashboard:stats',
      30,
      60 * 1000,
      'Dashboard refresh rate limit reached. Please try again shortly.',
    );
    if (limitResponse) return limitResponse;

    const auth = await requireUser(req);
    const dbUser = auth.user;
    const targetUserId = dbUser?.id || null;

    const userName = dbUser?.name || 'Guest';
    const userEmail = dbUser?.email || 'guest@coderev.dev';

    const userProgress = targetUserId
      ? await prisma.userProgress.findUnique({
          where: { userId: targetUserId },
        })
      : null;

    const userRatings = targetUserId
      ? await prisma.userRating.findMany({
          where: { userId: targetUserId },
          select: {
            rating: true,
            delta: true,
            timestamp: true,
            contest: { select: { title: true } },
          },
          orderBy: { timestamp: 'asc' },
        })
      : [];

    const activityStart = new Date(Date.now() - 364 * 24 * 60 * 60 * 1000);
    const [difficultyCounts, topicCatalog, totalSubmissions, acceptedSubmissionCount, acceptedProblemGroups, recentSubmissions, revisionCards, allUserSubmissions] = await prisma.$transaction([
      prisma.problem.groupBy({
        by: ['difficulty'],
        orderBy: { difficulty: 'asc' },
        _count: { _all: true },
      }),
      prisma.problem.findMany({ select: { id: true, slug: true, title: true, difficulty: true, topicTags: true } }),
      targetUserId
        ? prisma.submission.count({
            where: {
              userId: targetUserId,
              status: { notIn: ['Judge Unavailable', 'Internal Error', 'JUDGE_UNAVAILABLE', 'INTERNAL_ERROR'] },
            },
          })
        : prisma.submission.count({ where: { id: '__none__' } }),
      targetUserId ? prisma.submission.count({ where: { userId: targetUserId, status: 'Accepted' } }) : prisma.submission.count({ where: { id: '__none__' } }),
      targetUserId
        ? prisma.submission.groupBy({
            by: ['problemId'],
            where: { userId: targetUserId, status: 'Accepted' },
            orderBy: { problemId: 'asc' },
          })
        : prisma.submission.groupBy({
            by: ['problemId'],
            where: { id: '__none__' },
            orderBy: { problemId: 'asc' },
          }),
      targetUserId
        ? prisma.submission.findMany({
            where: { userId: targetUserId, createdAt: { gte: activityStart } },
            select: { createdAt: true },
            orderBy: { createdAt: 'asc' },
          })
        : prisma.submission.findMany({
            where: { id: '__none__' },
            select: { createdAt: true },
          }),
      targetUserId
        ? prisma.revisionCard.findMany({
            where: { userId: targetUserId },
            include: {
              problem: { select: { id: true, slug: true, title: true, difficulty: true } },
            },
            orderBy: [{ dueDate: 'asc' }, { failureCount: 'desc' }],
          })
        : prisma.revisionCard.findMany({
            where: { id: '__none__' },
            include: {
              problem: { select: { id: true, slug: true, title: true, difficulty: true } },
            },
          }),
      targetUserId
        ? prisma.submission.findMany({
            where: {
              userId: targetUserId,
              status: { notIn: ['Judge Unavailable', 'Internal Error', 'JUDGE_UNAVAILABLE', 'INTERNAL_ERROR'] },
            },
            select: {
              problemId: true,
              status: true,
              createdAt: true,
              problem: { select: { difficulty: true, topicTags: true } },
            },
            orderBy: { createdAt: 'asc' },
          })
        : prisma.submission.findMany({
            where: { id: '__none__' },
            select: {
              problemId: true,
              status: true,
              createdAt: true,
              problem: { select: { difficulty: true, topicTags: true } },
            },
          }),
    ]);

    const acceptedProblemIds = acceptedProblemGroups.map((submission) => submission.problemId);
    const acceptedProblems = acceptedProblemIds.length > 0
      ? await prisma.problem.findMany({
        where: { id: { in: acceptedProblemIds } },
        select: { id: true, difficulty: true },
      })
      : [];

    const catalogCount = (difficulty: string) => {
      const entry = difficultyCounts.find((item) => item.difficulty === difficulty);
      return entry && typeof entry._count === 'object' ? entry._count._all ?? 0 : 0;
    };
    const sysTotalEasy = catalogCount('EASY');
    const sysTotalMedium = catalogCount('MEDIUM');
    const sysTotalHard = catalogCount('HARD');

    let solvedEasy = 0;
    let solvedMedium = 0;
    let solvedHard = 0;
    const streak = activeStreak(userProgress);
    let currentRating = userRatings.length > 0 ? userRatings[userRatings.length - 1].rating : 0;

    const accuracy = totalSubmissions > 0
      ? Math.round((acceptedSubmissionCount / totalSubmissions) * 1000) / 10
      : 0;

    const acceptedProblemIdSet = new Set(acceptedProblemIds);
    acceptedProblems.forEach((problem) => {
      if (problem.difficulty === 'EASY') solvedEasy++;
      else if (problem.difficulty === 'MEDIUM') solvedMedium++;
      else if (problem.difficulty === 'HARD') solvedHard++;
    });

    const totalSolved = solvedEasy + solvedMedium + solvedHard;

    // 1. Topic Mastery based on real problems in database and real solved problems
    const TOPICS_LIST = [
      'Arrays & Hashing',
      'Two Pointers',
      'Sliding Window',
      'Trees & Graphs',
      'Dynamic Programming',
      'Stack & Queue',
    ];

    const topicMasteryList = TOPICS_LIST.map((topic) => {
      const topicLower = topic.toLowerCase();
      const matchesTopic = (topicTags: string) => {
        try {
          const tags: string[] = JSON.parse(topicTags || '[]');
          return tags.some((tag) => topicLower.includes(tag.toLowerCase()) || tag.toLowerCase().includes(topicLower));
        } catch {
          return false;
        }
      };
      const topicTotalCount = topicCatalog.filter((problem) => matchesTopic(problem.topicTags)).length;
      const topicSolvedCount = Array.from(acceptedProblemIdSet).filter((problemId) => {
        const catalogProblem = topicCatalog.find((problem) => problem.id === problemId);
        return Boolean(catalogProblem && matchesTopic(catalogProblem.topicTags));
      }).length;
      const percentage = topicTotalCount > 0
        ? Math.min(100, Math.round((topicSolvedCount / topicTotalCount) * 100))
        : 0;
      return {
        topic,
        solved: topicSolvedCount,
        total: topicTotalCount,
        percentage,
      };
    });

    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const nowTs = Date.now();
    const topicProficiency = TOPICS_LIST.map((topic) => {
      const topicLower = topic.toLowerCase();
      const matchesTopic = (topicTags: string) => {
        try {
          const tags: string[] = JSON.parse(topicTags || '[]');
          return tags.some((tag) => topicLower.includes(tag.toLowerCase()) || tag.toLowerCase().includes(topicLower));
        } catch {
          return false;
        }
      };

      const topicSubs = allUserSubmissions.filter((sub) => matchesTopic(sub.problem.topicTags));
      const byProblem = new Map<string, typeof topicSubs>();
      for (const sub of topicSubs) {
        const list = byProblem.get(sub.problemId) || [];
        list.push(sub);
        byProblem.set(sub.problemId, list);
      }

      let attempted = 0;
      let accepted = 0;
      let firstAttemptAccepted = 0;
      let easyAccepted = 0;
      let mediumAccepted = 0;
      let hardAccepted = 0;
      let retryAccepted = 0;

      for (const subs of byProblem.values()) {
        attempted += 1;
        const firstIsAccepted = subs[0]?.status === 'Accepted';
        const hasAccepted = subs.some((s) => s.status === 'Accepted');
        if (hasAccepted) {
          accepted += 1;
          if (firstIsAccepted) firstAttemptAccepted += 1;
          else retryAccepted += 1;
          const diff = subs[0]?.problem.difficulty;
          if (diff === 'EASY') easyAccepted += 1;
          else if (diff === 'MEDIUM') mediumAccepted += 1;
          else if (diff === 'HARD') hardAccepted += 1;
        }
      }

      const recentSubs = topicSubs.filter((s) => new Date(s.createdAt).getTime() >= thirtyDaysAgo);
      const recentAcceptedRatio = recentSubs.length > 0
        ? recentSubs.filter((s) => s.status === 'Accepted').length / recentSubs.length
        : attempted > 0
        ? accepted / attempted
        : 0;

      const topicCards = revisionCards.filter((c) => topicLower.includes(c.pattern.toLowerCase()) || c.pattern.toLowerCase().includes(topicLower));
      const revisionSuccessRatio = topicCards.length > 0
        ? topicCards.filter((c) => c.repetitions >= 1).length / topicCards.length
        : 0;
      const overdueRevisionCount = topicCards.filter((c) => new Date(c.dueDate).getTime() <= nowTs).length;

      const proficiency = computeTopicProficiency({
        topic,
        attempted,
        accepted,
        firstAttemptAccepted,
        easyAccepted,
        mediumAccepted,
        hardAccepted,
        retryAccepted,
        recentAcceptedRatio,
        revisionSuccessRatio,
        overdueRevisionCount,
      });

      let status: 'Not Started' | 'Learning' | 'Developing' | 'Proficient' | 'Strong' | 'Needs Revision' = 'Not Started';
      if (attempted > 0) {
        if (overdueRevisionCount > 0 && proficiency.score < 70) status = 'Needs Revision';
        else if (proficiency.score >= 85) status = 'Strong';
        else if (proficiency.score >= 65) status = 'Proficient';
        else if (proficiency.score >= 40) status = 'Developing';
        else status = 'Learning';
      }

      return {
        ...proficiency,
        status,
      };
    });

    // 2. Rating History from real ratings
    const ratingHistory = userRatings.map((ur) => ({
      date: new Date(ur.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      rating: ur.rating,
      delta: ur.delta,
      contestTitle: ur.contest?.title || 'Rated Contest',
    }));

    // 3. Activity Matrix from real submission dates
    const today = new Date();
    const activityMatrix: Array<{ date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }> = [];
    const submissionMap = new Map<string, number>();

    recentSubmissions.forEach((sub) => {
      const dateStr = new Date(sub.createdAt).toISOString().split('T')[0];
      submissionMap.set(dateStr, (submissionMap.get(dateStr) || 0) + 1);
    });

    for (let i = 363; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const count = submissionMap.get(dateStr) || 0;

      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (count >= 7) level = 4;
      else if (count >= 4) level = 3;
      else if (count >= 2) level = 2;
      else if (count >= 1) level = 1;

      activityMatrix.push({ date: dateStr, count, level });
    }

    // 4. Badges
    const badges = [
      {
        id: 'bronze-coder',
        name: 'Bronze Solver',
        description: 'Solve 10 Easy Problems',
        icon: '',
        tier: 'Bronze' as const,
        unlocked: totalSolved >= 10,
        unlockedAt: totalSolved >= 10 ? new Date().toISOString().split('T')[0] : undefined,
        progress: Math.min(100, Math.round((totalSolved / 10) * 100)),
      },
      {
        id: 'silver-master',
        name: 'Silver Knight',
        description: 'Achieve 1200+ Contest Rating',
        icon: '',
        tier: 'Silver' as const,
        unlocked: currentRating >= 1200,
        unlockedAt: currentRating >= 1200 ? new Date().toISOString().split('T')[0] : undefined,
        progress: Math.min(100, Math.round((currentRating / 1200) * 100)),
      },
      {
        id: 'gold-grinder',
        name: 'Gold Strategist',
        description: 'Solve 25+ Problems & 7-Day Streak',
        icon: '',
        tier: 'Gold' as const,
        unlocked: totalSolved >= 25 && streak >= 7,
        unlockedAt: totalSolved >= 25 && streak >= 7 ? new Date().toISOString().split('T')[0] : undefined,
        progress: Math.min(100, Math.round((totalSolved / 25) * 100)),
      },
      {
        id: 'platinum-wizard',
        name: 'Platinum Architect',
        description: 'Achieve 1600+ Rating & Solve 10 Mediums',
        icon: '',
        tier: 'Platinum' as const,
        unlocked: currentRating >= 1600 && solvedMedium >= 10,
        unlockedAt: undefined,
        progress: Math.min(100, Math.round((currentRating / 1600) * 100)),
      },
      {
        id: 'diamond-titan',
        name: 'Diamond Titan',
        description: 'Reach 1900+ Rating in Rated Contests',
        icon: '',
        tier: 'Diamond' as const,
        unlocked: currentRating >= 1900,
        unlockedAt: undefined,
        progress: Math.min(100, Math.round((currentRating / 1900) * 100)),
      },
      {
        id: 'grandmaster-legend',
        name: 'Master Overlord',
        description: 'Reach Master (2400+) Rating Status',
        icon: '',
        tier: 'Master' as const,
        unlocked: currentRating >= 2400,
        unlockedAt: undefined,
        progress: Math.min(100, Math.round((currentRating / 2400) * 100)),
      },
    ];

    const nowTime = Date.now();
    const dueCards = revisionCards.filter((card) => new Date(card.dueDate).getTime() <= nowTime);
    const weakSpotMap = new Map<string, { failureCount: number; dueCount: number; lastFailureType: string | null }>();
    const categoryCounts: Record<string, number> = {
      'Edge Case': 0,
      Complexity: 0,
      'Wrong Pattern': 0,
      Implementation: 0,
    };

    for (const card of revisionCards) {
      const current = weakSpotMap.get(card.pattern) || { failureCount: 0, dueCount: 0, lastFailureType: null };
      current.failureCount += card.failureCount;
      if (new Date(card.dueDate).getTime() <= nowTime) current.dueCount += 1;
      if (!current.lastFailureType && card.lastFailureType) current.lastFailureType = card.lastFailureType;
      weakSpotMap.set(card.pattern, current);

      if (card.lastFailureType) {
        for (const cat of Object.keys(categoryCounts)) {
          if (card.lastFailureType.startsWith(cat)) {
            categoryCounts[cat] += 1;
          }
        }
      }
    }

    const weakSpots = Array.from(weakSpotMap.entries())
      .map(([pattern, info]) => ({ pattern, ...info }))
      .filter((spot) => spot.failureCount > 0 || spot.dueCount > 0)
      .sort((a, b) => b.dueCount - a.dueCount || b.failureCount - a.failureCount)
      .slice(0, 4);

    const mistakeBreakdown = Object.entries(categoryCounts).map(([category, count]) => ({
      category,
      count,
    }));

    const priorityCard = dueCards.find((c) => c.failureCount > 0) || dueCards[0] || revisionCards.find((c) => c.failureCount > 0);
    const solvedSet = new Set(acceptedProblemGroups.map((g) => g.problemId));
    const fallbackStarter = topicCatalog.find((p) => !solvedSet.has(p.id) && p.difficulty === 'EASY') || topicCatalog[0];

    const recommendedNext = priorityCard?.problem
      ? {
          id: priorityCard.problem.id,
          slug: priorityCard.problem.slug,
          title: priorityCard.problem.title,
          difficulty: priorityCard.problem.difficulty,
          pattern: priorityCard.pattern,
          reason: priorityCard.lastFailureType
            ? `Due for retry (${priorityCard.lastFailureType})`
            : `Scheduled spaced-repetition review (${priorityCard.pattern})`,
        }
      : fallbackStarter
      ? {
          id: fallbackStarter.id,
          slug: fallbackStarter.slug,
          title: fallbackStarter.title,
          difficulty: fallbackStarter.difficulty,
          pattern: 'Foundations',
          reason: 'Recommended next unsolved problem',
        }
      : null;

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const overdueCount = dueCards.filter((card) => new Date(card.dueDate).getTime() < startOfToday.getTime()).length;
    const dueTodayOnlyCount = Math.max(0, dueCards.length - overdueCount);
    const upcomingCount = revisionCards.filter((card) => new Date(card.dueDate).getTime() > nowTime).length;
    const masteredCardsCount = revisionCards.filter((card) => card.repetitions >= 3 && card.interval >= 7).length;
    const completedReviewsCount = revisionCards.filter((card) => Boolean(card.lastReviewedAt)).length;

    const dailyPlan: DashboardStatsResponse['dailyPlan'] = [];
    if (dueCards.length > 0) {
      dailyPlan.push({
        id: 'review-due',
        title: `Review ${dueCards.length} due revision ${dueCards.length === 1 ? 'card' : 'cards'}`,
        href: '/revision',
        reason: overdueCount > 0 ? `${overdueCount} overdue from earlier sessions` : 'Scheduled for today',
      });
    }
    if (weakSpots.length > 0) {
      dailyPlan.push({
        id: 'weak-spot-visualizer',
        title: `Practice ${weakSpots[0].pattern} in the Core Visualizer`,
        href: '/visualizer',
        reason: `${weakSpots[0].failureCount} recorded misses in ${weakSpots[0].pattern}`,
      });
    }
    if (recommendedNext) {
      dailyPlan.push({
        id: 'solve-next',
        title: `Solve ${recommendedNext.title}`,
        href: `/problems/${recommendedNext.slug}`,
        reason: recommendedNext.reason,
      });
    }

    const patternDetailMap = new Map<string, { problemIds: Set<string>; improvingCount: number; cardCount: number }>();
    for (const card of revisionCards) {
      const detail = patternDetailMap.get(card.pattern) || { problemIds: new Set<string>(), improvingCount: 0, cardCount: 0 };
      detail.problemIds.add(card.problemId);
      detail.cardCount += 1;
      if (card.repetitions >= 1 && card.lastReviewedAt) detail.improvingCount += 1;
      patternDetailMap.set(card.pattern, detail);
    }

    const repeatedMistakes = Array.from(weakSpotMap.entries())
      .filter(([, info]) => info.failureCount >= 2)
      .sort((a, b) => b[1].failureCount - a[1].failureCount)
      .slice(0, 4)
      .map(([pattern, info]) => {
        const detail = patternDetailMap.get(pattern);
        return {
          pattern,
          category: info.lastFailureType ? info.lastFailureType.split(':')[0] : 'General',
          occurrences: info.failureCount,
          affectedProblems: detail?.problemIds.size ?? 1,
          improving: Boolean(detail && detail.improvingCount > 0),
          suggestion: `You have ${info.failureCount} recorded misses in ${pattern}${info.lastFailureType ? ` (${info.lastFailureType})` : ''}. Review due cards before attempting new problems.`,
        };
      });

    // Learning outcomes computed strictly from real Submission & RevisionCard records
    const subsByProblem = new Map<string, typeof allUserSubmissions>();
    for (const sub of allUserSubmissions) {
      const list = subsByProblem.get(sub.problemId) || [];
      list.push(sub);
      subsByProblem.set(sub.problemId, list);
    }
    const attemptedProblems = subsByProblem.size;
    let firstAttemptSolved = 0;
    let retriedProblems = 0;
    let retryRecovered = 0;
    for (const subs of subsByProblem.values()) {
      const firstAccepted = subs[0]?.status === 'Accepted';
      const anyAccepted = subs.some((s) => s.status === 'Accepted');
      if (firstAccepted) {
        firstAttemptSolved += 1;
      } else {
        retriedProblems += 1;
        if (anyAccepted) retryRecovered += 1;
      }
    }

    const reviewedCards = revisionCards.filter((c) => Boolean(c.lastReviewedAt));
    let beforeTotal = 0;
    let beforeAccepted = 0;
    let afterTotal = 0;
    let afterAccepted = 0;
    for (const card of reviewedCards) {
      if (!card.lastReviewedAt) continue;
      const pivotTs = new Date(card.lastReviewedAt).getTime();
      const problemSubs = subsByProblem.get(card.problemId) || [];
      for (const s of problemSubs) {
        const ts = new Date(s.createdAt).getTime();
        if (ts <= pivotTs) {
          beforeTotal += 1;
          if (s.status === 'Accepted') beforeAccepted += 1;
        } else {
          afterTotal += 1;
          if (s.status === 'Accepted') afterAccepted += 1;
        }
      }
    }

    const learningOutcomes: DashboardStatsResponse['learningOutcomes'] = {
      attemptedProblems,
      firstAttemptSuccessRate: attemptedProblems > 0 ? Math.round((firstAttemptSolved / attemptedProblems) * 100) : null,
      retriedProblems,
      independentRetrySuccessRate: retriedProblems > 0 ? Math.round((retryRecovered / retriedProblems) * 100) : null,
      repeatMistakeRate:
        revisionCards.length > 0
          ? Math.round((revisionCards.filter((c) => c.failureCount >= 2).length / revisionCards.length) * 100)
          : null,
      postRevisionImprovement: {
        beforeRate: beforeTotal > 0 ? Math.round((beforeAccepted / beforeTotal) * 100) : null,
        afterRate: afterTotal > 0 ? Math.round((afterAccepted / afterTotal) * 100) : null,
        sampleSize: reviewedCards.length,
        sufficientData: reviewedCards.length >= 3 && beforeTotal > 0 && afterTotal > 0,
      },
    };

    const responseData: DashboardStatsResponse = {
      user: {
        name: userName,
        email: userEmail,
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(userName)}`,
        rating: currentRating,
        ratingTier: getRatingTier(currentRating),
        streak,
      },
      solved: {
        easy: solvedEasy,
        medium: solvedMedium,
        hard: solvedHard,
        total: totalSolved,
        totalEasy: sysTotalEasy,
        totalMedium: sysTotalMedium,
        totalHard: sysTotalHard,
      },
      accuracy,
      avgTime: {
        easy: '-',
        medium: '-',
        hard: '-',
      },
      topicMastery: topicMasteryList,
      ratingHistory,
      activityMatrix,
      badges,
      dueRevisionCount: dueCards.length,
      weakSpots,
      mistakeBreakdown,
      recommendedNext,
      revisionSummary: {
        dueToday: dueTodayOnlyCount,
        overdue: overdueCount,
        upcoming: upcomingCount,
        completed: completedReviewsCount,
        mastered: masteredCardsCount,
      },
      dailyPlan,
      topicProficiency,
      repeatedMistakes,
      learningOutcomes,
    };

    return NextResponse.json(responseData);
  } catch (error: unknown) {
    console.error('Error in /api/dashboard/stats:', error);
    return NextResponse.json(
      { error: 'Failed to fetch dashboard stats' },
      { status: 500 }
    );
  }
}
