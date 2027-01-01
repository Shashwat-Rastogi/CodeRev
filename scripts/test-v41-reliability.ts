import './load-env';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { prisma } from '../lib/prisma';
import { hashPassword, signToken } from '../lib/auth';
import {
  GET as getMockInterview,
  POST as postMockInterview,
} from '../app/api/ai/mock-interview/route';
import { parseModelJson } from '../lib/freemodel';
import { isValidEvaluationReport, readEvaluationReport } from '../lib/mockInterview';
import {
  GET as getRevision,
  POST as postRevision,
  PATCH as patchRevision,
} from '../app/api/revision/route';
import { computeSm2Update, MAX_EASE_FACTOR, MAX_INTERVAL_DAYS, MIN_EASE_FACTOR } from '../lib/revisionSchedule';

async function run() {
  // 1. SM-2 scheduler unit checks
  const again = computeSm2Update({ interval: 6, easeFactor: 1.4, repetitions: 3, quality: 'AGAIN' });
  assert.equal(again.nextInterval, 1);
  assert.equal(again.nextRepetitions, 0);
  assert.equal(again.nextEaseFactor, MIN_EASE_FACTOR);

  const hard = computeSm2Update({ interval: 10, easeFactor: 2.5, repetitions: 2, quality: 'HARD' });
  assert.equal(hard.nextInterval, 12);
  assert.equal(hard.nextRepetitions, 3);
  assert.ok(hard.nextEaseFactor < 2.5);

  const good1 = computeSm2Update({ interval: 1, easeFactor: 2.5, repetitions: 0, quality: 'GOOD' });
  assert.equal(good1.nextInterval, 1);
  const good2 = computeSm2Update({ interval: 1, easeFactor: 2.5, repetitions: 1, quality: 'GOOD' });
  assert.equal(good2.nextInterval, 6);
  const good3 = computeSm2Update({ interval: 6, easeFactor: 2.5, repetitions: 2, quality: 'GOOD' });
  assert.equal(good3.nextInterval, 15);

  const easy = computeSm2Update({ interval: 120, easeFactor: 2.95, repetitions: 5, quality: 'EASY' });
  assert.equal(easy.nextInterval, MAX_INTERVAL_DAYS);
  assert.equal(easy.nextEaseFactor, MAX_EASE_FACTOR);
  console.log('  ✓ SM-2 scheduler: AGAIN, HARD, GOOD, EASY bounds verified');

  // 2. Evaluation validator checks
  assert.equal(isValidEvaluationReport(null), false);
  assert.equal(isValidEvaluationReport({ score: 85, verdict: 'Invalid' }), false);
  assert.equal(
    isValidEvaluationReport({
      score: 78,
      problemSolvingScore: 80,
      codeQualityScore: 76,
      technicalCommunication: 'Clear',
      summary: 'Solid approach',
      keyStrengths: ['Clean'],
      areasToImprove: ['Edge cases'],
      verdict: 'Hire',
    }),
    true,
  );
  const loose = readEvaluationReport({
    score: 0, problemSolvingScore: '35/100', codeQualityScore: '20', technicalCommunication: { clarity: 'Short', questions: 'None asked' },
    summary: 'Hardly began', keyStrengths: 'Honest', areasToImprove: ['Write code'], verdict: 'no hire.',
  });
  assert.deepEqual(loose, {
    score: 1, problemSolvingScore: 35, codeQualityScore: 20, technicalCommunication: 'Short None asked',
    summary: 'Hardly began', keyStrengths: ['Honest'], areasToImprove: ['Write code'], verdict: 'No Hire',
  });
  assert.equal(readEvaluationReport({ summary: 'No score given', verdict: 'Hire' }), null);
  assert.equal(readEvaluationReport('sorry'), null);
  assert.deepEqual(parseModelJson('Here is the report:\n```json\n{"score": 5}\n```\nGood luck'), { score: 5 });
  assert.throws(() => parseModelJson('The service is busy'));
  console.log('  ✓ Evaluation schema validator verified');

  // 3. Mock interview persistence, ownership & honest 503 outage handling + Revision history
  const ts = Date.now();
  const userA = await prisma.user.create({
    data: { email: `v41-a-${ts}@coderev.test`, name: 'V41 User A', passwordHash: hashPassword('V41Pass123!') },
  });
  const userB = await prisma.user.create({
    data: { email: `v41-b-${ts}@coderev.test`, name: 'V41 User B', passwordHash: hashPassword('V41Pass123!') },
  });
  const tokenA = signToken({ id: userA.id, email: userA.email, name: userA.name, role: 'USER', tokenVersion: 0 });
  const tokenB = signToken({ id: userB.id, email: userB.email, name: userB.name, role: 'USER', tokenVersion: 0 });

  const problem = await prisma.problem.findFirst({ where: { slug: 'two-sum' }, select: { id: true } });
  assert.ok(problem, 'two-sum problem must exist');

  try {
    // Unauth GET denied
    const unauthGet = await getMockInterview(new NextRequest('http://localhost:3000/api/ai/mock-interview'));
    assert.equal(unauthGet.status, 401);

    // Start session for User A
    const startRes = await postMockInterview(
      new NextRequest('http://localhost:3000/api/ai/mock-interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: `codeforge_session=${tokenA}` },
        body: JSON.stringify({ action: 'start', company: 'Google', topic: 'Arrays & Hashing' }),
      }),
    );
    assert.equal(startRes.status, 200);
    const startJson = await startRes.json();
    assert.ok(startJson.sessionId);
    assert.equal(startJson.status, 'IN_PROGRESS');

    // User B cannot read User A's session
    const crossRead = await getMockInterview(
      new NextRequest(`http://localhost:3000/api/ai/mock-interview?sessionId=${startJson.sessionId}`, {
        headers: { Cookie: `codeforge_session=${tokenB}` },
      }),
    );
    assert.equal(crossRead.status, 404);

    // Save message + code for User A
    const msgRes = await postMockInterview(
      new NextRequest('http://localhost:3000/api/ai/mock-interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: `codeforge_session=${tokenA}` },
        body: JSON.stringify({
          action: 'message',
          sessionId: startJson.sessionId,
          company: 'Google',
          topic: 'Arrays & Hashing',
          messages: [{ role: 'user', content: 'I will use a hash map.' }],
          code: 'def solve(a): return a',
        }),
      }),
    );
    assert.equal(msgRes.status, 200);

    // Evaluate when AI provider keys are unavailable in test env -> MUST return 503, never score: 85 / Hire
    const savedKeys = [
      process.env.GEMINI_API_KEY,
      process.env.GEMINI_API_KEY_2,
      process.env.FREEMODEL_API_KEY,
      process.env.FREEMODEL_API_KEY_2,
      process.env.FREEMODEL_API_KEY_3,
    ];
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY_2;
    delete process.env.FREEMODEL_API_KEY;
    delete process.env.FREEMODEL_API_KEY_2;
    delete process.env.FREEMODEL_API_KEY_3;

    const evalRes = await postMockInterview(
      new NextRequest('http://localhost:3000/api/ai/mock-interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: `codeforge_session=${tokenA}` },
        body: JSON.stringify({
          action: 'evaluate',
          sessionId: startJson.sessionId,
          company: 'Google',
          topic: 'Arrays & Hashing',
          messages: [{ role: 'user', content: 'I will use a hash map.' }],
          code: 'def solve(a): return a',
        }),
      }),
    );
    [
      process.env.GEMINI_API_KEY,
      process.env.GEMINI_API_KEY_2,
      process.env.FREEMODEL_API_KEY,
      process.env.FREEMODEL_API_KEY_2,
      process.env.FREEMODEL_API_KEY_3,
    ] = savedKeys;

    assert.equal(evalRes.status, 503);
    const evalJson = await evalRes.json();
    assert.equal(evalJson.score, undefined);
    assert.equal(evalJson.verdict, undefined);
    assert.equal(evalJson.status, 'EVALUATION_UNAVAILABLE');
    assert.equal(evalJson.retryable, true);

    // Restore session and verify code & messages were preserved
    const restoredRes = await getMockInterview(
      new NextRequest(`http://localhost:3000/api/ai/mock-interview?sessionId=${startJson.sessionId}`, {
        headers: { Cookie: `codeforge_session=${tokenA}` },
      }),
    );
    assert.equal(restoredRes.status, 200);
    const restoredJson = await restoredRes.json();
    assert.equal(restoredJson.session.code, 'def solve(a): return a');
    assert.equal(restoredJson.session.status, 'EVALUATION_UNAVAILABLE');
    console.log('  ✓ Mock interview: honest 503 on outage, persistence & ownership verified');

    // Revision history persistence across review + note edit
    const card = await prisma.revisionCard.create({
      data: { userId: userA.id, problemId: problem.id, pattern: 'Arrays & Hashing', interval: 1, easeFactor: 2.5 },
    });

    const revRes = await postRevision(
      new NextRequest('http://localhost:3000/api/revision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: `codeforge_session=${tokenA}` },
        body: JSON.stringify({ cardId: card.id, quality: 'EASY' }),
      }),
    );
    assert.equal(revRes.status, 200);
    const revJson = await revRes.json();
    assert.ok(revJson.historyEntry?.id);
    assert.ok(revJson.card.easeFactor > 2.5);

    const noteRes = await patchRevision(
      new NextRequest('http://localhost:3000/api/revision', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: `codeforge_session=${tokenA}` },
        body: JSON.stringify({ cardId: card.id, notes: 'Keep review history intact' }),
      }),
    );
    assert.equal(noteRes.status, 200);

    const deckRes = await getRevision(
      new NextRequest('http://localhost:3000/api/revision', {
        headers: { Cookie: `codeforge_session=${tokenA}` },
      }),
    );
    assert.equal(deckRes.status, 200);
    const deckJson = await deckRes.json();
    assert.equal(deckJson.cards[0].notes, 'Keep review history intact');
    assert.equal(deckJson.cards[0].reviewHistory.length, 1);
    console.log('  ✓ Revision deck: SM-2 easeFactor & persistent review history verified');
  } finally {
    await prisma.mockInterviewSession.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.revisionCard.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
    await prisma.$disconnect();
  }

  console.log('V4.1 Reliability & Trust Suite: ALL PASSED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
