import '../../scripts/load-env';
import { expect, Page } from '@playwright/test';
import { prisma } from '../../lib/prisma';

export interface TestUserCredentials {
  name: string;
  email: string;
  password: string;
}

export const TWO_SUM_PYTHON_SOLUTION = [
  'class Solution:',
  '    def twoSum(self, nums, target):',
  '        seen = {}',
  '        for i, num in enumerate(nums):',
  '            diff = target - num',
  '            if diff in seen:',
  '                return [seen[diff], i]',
  '            seen[num] = i',
].join('\n');

export function buildTestUser(prefix: string): TestUserCredentials {
  const unique = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  return {
    name: `E2E ${prefix} ${unique}`.slice(0, 48),
    email: `e2e-${prefix}-${unique}@coderev.test`,
    password: 'E2eStrongPass123!',
  };
}

export async function registerAndAuthenticateUser(
  page: Page,
  prefix: string,
): Promise<TestUserCredentials> {
  const creds = buildTestUser(prefix);

  const sendRes = await page.request.post('/api/auth/send-code', {
    data: {
      email: creds.email,
      purpose: 'SIGNUP',
      name: creds.name,
      password: creds.password,
    },
  });
  expect(sendRes.ok(), `send-code failed with ${sendRes.status()}`).toBeTruthy();
  const sendBody = (await sendRes.json()) as { devCode?: string };
  expect(sendBody.devCode).toMatch(/^\d{6}$/);

  const verifyRes = await page.request.post('/api/auth/verify-code', {
    data: {
      email: creds.email,
      code: sendBody.devCode,
      purpose: 'SIGNUP',
      name: creds.name,
      password: creds.password,
    },
  });
  expect(verifyRes.ok(), `verify-code failed with ${verifyRes.status()}`).toBeTruthy();

  return creds;
}

export async function setMonacoCode(page: Page, code: string): Promise<void> {
  await page.locator('.monaco-editor').first().waitFor({ state: 'visible', timeout: 30_000 });
  await page.waitForFunction(
    () => {
      const w = window as unknown as {
        monaco?: { editor?: { getModels?: () => Array<{ setValue: (v: string) => void }> } };
      };
      return Boolean(w.monaco?.editor?.getModels?.()?.[0]);
    },
    undefined,
    { timeout: 30_000 },
  );

  await page.evaluate((nextCode: string) => {
    const w = window as unknown as {
      monaco?: { editor?: { getModels?: () => Array<{ setValue: (v: string) => void }> } };
    };
    const model = w.monaco?.editor?.getModels?.()?.[0];
    if (!model) {
      throw new Error('Monaco editor model is not mounted');
    }
    model.setValue(nextCode);
  }, code);
}

export async function ensureActiveTestContest(): Promise<{
  contestId: string;
  contestTitle: string;
  cleanup: () => Promise<void>;
}> {
  const twoSum = await prisma.problem.findFirst({
    where: {
      OR: [{ slug: 'two-sum' }, { title: 'Two Sum' }],
    },
    select: { id: true },
  });

  if (!twoSum) {
    throw new Error('Two Sum problem must be seeded in database before running contest E2E tests.');
  }

  const uniqueTitle = `E2E Active Contest ${Date.now()}`;
  const contest = await prisma.contest.create({
    data: {
      title: uniqueTitle,
      description: 'Automated E2E contest verification with Two Sum.',
      startTime: new Date(Date.now() - 10 * 60_000),
      endTime: new Date(Date.now() + 60 * 60_000),
      isRated: true,
      status: 'ACTIVE',
      contestProblems: {
        create: {
          problemId: twoSum.id,
          points: 100,
          order: 1,
        },
      },
    },
  });

  return {
    contestId: contest.id,
    contestTitle: contest.title,
    cleanup: async () => {
      await prisma.contest.deleteMany({ where: { id: contest.id } }).catch(() => undefined);
    },
  };
}

export async function setBattleRoomProblemToTwoSum(roomCode: string): Promise<void> {
  const twoSum = await prisma.problem.findFirst({
    where: {
      OR: [{ slug: 'two-sum' }, { title: 'Two Sum' }],
    },
    select: { id: true },
  });

  if (!twoSum) {
    throw new Error('Two Sum problem must be seeded in database before running battle room E2E tests.');
  }

  await prisma.customRoom.update({
    where: { code: roomCode.toUpperCase() },
    data: {
      problemIds: JSON.stringify([twoSum.id]),
      problemCount: 1,
    },
  });
}

export async function cleanupBattleRoom(roomCode: string): Promise<void> {
  await prisma.customRoom
    .deleteMany({ where: { code: roomCode.toUpperCase() } })
    .catch(() => undefined);
}

export async function cleanupTestUserByEmail(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: cleanEmail },
    select: { id: true },
  });
  if (!user) {
    await prisma.emailVerification.deleteMany({ where: { email: cleanEmail } }).catch(() => undefined);
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.emailVerification.deleteMany({ where: { email: cleanEmail } });
    await tx.userProgress.deleteMany({ where: { userId: user.id } });
    await tx.revisionCard.deleteMany({ where: { userId: user.id } });
    await tx.roomParticipant.deleteMany({ where: { userId: user.id } });
    await tx.contestParticipant.deleteMany({ where: { userId: user.id } });
    await tx.userRating.deleteMany({ where: { userId: user.id } });
    await tx.submission.deleteMany({ where: { userId: user.id } });
    await tx.user.deleteMany({ where: { id: user.id } });
  }).catch(() => undefined);
}
