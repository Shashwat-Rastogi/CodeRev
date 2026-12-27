import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';

export const BOT_USER_ID = 'ai_bot_gemini';

interface Battle {
  id: string;
  problemIds: string;
  startedAt: Date | null;
  createdAt: Date;
  durationSeconds: number;
}

/** Seconds a practice bot takes to solve a problem: harder problems take longer, and each room differs. */
export function botSolveSeconds(roomId: string, difficulty: string, durationSeconds: number): number {
  const share = difficulty === 'HARD' ? 0.8 : difficulty === 'MEDIUM' ? 0.6 : 0.4;
  const jitter = createHash('sha256').update(roomId).digest()[0] / 255 - 0.5;
  return Math.round(durationSeconds * (share + jitter * 0.2));
}

function pointsFor(difficulty: string, elapsedSeconds: number, durationSeconds: number): number {
  const base = difficulty === 'HARD' ? 200 : difficulty === 'MEDIUM' ? 150 : 100;
  return base + (elapsedSeconds <= Math.floor(durationSeconds / 2) ? 50 : 0);
}

export function parseProblemIds(room: Battle): string[] {
  const parsed: unknown = JSON.parse(room.problemIds || '[]');
  return Array.isArray(parsed) ? parsed.map(String) : [];
}

/** The room as clients may see it: the problems stay secret until the battle starts. */
export function visibleRoom<T extends { status: string; problemIds: string }>(room: T): T {
  return room.status === 'WAITING' ? { ...room, problemIds: '[]' } : room;
}

/** Totals a player's accepted solutions in this battle. Safe to repeat, because nothing is incremented. */
export async function scoreBattle(db: Prisma.TransactionClient, room: Battle, userId: string) {
  const startedAt = room.startedAt ?? room.createdAt;
  const problemIds = parseProblemIds(room);
  const [problems, accepted] = await Promise.all([
    db.problem.findMany({ where: { id: { in: problemIds } }, select: { id: true, difficulty: true } }),
    db.submission.findMany({
      where: {
        userId,
        problemId: { in: problemIds },
        status: 'Accepted',
        createdAt: { gte: startedAt, lte: new Date(startedAt.getTime() + room.durationSeconds * 1000) },
      },
      orderBy: { createdAt: 'asc' },
      select: { problemId: true, createdAt: true },
    }),
  ]);
  const solved = new Map<string, Date>();
  for (const submission of accepted) {
    if (!solved.has(submission.problemId)) solved.set(submission.problemId, submission.createdAt);
  }
  const score = problems.reduce((total, problem) => {
    const at = solved.get(problem.id);
    if (!at) return total;
    return total + pointsFor(problem.difficulty, Math.floor((at.getTime() - startedAt.getTime()) / 1000), room.durationSeconds);
  }, 0);
  return { solvedIds: [...solved.keys()], score, total: problems.length };
}

/** Lets the bot finish a duel once its solving time has passed and nobody has won yet. */
export async function advanceBot(db: Prisma.TransactionClient, room: Battle, now = new Date()): Promise<boolean> {
  if (!room.startedAt) return false;
  const problem = await db.problem.findFirst({
    where: { id: { in: parseProblemIds(room) } }, select: { difficulty: true },
  });
  if (!problem) return false;
  const seconds = botSolveSeconds(room.id, problem.difficulty, room.durationSeconds);
  const solvedAt = new Date(room.startedAt.getTime() + seconds * 1000);
  if (now < solvedAt) return false;
  const claimed = await db.customRoom.updateMany({
    where: { id: room.id, status: 'IN_PROGRESS' },
    data: { status: 'FINISHED', endedAt: solvedAt, winnerId: BOT_USER_ID },
  });
  if (claimed.count === 0) return false;
  await db.roomParticipant.updateMany({
    where: { roomId: room.id, userId: BOT_USER_ID },
    data: { solved: 1, progress: 'SOLVED', acceptedAt: solvedAt, score: pointsFor(problem.difficulty, seconds, room.durationSeconds) },
  });
  return true;
}
