import './load-env';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { prisma } from '../lib/prisma';
import { hashPassword, signToken } from '../lib/auth';
import { learnFromFailedAttempt } from '../lib/revisionLearning';
import { POST as postRevision, GET as getRevision } from '../app/api/revision/route';
import { GET as getDashboardStats } from '../app/api/dashboard/stats/route';

async function run() {
  const ts = Date.now();
  const user = await prisma.user.create({
    data: {
      email: `v42-loop-${ts}@coderev.test`,
      name: 'V42 Loop QA',
      passwordHash: hashPassword('V42Pass123!'),
    },
  });
  const token = signToken({ id: user.id, email: user.email, name: user.name, role: 'USER', tokenVersion: 0 });
  const twoSum = await prisma.problem.findFirst({ where: { slug: 'two-sum' }, select: { id: true, topicTags: true } });
  assert.ok(twoSum, 'two-sum problem must exist');

  try {
    // 1. Failed submission -> diagnosis + revision card
    await prisma.submission.create({
      data: {
        userId: user.id,
        problemId: twoSum.id,
        code: 'def twoSum(nums, target):\n  return [0, 0]',
        language: 'python',
        status: 'Wrong Answer',
      },
    });
    const learned = await learnFromFailedAttempt({
      prisma,
      userId: user.id,
      problem: twoSum,
      verdict: 'Wrong Answer',
      failedTestCase: { input: '[3,3]\n6', expectedOutput: '[0,1]', actualOutput: '[0,0]' },
      passedCount: 1,
      totalCount: 3,
      code: 'def twoSum(nums, target):\n  return [0, 0]',
    });
    assert.ok(learned?.diagnosis?.relevantConcept, 'Diagnosis must include relevantConcept');

    // 2. Review card -> SM-2 + history
    const deckBefore = await getRevision(
      new NextRequest('http://localhost:3000/api/revision', { headers: { Cookie: `codeforge_session=${token}` } }),
    );
    const deckJson = await deckBefore.json();
    assert.equal(deckJson.cards.length, 1);
    const cardId = deckJson.cards[0].id;

    const revRes = await postRevision(
      new NextRequest('http://localhost:3000/api/revision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: `codeforge_session=${token}` },
        body: JSON.stringify({ cardId, quality: 'GOOD' }),
      }),
    );
    assert.equal(revRes.status, 200);

    // 3. Subsequent Accepted retry -> dashboard learning outcomes
    await prisma.submission.create({
      data: {
        userId: user.id,
        problemId: twoSum.id,
        code: 'def twoSum(nums, target):\n  seen={}\n  for i,x in enumerate(nums):\n    if target-x in seen: return [seen[target-x],i]\n    seen[x]=i',
        language: 'python',
        status: 'Accepted',
      },
    });

    const dashRes = await getDashboardStats(
      new NextRequest('http://localhost:3000/api/dashboard/stats', { headers: { Cookie: `codeforge_session=${token}` } }),
    );
    assert.equal(dashRes.status, 200);
    const dashJson = await dashRes.json();
    assert.equal(dashJson.learningOutcomes.attemptedProblems, 1);
    assert.equal(dashJson.learningOutcomes.firstAttemptSuccessRate, 0);
    assert.equal(dashJson.learningOutcomes.independentRetrySuccessRate, 100);
    assert.equal(dashJson.learningOutcomes.postRevisionImprovement.sufficientData, false);

    console.log('V4.2 End-to-End Learning Loop Suite: ALL PASSED');
  } finally {
    await prisma.submission.deleteMany({ where: { userId: user.id } });
    await prisma.revisionCard.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
