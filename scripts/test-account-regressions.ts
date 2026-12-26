/** Regression checks for sessions, streaks, contest ratings, idempotency and account deletion. Needs a database. */
import './load-env';
import assert from 'node:assert/strict';
import { NextRequest, NextResponse } from 'next/server';
import { DELETE as deleteAccount } from '../app/api/auth/account/route';
import { POST as login } from '../app/api/auth/login/route';
import { GET as me } from '../app/api/auth/me/route';
import { GET as contestDetail } from '../app/api/contests/[id]/route';
import { GET as listProblems } from '../app/api/problems/route';
import { POST as joinRoom } from '../app/api/rooms/join/route';
import { POST as submit } from '../app/api/submissions/route';
import { hashPassword, signToken } from '../lib/auth';
import { withIdempotency } from '../lib/idempotency';
import { prisma } from '../lib/prisma';
import { activeStreak, computeStreak } from '../lib/progress';

const DAY = 24 * 60 * 60 * 1000;
const PASSWORD = 'RegressionPass123!';
const stamp = Date.now();

function request(path: string, options: { method?: string; body?: string; token?: string; headers?: Record<string, string> } = {}) {
  return new NextRequest(`http://localhost:3000${path}`, {
    method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Cookie: `codeforge_session=${options.token}` } : {}),
      ...options.headers,
    },
    body: options.body,
  });
}

