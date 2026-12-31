import { expect, Page, test } from '@playwright/test';
import { prisma } from '../../lib/prisma';
import { cleanupTestUserByEmail, registerAndAuthenticateUser, setMonacoCode } from './helpers';

const SEARCH = [
  'class Solution:', '    def search(self, nums, target):', '        l, r = 0, len(nums) - 1', '        while l <= r:',
  '            m = (l + r) // 2', '            if nums[m] == target:', '                return m', '            if nums[m] < target:',
  '                l = m + 1', '            else:', '                r = m - 1', '        return -1',
].join('\n');
const STOPS_EARLY = SEARCH.replace('l <= r', 'l < r');

async function submit(page: Page, code: string) {
  await setMonacoCode(page, code);
  const answer = page.waitForResponse((res) => res.url().endsWith('/api/submissions') && res.request().method() === 'POST');
  await page.getByRole('button', { name: /^submit$/i }).click();
  const body = await (await answer).json();
  await page.getByRole('button', { name: /close code review/i }).first().click();
  return body.verdict as string;
}

test('accepted code can be defended, and a lost round goes to the Revision Deck', async ({ page }) => {
  test.setTimeout(150_000);
  const user = await registerAndAuthenticateUser(page, 'defend');
  try {
    await page.goto('/defend');
    await expect(page.getByText('Solve a problem first')).toBeVisible();

    await page.goto('/problems/binary-search');
    await page.getByLabel('Programming language').selectOption('python');
    const failed = await submit(page, 'class Solution:\n    def search(self, nums, target):\n        return -2');
    expect(failed).toBe('Wrong Answer');
    expect(await submit(page, SEARCH)).toBe('Accepted');
    await page.getByRole('link', { name: /Defend it/ }).click();

    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.getByRole('heading', { name: 'Step 1 of 2: break it' })).toBeVisible({ timeout: 60_000 });
    // The change is random, so this swaps in a known one to play against.
    const round = await prisma.defense.findFirstOrThrow({ where: { user: { email: user.email } } });
    await prisma.defense.update({ where: { id: round.id }, data: { changedCode: STOPS_EARLY, changeKind: 'boundary', changeLine: 4, changeBefore: 'while l <= r:', changeAfter: 'while l < r:', hintUsed: false } });
    await page.reload();
    await expect(page.getByText('while l < r:')).toBeVisible();
    await expect(page.getByText('Yours: while l <= r:')).toHaveCount(0);

    const input = page.getByLabel('Breaking input');
    const run = page.getByRole('button', { name: 'Run both' });
    await input.fill('nums = [3,1], target = 1');
    await run.click();
    await expect(page.getByText(/sorted/).last()).toBeVisible();
    await expect(page.getByText('5 tries left')).toBeVisible();
    await input.fill('nums = [1,3,5], target = 3');
    await run.click();
    await expect(page.getByText('Both versions give the same answer here.')).toBeVisible();
    await expect(page.getByText('4 tries left')).toBeVisible();
    await page.getByRole('button', { name: 'Show the change' }).click();
    await expect(page.getByText('Yours: while l <= r:')).toBeVisible();
    await input.fill('nums = [5], target = 5');
    await run.click();
    await expect(page.getByRole('heading', { name: 'Step 2 of 2: predict it' })).toBeVisible();

    const { predictExpected } = await prisma.defense.findUniqueOrThrow({ where: { id: round.id } });
    await page.getByLabel('Your prediction').fill('77');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByText('1 try left')).toBeVisible();
    await page.getByLabel('Your prediction').fill(predictExpected!);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('heading', { name: 'Defended', exact: true })).toBeVisible();

    // Lose the next one by running out of time.
    await page.getByRole('button', { name: 'Play again' }).click();
    await expect(page.getByRole('heading', { name: 'Step 1 of 2: break it' })).toBeVisible({ timeout: 60_000 });
    await prisma.defense.updateMany({ where: { user: { email: user.email }, status: 'ATTACK' }, data: { expiresAt: new Date(Date.now() + 1_000) } });
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Not defended this time' })).toBeVisible();
    const card = await prisma.revisionCard.findFirstOrThrow({ where: { problem: { slug: 'binary-search' }, lastFailureType: { startsWith: 'Defend Your Code' }, userId: round.userId } });
    expect(card.dueDate.getTime()).toBeLessThanOrEqual(Date.now());

    await page.goto('/defend');
    await expect(page.getByRole('heading', { name: '1 solved, 1 defended' })).toBeVisible();
    await page.goto('/mistakes');
    await expect(page.getByRole('link', { name: 'Binary Search' })).toBeVisible();
  } finally {
    await cleanupTestUserByEmail(user.email);
  }
});

