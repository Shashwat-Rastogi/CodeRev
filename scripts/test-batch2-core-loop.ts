import './load-env';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { prisma } from '../lib/prisma';
import { hashPassword, signToken } from '../lib/auth';
import { advanceRevisionOnAccepted, classifyDiagnosisConfidence, classifyMistakeCategory, learnFromFailedAttempt } from '../lib/revisionLearning';
import { nextRevisionInterval } from '../lib/revisionSchedule';
import { GET as getDashboardStats } from '../app/api/dashboard/stats/route';
import { POST as hintsHandler } from '../app/api/ai/hints/route';
import { PATCH as patchRevision, POST as postRevision } from '../app/api/revision/route';

async function run() {
  assert.equal(classifyMistakeCategory('TLE', null, 1), 'Complexity');
  assert.equal(classifyMistakeCategory('MLE', null, 2), 'Complexity');
  assert.equal(classifyMistakeCategory('Compilation Error', null, 0), 'Implementation');
  assert.equal(classifyMistakeCategory('Runtime Error', null, 0), 'Implementation');
  assert.equal(classifyMistakeCategory('Runtime Error', { input: '[]', expectedOutput: '0', actualOutput: '', error: 'IndexError: list index out of range' }, 0), 'Edge Case');
  assert.equal(classifyMistakeCategory('Wrong Answer', { input: '[1,2]', expectedOutput: '[0,1]', actualOutput: '[1,1]' }, 0), 'Wrong Pattern');
  assert.equal(classifyMistakeCategory('Wrong Answer', { input: '[3,3]', expectedOutput: '[0,1]', actualOutput: '[0,0]' }, 2), 'Edge Case');
  console.log('  ✓ Mistake classification: Complexity, Implementation, Wrong Pattern, Edge Case');

  assert.equal(classifyDiagnosisConfidence('Compilation Error', null, 0), 'CONFIRMED');
  assert.equal(classifyDiagnosisConfidence('Wrong Answer', { input: '[3,3]', expectedOutput: '[0,1]', actualOutput: '[0,0]' }, 2), 'LIKELY');
  assert.equal(classifyDiagnosisConfidence('Wrong Answer', null, 0), 'INSUFFICIENT_EVIDENCE');
  assert.equal(nextRevisionInterval(4, 'AGAIN'), 1);
  assert.equal(nextRevisionInterval(4, 'HARD'), 1);
  assert.equal(nextRevisionInterval(2, 'GOOD'), 4);
  assert.equal(nextRevisionInterval(2, 'EASY'), 7);

  const ts = Date.now();
  const user = await prisma.user.create({
    data: {
      email: `batch2-${ts}@coderev.test`,
      name: 'Batch2 Core Loop User',
      passwordHash: hashPassword('Batch2Pass123!'),
    },
  });
  const problem = await prisma.problem.findFirst({
    where: { slug: 'two-sum' },
    select: { id: true, topicTags: true, title: true, statement: true },
  });
  assert.ok(problem, 'two-sum problem must exist');
  const token = signToken({ id: user.id, email: user.email, name: user.name, role: 'USER', tokenVersion: 0 });

  try {
    const learned = await learnFromFailedAttempt({
      prisma,
      userId: user.id,
      problem: { id: problem.id, topicTags: problem.topicTags },
      verdict: 'Wrong Answer',
      passedCount: 1,
      failedTestCase: { input: '[3,3]\n6', expectedOutput: '[0,1]', actualOutput: '[0,0]' },
    });
    assert.equal(learned?.mistakeCategory, 'Edge Case');
    assert.equal(learned?.confidence, 'LIKELY');

    const createdCard = await prisma.revisionCard.findUnique({
      where: { userId_problemId: { userId: user.id, problemId: problem.id } },
    });
    assert.ok(createdCard);

    const noteRes = await patchRevision(
      new NextRequest('http://localhost:3000/api/revision', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: `codeforge_session=${token}` },
        body: JSON.stringify({ cardId: createdCard.id, notes: 'Watch out for duplicate indices' }),
      }),
    );
    assert.equal(noteRes.status, 200);
    const noteJson = await noteRes.json();
    assert.equal(noteJson.card?.notes, 'Watch out for duplicate indices');

    const againRes = await postRevision(
      new NextRequest('http://localhost:3000/api/revision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: `codeforge_session=${token}` },
        body: JSON.stringify({ cardId: createdCard.id, quality: 'AGAIN' }),
      }),
    );
    assert.equal(againRes.status, 200);
    const againJson = await againRes.json();
    assert.equal(againJson.card?.repetitions, 0);
    assert.equal(againJson.card?.interval, 1);

    await advanceRevisionOnAccepted({
      prisma,
      userId: user.id,
      problemId: problem.id,
    });
    const beforeCard = await prisma.revisionCard.findUnique({
      where: { userId_problemId: { userId: user.id, problemId: problem.id } },
    });
    assert.ok(beforeCard, 'Revision card should exist after failed attempt');
    assert.ok(beforeCard.interval >= 2, 'Accepted retry should advance spaced repetition interval');
    assert.ok(beforeCard.dueDate.getTime() > Date.now(), 'Next due date should be scheduled in the future');
    console.log('  ✓ Revision scheduling: spaced repetition intervals & accepted retry advancement');

    await prisma.revisionCard.update({
      where: { userId_problemId: { userId: user.id, problemId: problem.id } },
      data: { dueDate: new Date(Date.now() - 60_000) },
    });

    const dashRes = await getDashboardStats(
      new NextRequest('http://localhost:3000/api/dashboard/stats', {
        headers: { Cookie: `codeforge_session=${token}` },
      }),
    );
    assert.equal(dashRes.status, 200);
    const dashJson = await dashRes.json();
    assert.ok(dashJson.dueRevisionCount >= 1, 'Dashboard must report due revisions');
    assert.ok(Array.isArray(dashJson.weakSpots) && dashJson.weakSpots.length >= 1, 'Dashboard must report weak spots');
    assert.ok(dashJson.recommendedNext && dashJson.recommendedNext.slug === 'two-sum', 'Dashboard must recommend due retry problem next');
    console.log('  ✓ Dashboard: weak spots, mistake breakdown, due revisions, and Solve Next');

    const hintRes = await hintsHandler(
      new NextRequest('http://localhost:3000/api/ai/hints', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: `codeforge_session=${token}`,
        },
        body: JSON.stringify({
          problemTitle: problem.title,
          problemStatement: problem.statement,
          level: 1,
          code: 'def twoSum(nums, target): return [0, 0]',
          mistakeContext: 'Edge Case: failed on duplicate values [3,3]',
        }),
      }),
    );
    assert.equal(hintRes.status, 200);
    const hintJson = await hintRes.json();
    assert.ok(typeof hintJson.hint === 'string' && hintJson.hint.length > 0);
    console.log('  ✓ Hints: accepts mistakeContext and returns progressive hint');

    console.log('\nBatch 2 core loop verification: ALL PASSED');
  } finally {
    await prisma.revisionCard.deleteMany({ where: { userId: user.id } }).catch(() => {});
    await prisma.user.deleteMany({ where: { id: user.id } }).catch(() => {});
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
