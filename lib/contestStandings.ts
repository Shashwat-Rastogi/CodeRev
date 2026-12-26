import { Prisma } from '@prisma/client';

const WRONG_ATTEMPT_PENALTY_MINUTES = 5;
/** Attempts that never reached the tests do not cost penalty time. */
const NOT_PENALIZED = new Set(['Compilation Error', 'Judge Unavailable', 'Internal Error']);

export interface ProblemStanding {
  points: number;
  timeMinutes: number;
  attempts: number;
}

export interface Standing {
  participantId: string;
  userId: string;
  name: string;
  oldRating: number;
  newRating: number;
  attempted: boolean;
  score: number;
  penaltyMinutes: number;
  finishTime: Date | null;
  problemScores: Record<string, ProblemStanding>;
}

/**
 * Ranks participants from the submissions they made while the contest was running, so a
 * solution counts the same whether it was sent from the arena or the problem workspace.
 */
export async function getContestStandings(
  db: Prisma.TransactionClient,
  contest: { id: string; startTime: Date; endTime: Date },
): Promise<Standing[]> {
  const [problems, participants] = await Promise.all([
    db.contestProblem.findMany({ where: { contestId: contest.id }, select: { problemId: true, points: true } }),
    db.contestParticipant.findMany({ where: { contestId: contest.id, userId: { not: null } } }),
  ]);
  const submissions = await db.submission.findMany({
    where: {
      userId: { in: participants.map((participant) => participant.userId as string) },
      problemId: { in: problems.map((problem) => problem.problemId) },
      createdAt: { gte: contest.startTime, lte: contest.endTime },
    },
    orderBy: { createdAt: 'asc' },
    select: { userId: true, problemId: true, status: true, createdAt: true },
  });
  const points = new Map(problems.map((problem) => [problem.problemId, problem.points]));

  const standings = new Map(participants.map((participant): [string, Standing] => [participant.userId as string, {
    participantId: participant.id,
    userId: participant.userId as string,
    name: participant.name,
    oldRating: participant.oldRating,
    newRating: participant.newRating,
    attempted: false,
    score: 0,
    penaltyMinutes: 0,
    finishTime: null,
    problemScores: {},
  }]));

  for (const submission of submissions) {
    const standing = standings.get(submission.userId as string)!;
    standing.attempted = true;
    const problem = (standing.problemScores[submission.problemId] ??= { points: 0, timeMinutes: 0, attempts: 0 });
    if (problem.points > 0) continue;
    if (submission.status === 'Accepted') {
      problem.points = points.get(submission.problemId)!;
      problem.timeMinutes = Math.floor((submission.createdAt.getTime() - contest.startTime.getTime()) / 60_000);
      problem.attempts += 1;
      standing.score += problem.points;
      standing.penaltyMinutes += problem.timeMinutes + (problem.attempts - 1) * WRONG_ATTEMPT_PENALTY_MINUTES;
      standing.finishTime = submission.createdAt;
    } else if (!NOT_PENALIZED.has(submission.status)) {
      problem.attempts += 1;
    }
  }

  return [...standings.values()].sort((a, b) =>
    b.score - a.score ||
    a.penaltyMinutes - b.penaltyMinutes ||
    (a.finishTime?.getTime() ?? 0) - (b.finishTime?.getTime() ?? 0) ||
    a.name.localeCompare(b.name));
}