async function main() {
  const users = await Promise.all(['a', 'b', 'c'].map((name) => prisma.user.create({
    data: { email: `regression-${name}-${stamp}@coderev.test`, name: `Regression ${name}`, passwordHash: hashPassword(PASSWORD) },
  })));
  const [a, b, idle] = users;
  const problem = await prisma.problem.findUniqueOrThrow({ where: { slug: 'two-sum' } });
  const contestIds: string[] = [];
  const roomIds: string[] = [];

  try {
    // A password reset raises tokenVersion. Old sessions must stop working and new ones must work.
    const oldToken = signToken({ ...a, tokenVersion: 0 });
    await prisma.user.update({ where: { id: a.id }, data: { tokenVersion: 3 } });
    const stale = await (await me(request('/api/auth/me', { token: oldToken }))).json();
    assert.equal(stale.user, null);
    const signIn = await login(request('/api/auth/login', { body: JSON.stringify({ email: a.email, password: PASSWORD }) }));
    assert.equal(signIn.status, 200);
    const token = signIn.cookies.get('codeforge_session')!.value;
    const current = await (await me(request('/api/auth/me', { token }))).json();
    assert.equal(current.user?.id, a.id);
    assert.equal('tokenVersion' in current.user, false);
    console.log('  ✓ Signing in works after a password reset and revoked sessions are signed out');

    const now = new Date('2026-05-10T12:00:00Z');
    const daysAgo = (days: number) => new Date(now.getTime() - days * DAY);
    assert.equal(computeStreak([], now), 0);
    assert.equal(computeStreak([daysAgo(0), daysAgo(0), daysAgo(1), daysAgo(2), daysAgo(4)], now), 3);
    assert.equal(computeStreak([daysAgo(1), daysAgo(2)], now), 2);
    assert.equal(computeStreak([daysAgo(2), daysAgo(3)], now), 0);
    assert.equal(activeStreak({ streak: 5, lastActiveDate: daysAgo(1) }, now), 5);
    assert.equal(activeStreak({ streak: 5, lastActiveDate: daysAgo(2) }, now), 0);
    console.log('  ✓ Streaks count consecutive days and lapse after a missed day');

    const ended = await prisma.contest.create({
      data: {
        title: `Regression ended ${stamp}`, description: '', isRated: true, status: 'ACTIVE',
        startTime: new Date(stamp - 2 * DAY), endTime: new Date(stamp - DAY),
        contestProblems: { create: { problemId: problem.id, points: 100, order: 1 } },
        contestParticipants: { create: [
          { userId: a.id, name: a.name, score: 100, finishTime: new Date(stamp - 1.5 * DAY) },
          { userId: b.id, name: b.name, score: 0 },
          { userId: idle.id, name: idle.name, score: 0 },
        ] },
      },
    });
    contestIds.push(ended.id);
    await prisma.submission.createMany({ data: [
      { userId: a.id, problemId: problem.id, code: 'x', language: 'python', status: 'Accepted', createdAt: new Date(stamp - 1.5 * DAY) },
      { userId: b.id, problemId: problem.id, code: 'x', language: 'python', status: 'Wrong Answer', createdAt: new Date(stamp - 1.5 * DAY) },
    ] });
    const view = (id: string) => contestDetail(request(`/api/contests/${id}`), { params: Promise.resolve({ id }) });
    const views = await Promise.all([view(ended.id), view(ended.id), view(ended.id)]);
    assert.ok(views.every((response) => response.status === 200));
    const ratings = await prisma.userRating.findMany({ where: { contestId: ended.id } });
    assert.equal(ratings.length, 2, 'each active participant is rated once and idle ones are not');
    assert.ok(ratings.find((rating) => rating.userId === a.id)!.delta > 0);
    assert.ok(ratings.find((rating) => rating.userId === b.id)!.delta < 0);
    console.log('  ✓ A finished rated contest updates ratings exactly once');

    const upcoming = await prisma.contest.create({
      data: {
        title: `Regression upcoming ${stamp}`, description: '', startTime: new Date(stamp + DAY), endTime: new Date(stamp + 2 * DAY),
        contestProblems: { create: { problemId: problem.id, points: 100, order: 1 } },
      },
    });
    contestIds.push(upcoming.id);
    assert.deepEqual((await (await view(upcoming.id)).json()).contest.problems, []);
    console.log('  ✓ Contest problems stay hidden until the contest starts');

    const key = `regression-${stamp}`;
    let runs = 0;
    const attempt = () => withIdempotency(
      request('/api/submissions', { body: '{}', headers: { 'Idempotency-Key': key } }), 'regression',
      async () => { runs += 1; if (runs === 1) throw new Error('handler failed'); return NextResponse.json({ runs }); },
    );
    await assert.rejects(attempt(), /handler failed/);
    assert.equal(runs, 1, 'a failing handler runs once per request');
    assert.equal((await (await attempt()).json()).runs, 2);
    assert.equal((await (await attempt()).json()).runs, 2);
    console.log('  ✓ Idempotent requests run their handler once and can be retried after a failure');

    const search = await (await listProblems(request('/api/problems?search=tWO+sUM'))).json();
    assert.ok(search.problems.some((item: { slug: string }) => item.slug === 'two-sum'));
    assert.equal((await submit(request('/api/submissions', { body: '{not json', token }))).status, 400);
    console.log('  ✓ Problem search ignores case and malformed bodies return 400');

    const duel = await prisma.customRoom.create({
      data: {
        code: `REG-${stamp}`, name: 'Regression duel', hostName: a.name, problemIds: '[]', mode: 'DUEL',
        participants: { create: [a, b].map((user) => ({ userId: user.id, userName: user.name })) },
      },
    });
    roomIds.push(duel.id);
    const third = await joinRoom(request('/api/rooms/join', { body: JSON.stringify({ roomCode: duel.code }), token: signToken(idle) }));
    assert.equal(third.status, 409);
    console.log('  ✓ A duel cannot be joined by a third coder');

    await prisma.mockInterviewSession.create({ data: { userId: a.id, company: 'Any', topic: 'Arrays', problemTitle: 'Two Sum' } });
    const removed = await deleteAccount(request('/api/auth/account', { method: 'DELETE', body: JSON.stringify({ confirmation: 'DELETE' }), token }));
    assert.equal(removed.status, 200);
    assert.equal(await prisma.mockInterviewSession.count({ where: { userId: a.id } }), 0);
    assert.equal((await (await me(request('/api/auth/me', { token }))).json()).user, null);
    console.log('  ✓ Deleting an account removes interview transcripts and ends its sessions');
  } finally {
    const ids = users.map((user) => user.id);
    await prisma.contest.deleteMany({ where: { id: { in: contestIds } } });
    await prisma.customRoom.deleteMany({ where: { id: { in: roomIds } } });
    await prisma.submission.deleteMany({ where: { userId: { in: ids } } });
    await prisma.mockInterviewSession.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  }
  console.log('Account and progress regression checks passed.');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