test('one user cannot see or play the round of another', async ({ page, browser }) => {
  const owner = await registerAndAuthenticateUser(page, 'owner');
  const other = await browser.newContext();
  const intruderPage = await other.newPage();
  const intruder = await registerAndAuthenticateUser(intruderPage, 'intruder');
  try {
    const { id: userId } = await prisma.user.findUniqueOrThrow({ where: { email: owner.email } });
    const { id: problemId } = await prisma.problem.findUniqueOrThrow({ where: { slug: 'binary-search' } });
    const round = await prisma.defense.create({ data: { userId, problemId, language: 'python', originalCode: SEARCH, changedCode: STOPS_EARLY, changeKind: 'boundary', changeLine: 4, changeBefore: 'a', changeAfter: 'b', sampleOutput: '4', attemptsLeft: 5, expiresAt: new Date(Date.now() + 60_000) } });
    expect((await intruderPage.request.post(`/api/defense/${round.id}`, { data: { action: 'give-up' } })).status()).toBe(404);
    const mine = await (await page.request.get('/api/defense?slug=binary-search')).json();
    expect(mine.round.change).toBeNull();
    expect(JSON.stringify(mine)).not.toContain('originalCode');
    // Many requests at once must not get more than the five tries.
    const replies = await Promise.all(Array.from({ length: 8 }, () => page.request.post(`/api/defense/${round.id}`, { data: { action: 'attack', input: 'nums = [1,3,5], target = 3' } })));
    expect(replies.every((reply) => reply.ok())).toBeTruthy();
    expect((await prisma.defense.findUniqueOrThrow({ where: { id: round.id } }))).toMatchObject({ status: 'FAILED', attemptsLeft: 0 });
  } finally {
    await other.close();
    await cleanupTestUserByEmail(owner.email);
    await cleanupTestUserByEmail(intruder.email);
  }
});

test('first wrong step names the line, and the variable or path that went wrong', async ({ page }) => {
  const user = await registerAndAuthenticateUser(page, 'step');
  try {
    await page.goto('/problems/maximum-subarray');
    await page.getByLabel('Programming language').selectOption('python');
    await setMonacoCode(page, 'class Solution:\n    def maxSubArray(self, nums):\n        best = nums[0]\n        cur = 0\n        for n in nums:\n            cur = max(n, cur - n)\n            best = max(best, cur)\n        return best');
    await page.getByRole('button', { name: 'Run Code' }).click();
    await page.getByRole('button', { name: 'Show the first wrong step' }).click();
    // `cur - n` cannot be repaired by the built-in fixes, so this must be said plainly.
    await expect(page.getByText(/No small change makes this pass/)).toBeVisible();

    await setMonacoCode(page, 'class Solution:\n    def maxSubArray(self, nums):\n        best = nums[0]\n        cur = 0\n        for n in nums:\n            cur = min(n, cur + n)\n            best = max(best, cur)\n        return best');
    await page.getByRole('button', { name: 'Run Code' }).click();
    await page.getByRole('button', { name: 'Show the first wrong step' }).click();
    await expect(page.getByText('It first goes wrong at line 6')).toBeVisible();
    await expect(page.getByText(/After this line cur is/)).toBeVisible();

    await page.goto('/problems/binary-search');
    await page.locator('.monaco-editor').first().waitFor();
    await setMonacoCode(page, SEARCH.replace('return -1', 'return 0'));
    await page.getByRole('button', { name: 'Run Code' }).click();
    await page.getByRole('button', { name: 'Show the first wrong step' }).click();
    await expect(page.getByText('It first goes wrong at line 12')).toBeVisible();
    await expect(page.getByText('returned 0')).toBeVisible();
  } finally {
    await cleanupTestUserByEmail(user.email);
  }
});

test('catch the bug works without an account, from finding the line to fixing it', async ({ page }) => {
  await page.goto('/catch-the-bug?kind=start');
  await page.getByLabel('Programming language').selectOption('python');
  const code = page.getByRole('group', { name: 'Code with a bug' });
  await code.getByRole('button').first().click();
  await expect(page.getByText('Line 1 is fine. Look again.')).toBeVisible();
  const isKadane = await page.getByRole('heading', { name: 'Maximum Subarray' }).isVisible();
  await code.getByRole('button', { name: isKadane ? /best = 0$/ : /seen = \{\}$/ }).click();
  const fix = page.getByLabel('Your fix');
  await expect(fix).toBeVisible();
  await page.getByRole('button', { name: 'Run the fix' }).click();
  await expect(page.getByText('Still fails on')).toBeVisible();
  await fix.fill(isKadane ? '        best = nums[0]' : '        seen = {0: 1}');
  await page.getByRole('button', { name: 'Run the fix' }).click();
  await expect(page.getByRole('heading', { name: 'Fixed' })).toBeVisible();
  await page.getByRole('button', { name: 'Next bug' }).click();
  await expect(page.getByText('Bug 2 of 5')).toBeVisible();
});

for (const path of ['/defend', '/mistakes']) {
  test(`${path} asks visitors to sign in`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('main').getByRole('link', { name: 'Sign in' })).toBeVisible();
  });
}
