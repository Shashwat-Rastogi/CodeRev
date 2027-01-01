import { expect, Page, test } from '@playwright/test';
import { TWO_SUM_PYTHON_SOLUTION, cleanupTestUserByEmail, registerAndAuthenticateUser, setMonacoCode } from './helpers';

const editorText = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { monaco: { editor: { getModels: () => Array<{ getValue: () => string }> } } };
  return w.monaco.editor.getModels()[0].getValue();
});

async function openProblem(page: Page, slug: string) {
  await page.goto(`/problems/${slug}`);
  await page.getByLabel('Programming language').selectOption('python');
  await page.locator('.monaco-editor').first().waitFor();
}

test('pattern drill grades answers and shows a score', async ({ page }) => {
  await page.goto('/pattern-drill');
  for (let question = 1; question <= 10; question += 1) {
    await expect(page.getByText(`Question ${question} of 10`)).toBeVisible();
    await page.getByRole('group', { name: 'Choose a pattern' }).getByRole('button').first().click();
    await expect(page.getByLabel('Right answer')).toBeVisible();
    await page.getByRole('button', { name: /next question|see results/i }).click();
  }
  await expect(page.getByText(/You named \d+ of 10/)).toBeVisible();
  await page.getByRole('button', { name: 'Start another round' }).click();
  await expect(page.getByText('Question 1 of 10')).toBeVisible();
});

test('drafts and language survive a reload, and reset can be undone', async ({ page }) => {
  await openProblem(page, 'two-sum');
  await setMonacoCode(page, '# my unfinished idea');
  await expect(page.getByText('Draft saved')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Programming language')).toHaveValue('python');
  await page.locator('.monaco-editor').first().waitFor();
  await expect.poll(() => editorText(page)).toBe('# my unfinished idea');

  await page.getByRole('button', { name: 'Reset' }).click();
  await expect.poll(() => editorText(page)).not.toContain('unfinished');
  await page.getByRole('button', { name: 'Undo replace' }).click();
  await expect.poll(() => editorText(page)).toBe('# my unfinished idea');
});

test('break my code finds a failing input, and reports a wrong brute force', async ({ page }) => {
  await openProblem(page, 'maximum-subarray');
  // Starts at 0, so it is wrong whenever every number is negative.
  await setMonacoCode(page, 'class Solution:\n    def maxSubArray(self, nums):\n        best = cur = 0\n        for n in nums:\n            cur = max(0, cur + n)\n            best = max(best, cur)\n        return best');
  await page.getByRole('button', { name: 'Break My Code' }).click();
  await expect(page.locator('.monaco-editor')).toHaveCount(2);
  // The editor shows up a moment before it reports edits, so repeat the edit until the panel has stored it.
  const setBrute = (code: string) => expect.poll(() => page.evaluate((next) => {
    const w = window as unknown as { monaco: { editor: { getModels: () => Array<{ setValue: (v: string) => void }> } } };
    w.monaco.editor.getModels()[1].setValue(next);
    return Object.entries(window.localStorage).some(([key, value]) => key.startsWith('coderev_brute_') && value === next);
  }, code)).toBe(true);

  await setBrute('class Solution:\n    def maxSubArray(self, nums):\n        return 0');
  await page.getByRole('button', { name: 'Find a failing input' }).click();
  await expect(page.getByText(/brute force gets Example 1 wrong/)).toBeVisible();

  await setBrute('class Solution:\n    def maxSubArray(self, nums):\n        return max(sum(nums[i:j]) for i in range(len(nums)) for j in range(i + 1, len(nums) + 1))');
  await page.getByLabel('nums largest value').fill('-1');
  await page.getByRole('button', { name: 'Find a failing input' }).click();
  await expect(page.getByText('Your code and the brute force disagree on this input')).toBeVisible();
  await page.getByRole('button', { name: 'Use as custom input' }).click();
  await expect(page.getByLabel('Custom standard input')).toHaveValue(/^nums = \[-/);
});

test('focus mode hides difficulty and topics everywhere', async ({ page }) => {
  await page.goto('/problems');
  await expect(page.getByRole('columnheader', { name: 'Difficulty' })).toBeVisible();
  await page.getByRole('button', { name: 'Focus mode' }).click();
  await expect(page.getByRole('columnheader', { name: 'Difficulty' })).toHaveCount(0);
  await page.goto('/problems/two-sum');
  await expect(page.getByRole('heading', { name: 'Two Sum', exact: true })).toBeVisible();
  await expect(page.locator('header').getByText('Easy', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Focus mode' }).click();
  await expect(page.locator('header').getByText('Easy', { exact: true })).toBeVisible();
});

test('past submissions can be read, reloaded into the editor and exported', async ({ page }) => {
  const user = await registerAndAuthenticateUser(page, 'history');
  try {
    await openProblem(page, 'two-sum');
    await setMonacoCode(page, TWO_SUM_PYTHON_SOLUTION);
    const submitted = page.waitForResponse((res) => res.url().endsWith('/api/submissions') && res.request().method() === 'POST');
    await page.getByRole('button', { name: /^submit$/i }).click();
    expect((await (await submitted).json()).verdict).toBe('Accepted');
    await page.getByRole('button', { name: /close code review/i }).first().click();

    await page.getByLabel('Programming language').selectOption('cpp');
    await page.getByRole('button', { name: /^submissions$/i }).click();
    await page.getByRole('button', { name: /Accepted.*Language: python/ }).click();
    await expect(page.getByLabel('Submitted code')).toContainText('def twoSum');
    await page.getByRole('button', { name: 'Load into editor' }).click();
    await expect(page.getByLabel('Programming language')).toHaveValue('python');
    await expect.poll(() => editorText(page)).toBe(TWO_SUM_PYTHON_SOLUTION);

    const exported = await page.request.get('/api/submissions/export');
    expect(exported.headers()['content-disposition']).toContain('algolamp-submissions.json');
    const { submissions } = await exported.json();
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ code: TWO_SUM_PYTHON_SOLUTION, status: 'Accepted', problem: { slug: 'two-sum' } });

    await page.goto('/problems?');
    await page.getByLabel('Search problems').fill('Two Sum');
    const row = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'Two Sum', exact: true }) });
    await expect(row.locator('.text-emerald-400').first()).toBeVisible();
  } finally {
    await cleanupTestUserByEmail(user.email);
  }
  await page.context().clearCookies();
  expect((await page.request.get('/api/submissions/export')).status()).toBe(401);
});

test('editorial shows whole solutions, one language at a time', async ({ page }) => {
  await page.goto('/problems/3sum');
  const code = page.getByRole('tabpanel');
  await expect(async () => {
    await page.getByRole('button', { name: 'Editorial' }).click();
    await expect(code).toContainText('while j < k:', { timeout: 1000 });
  }).toPass();
  await page.getByRole('tab', { name: 'Java', exact: true }).click();
  await expect(code).toContainText('List<List<Integer>> ans = new ArrayList<>();');
  await expect(code).not.toContainText('while j < k:');
});
