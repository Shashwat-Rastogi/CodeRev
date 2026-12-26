import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';

/** Results caused by the platform rather than by the submitted code. They never count against a user. */
export const UNJUDGED_STATUSES = ['Judge Unavailable', 'Internal Error', 'JUDGE_UNAVAILABLE', 'INTERNAL_ERROR'];

const DAY_MS = 24 * 60 * 60 * 1000;
const utcDay = (date: Date) => Math.floor(date.getTime() / DAY_MS);

/** Number of consecutive UTC days, ending today or yesterday, with an accepted solution. */
export function computeStreak(acceptedAt: Date[], now = new Date()): number {
  const days = new Set(acceptedAt.map(utcDay));
  let day = days.has(utcDay(now)) ? utcDay(now) : utcDay(now) - 1;
  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day -= 1;
  }
  return streak;
}

/** A stored streak only counts while the last accepted solution was today or yesterday. */
export function activeStreak(progress: { streak: number; lastActiveDate: Date | null } | null | undefined, now = new Date()): number {
  if (!progress?.lastActiveDate) return 0;
  return utcDay(now) - utcDay(progress.lastActiveDate) <= 1 ? progress.streak : 0;
}

/** Rebuilds progress from distinct accepted problems so duplicate submissions cannot inflate it. */
export async function syncAcceptedProgress(userId: string): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await prisma.$transaction(async (tx) => {
        const acceptedSubmissions = await tx.submission.findMany({
          where: { userId, status: 'Accepted' },
          distinct: ['problemId'],
          select: { problem: { select: { difficulty: true } } },
        });

        const counts = acceptedSubmissions.reduce(
          (result, submission) => {
            if (submission.problem.difficulty === 'EASY') result.solvedEasy += 1;
            if (submission.problem.difficulty === 'MEDIUM') result.solvedMedium += 1;
            if (submission.problem.difficulty === 'HARD') result.solvedHard += 1;
            return result;
          },
          { solvedEasy: 0, solvedMedium: 0, solvedHard: 0 },
        );

        const acceptedDates = await tx.submission.findMany({
          where: { userId, status: 'Accepted' },
          orderBy: { createdAt: 'desc' },
          select: { createdAt: true },
        });
        const streak = computeStreak(acceptedDates.map((submission) => submission.createdAt));

        await tx.userProgress.upsert({
          where: { userId },
          create: { userId, ...counts, streak, lastActiveDate: new Date() },
          update: { ...counts, streak, lastActiveDate: new Date() },
        });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      return;
    } catch (error: unknown) {
      const isSerializationConflict = error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034';
      if (!isSerializationConflict || attempt === 2) throw error;
    }
  }
}
