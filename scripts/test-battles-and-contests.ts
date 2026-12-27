/** Checks battle scoring, the practice bot, contest standings and the weekly schedule. Needs a database. */
import './load-env';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { GET as getRoom, POST as postRoom } from '../app/api/rooms/[code]/route';
import { signToken } from '../lib/auth';
import { BOT_USER_ID, botSolveSeconds } from '../lib/battle';
import { ensureUpcomingContest, nextWeeklyStart } from '../lib/contestSchedule';
import { getContestStandings } from '../lib/contestStandings';
import { prisma } from '../lib/prisma';

const stamp = Date.now();
const MINUTE = 60_000;

async function main() {
  const [a, b] = await Promise.all(['a', 'b'].map((name) => prisma.user.create({
    data: { email: `battle-${name}-${stamp}@coderev.test`, name: `Battle ${name}`, passwordHash: '' },
  })));
  const problems = await prisma.problem.findMany({ where: { slug: { in: ['two-sum', 'lru-cache', 'add-two-numbers'] } } });
  assert.equal(problems.length, 3);
  const roomIds: string[] = [];
  const contestIds: string[] = [];
  const accept = (userId: string, problemId: string, createdAt = new Date(), status = 'Accepted') =>
    prisma.submission.create({ data: { userId, problemId, code: 'x', language: 'python', status, createdAt } });
  const call = (code: string, user: typeof a, body?: object) => {
    const request = new NextRequest(`http://localhost:3000/api/rooms/${code}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', Cookie: `codeforge_session=${signToken(user)}` },
      body: body && JSON.stringify(body),
    });
    return (body ? postRoom : getRoom)(request, { params: Promise.resolve({ code }) });
  };
  const createRoom = async (mode: string, startedAt: Date, problemIds: string[], userIds: string[]) => {
    const room = await prisma.customRoom.create({
      data: {
        code: `T${roomIds.length}-${stamp}`, name: 'Test', hostName: a.name, mode, status: 'IN_PROGRESS', startedAt,
        problemIds: JSON.stringify(problemIds), problemCount: problemIds.length,
        participants: { create: userIds.map((userId) => ({ userId, userName: userId })) },
      },
    });
    roomIds.push(room.id);
    return room;
  };

  try {
    const squad = await createRoom('SQUAD', new Date(stamp - MINUTE), problems.map((problem) => problem.id), [a.id, b.id]);
    for (const [index, problem] of problems.entries()) {
      await accept(a.id, problem.id);
      const response = await call(squad.code, a, { action: 'SCORE_POINTS', problemId: problem.id });
      assert.equal(response.status, 200);
      const me = (await response.json()).room.participants.find((participant: { userId: string }) => participant.userId === a.id);
      assert.equal(me.solved, index + 1);
    }
    assert.equal((await call(squad.code, a, { action: 'SCORE_POINTS', problemId: problems[0].id })).status, 409);
    const view = await (await call(squad.code, a)).json();
    assert.equal(view.solvedProblemIds.length, 3);
    assert.deepEqual(view.problems.map((problem: { id: string }) => problem.id), problems.map((problem) => problem.id));
    console.log('  ✓ Every problem in a squad battle scores once');

    const early = await createRoom('DUEL', new Date(Date.now() - MINUTE), [problems[0].id], [a.id, BOT_USER_ID]);
    assert.equal((await (await call(early.code, a)).json()).room.status, 'IN_PROGRESS');
    const late = await createRoom('DUEL', new Date(Date.now() - 14 * MINUTE), [problems[0].id], [b.id, BOT_USER_ID]);
    const finished = (await (await call(late.code, b)).json()).room;
    assert.equal(finished.status, 'FINISHED');
    assert.equal(finished.winnerId, BOT_USER_ID);
    for (const difficulty of ['EASY', 'MEDIUM', 'HARD']) assert.ok(botSolveSeconds('any', difficulty, 900) < 900);
    console.log('  ✓ The practice bot finishes a duel when its time comes');

    const startTime = new Date(stamp - 60 * MINUTE);
    const contest = await prisma.contest.create({
      data: {
        title: `Standings ${stamp}`, description: '', startTime, endTime: new Date(stamp - MINUTE),
        contestProblems: { create: problems.slice(0, 2).map((problem, index) => ({ problemId: problem.id, points: 100 * (index + 1), order: index + 1 })) },
        contestParticipants: { create: [a, b].map((user) => ({ userId: user.id, name: user.name })) },
      },
    });
    contestIds.push(contest.id);
    const at = (minutes: number) => new Date(startTime.getTime() + minutes * MINUTE);
    await accept(a.id, problems[0].id, at(5), 'Wrong Answer');
    await accept(a.id, problems[0].id, at(6), 'Compilation Error');
    await accept(a.id, problems[0].id, at(10));
    await accept(a.id, problems[0].id, at(20));
    await accept(b.id, problems[0].id, at(12));
    const standings = await getContestStandings(prisma, contest);
    assert.deepEqual(standings.map((entry) => [entry.userId, entry.score, entry.penaltyMinutes]), [[b.id, 100, 12], [a.id, 100, 15]]);
    assert.deepEqual(standings[1].problemScores[problems[0].id], { points: 100, timeMinutes: 10, attempts: 2 });
    console.log('  ✓ Contest standings count each problem once and add penalty time for wrong answers');

    assert.equal(nextWeeklyStart(new Date('2027-01-02T00:00:00Z')).toISOString(), '2027-01-03T14:30:00.000Z');
    assert.equal(nextWeeklyStart(new Date('2027-01-03T14:00:00Z')).toISOString(), '2027-01-03T14:30:00.000Z');
    assert.equal(nextWeeklyStart(new Date('2027-01-03T14:30:00Z')).toISOString(), '2027-01-10T14:30:00.000Z');
    const future = new Date('2099-06-01T00:00:00Z');
    contestIds.push(`weekly-${nextWeeklyStart(future).toISOString().slice(0, 10)}`);
    await Promise.all([1, 2, 3].map(() => ensureUpcomingContest(future)));
    const scheduled = await prisma.contest.findMany({ where: { startTime: { gt: future } }, include: { contestProblems: true } });
    assert.equal(scheduled.length, 1);
    assert.equal(new Set(scheduled[0].contestProblems.map((link) => link.problemId)).size, 4);
    console.log('  ✓ Exactly one weekly contest is scheduled at a time');
  } finally {
    await prisma.submission.deleteMany({ where: { userId: { in: [a.id, b.id] } } });
    await prisma.customRoom.deleteMany({ where: { id: { in: roomIds } } });
    await prisma.contest.deleteMany({ where: { id: { in: contestIds } } });
    await prisma.user.deleteMany({ where: { id: { in: [a.id, b.id] } } });
    await prisma.$disconnect();
  }
  console.log('Battle and contest checks passed.');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
