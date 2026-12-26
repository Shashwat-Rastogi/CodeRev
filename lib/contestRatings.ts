import { prisma } from '@/lib/prisma';
import { calculateRatingUpdate } from '@/lib/rating';

interface FinishedContest {
  id: string;
  isRated: boolean;
  startTime: Date;
  endTime: Date;
  status: string;
}

/**
 * Applies rating changes the first time a finished rated contest is viewed.
 * Switching the stored status to ENDED claims the work, so concurrent requests
 * cannot rate the same contest twice.
 */
export async function finalizeContestRatings(contest: FinishedContest, now = new Date()): Promise<void> {
  if (now <= contest.endTime || contest.status === 'ENDED') return;

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.contest.updateMany({
      where: { id: contest.id, status: { not: 'ENDED' } },
      data: { status: 'ENDED' },
    });
    if (claimed.count === 0 || !contest.isRated) return;

    const [problems, participants] = await Promise.all([
      tx.contestProblem.findMany({ where: { contestId: contest.id }, select: { problemId: true, points: true } }),
      tx.contestParticipant.findMany({
        where: { contestId: contest.id, userId: { not: null } },
        orderBy: [{ score: 'desc' }, { finishTime: 'asc' }],
      }),
    ]);
    const attempts = await tx.submission.groupBy({
      by: ['userId'],
      where: {
        userId: { in: participants.map((participant) => participant.userId as string) },
        problemId: { in: problems.map((problem) => problem.problemId) },
        createdAt: { gte: contest.startTime, lte: contest.endTime },
      },
    });
    // Registering without submitting anything does not cost rating.
    const active = new Set(attempts.map((attempt) => attempt.userId));
    const ranked = participants.filter((participant) => active.has(participant.userId));
    // A rating measures results against other people, so a solo contest leaves it unchanged.
    if (ranked.length < 2) return;

    const history = await tx.userRating.findMany({
      where: { userId: { in: ranked.map((participant) => participant.userId as string) } },
      orderBy: { timestamp: 'desc' },
      distinct: ['userId'],
      select: { userId: true, rating: true },
    });
    const ratings = new Map(history.map((entry) => [entry.userId, entry.rating]));
    const ratingOf = (userId: string | null) => ratings.get(userId) ?? 1200;
    const maxScore = problems.reduce((sum, problem) => sum + problem.points, 0);

    for (const [index, participant] of ranked.entries()) {
      const update = calculateRatingUpdate({
        currentRating: ratingOf(participant.userId),
        rank: index + 1,
        totalParticipants: ranked.length,
        score: participant.score,
        maxScore,
        opponentRatings: ranked.filter((other) => other !== participant).map((other) => ratingOf(other.userId)),
      });
      await tx.contestParticipant.update({
        where: { id: participant.id },
        data: { oldRating: ratings.get(participant.userId) ?? 0, newRating: update.newRating },
      });
      await tx.userRating.create({
        data: { userId: participant.userId, contestId: contest.id, rating: update.newRating, delta: update.delta, timestamp: contest.endTime },
      });
    }
  }, { timeout: 20_000 });
}
