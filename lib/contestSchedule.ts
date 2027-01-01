import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

const DURATION_MS = 90 * 60 * 1000;
const PROBLEM_SET = [
  { difficulty: 'EASY', points: 100 },
  { difficulty: 'MEDIUM', points: 250 },
  { difficulty: 'MEDIUM', points: 500 },
  { difficulty: 'HARD', points: 1000 },
];

/** Contests saved before the site was renamed still have an old name in their stored title. */
export function contestTitle(storedTitle: string): string {
  return storedTitle.replace(/^Code(?:Rev|Forge)\b/, 'AlgoLume');
}

/** Sundays at 14:30 UTC, which is 8 PM in India. */
export function nextWeeklyStart(now: Date): Date {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 14, 30));
  start.setUTCDate(start.getUTCDate() + ((7 - start.getUTCDay()) % 7));
  if (start <= now) start.setUTCDate(start.getUTCDate() + 7);
  return start;
}

/** Schedules the next rated weekly contest unless one is already coming up. */
export async function ensureUpcomingContest(now = new Date()): Promise<void> {
  if (await prisma.contest.findFirst({ where: { startTime: { gt: now } }, select: { id: true } })) return;

  const recentContests = await prisma.contest.findMany({
    orderBy: { startTime: 'desc' }, take: 20, select: { contestProblems: { select: { problemId: true } } },
  });
  const used = new Set(recentContests.flatMap((contest) => contest.contestProblems.map((link) => link.problemId)));
  const pool = await prisma.problem.findMany({
    where: { testCases: { some: {} } }, select: { id: true, difficulty: true },
  });
  const chosen: Array<{ problemId: string; points: number; order: number }> = [];
  for (const slot of PROBLEM_SET) {
    const candidates = pool.filter((problem) => problem.difficulty === slot.difficulty && !used.has(problem.id));
    if (candidates.length === 0) continue;
    const problem = candidates[crypto.randomInt(candidates.length)];
    used.add(problem.id);
    chosen.push({ problemId: problem.id, points: slot.points, order: chosen.length + 1 });
  }
  if (chosen.length === 0) return;

  const startTime = nextWeeklyStart(now);
  const date = startTime.toISOString().slice(0, 10);
  try {
    // The date in the id makes concurrent requests collide instead of scheduling twice.
    await prisma.contest.create({
      data: {
        id: `weekly-${date}`,
        title: `AlgoLume Weekly Contest ${date}`,
        description: `${chosen.length} problems in 90 minutes. Your rating changes when at least two people take part.`,
        startTime,
        endTime: new Date(startTime.getTime() + DURATION_MS),
        isRated: true,
        status: 'UPCOMING',
        contestProblems: { create: chosen },
      },
    });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
  }
}
