import { expect, test } from '@playwright/test';
import { registerAndAuthenticateUser, setMonacoCode } from './helpers';

test('every visualised question is in the filter, and the filter is part of the address', async ({ page }) => {
  await page.goto('/problems');
  await expect(page.getByRole('row').nth(1)).toContainText('Animated Visualizer');
  await page.getByRole('button', { name: /^Visualized/ }).click();
  await expect(page).toHaveURL(/difficulty=visualized/);
  await page.getByLabel('Go to page').selectOption('4');
  await expect(page).toHaveURL(/page=4/);
  await expect(page.getByRole('row')).toHaveCount(16);

  const question = page.getByRole('row').nth(3).getByRole('link').first();
  const title = await question.innerText();
  await question.click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/difficulty=visualized&page=4/);
  await expect(page.getByRole('link', { name: title })).toBeVisible();

  await page.getByRole('navigation').getByRole('link', { name: 'Problems' }).first().click();
  await expect(page).toHaveURL(/\/problems$/);
  await expect(page.getByLabel('Go to page')).toHaveValue('1');
});

test('search waits for a pause and keeps what was typed', async ({ page }) => {
  await page.goto('/problems');
  const requests: string[] = [];
  page.on('request', (request) => { if (request.url().includes('/api/problems?')) requests.push(request.url()); });
  await page.getByLabel('Search problems').pressSequentially('two sum', { delay: 40 });
  await expect(page).toHaveURL(/search=two\+sum/);
  await expect(page.getByRole('link', { name: 'Two Sum', exact: true })).toBeVisible();
  expect(requests.length).toBeLessThanOrEqual(2);
  await page.reload();
  await expect(page.getByLabel('Search problems')).toHaveValue('two sum');
});

test('a question clicked right after typing opens, and Back returns to the search', async ({ page }) => {
  await page.goto('/problems');
  // Slow page changes leave time for the pause in typing to end while one is under way.
  await page.route(/\/problems\/two-sum\?.*_rsc=/, async (route) => {
    await new Promise((done) => setTimeout(done, 800));
    await route.continue();
  });
  await page.getByLabel('Search problems').fill('two sum');
  await page.getByRole('link', { name: 'Two Sum', exact: true }).click();
  await expect(page).toHaveURL(/\/problems\/two-sum$/);
  await page.goBack();
  await expect(page).toHaveURL(/search=two\+sum/);
  await expect(page.getByLabel('Search problems')).toHaveValue('two sum');
});

test('a lesson keeps its place in the address', async ({ page }) => {
  await page.goto('/visualizer');
  await expect(page.getByRole('heading', { name: /^Two Sum/ })).toBeVisible();
  await page.getByRole('button', { name: 'Questions' }).click();
  await page.getByLabel('Search visualizer lessons').fill('maximal square');
  await page.getByRole('button', { name: /^Maximal Square/ }).click();
  await expect(page).toHaveURL(/lesson=maximal-square/);
  await page.reload();
  await expect(page.getByRole('heading', { name: /^Maximal Square/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Solve it' })).toHaveAttribute('href', '/problems/maximal-square');
});

test('a guest who submits is sent back to the question after signing in', async ({ page }) => {
  await page.route('**/api/auth/providers', (route) => route.fulfill({ json: { google: true, github: true } }));
  await page.goto('/problems/two-sum');
  await setMonacoCode(page, '// my draft');
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await page.getByRole('link', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fproblems%2Ftwo-sum/);
  await expect(page.locator('a[href^="/api/auth/"]').first()).toHaveAttribute('href', /next=%2Fproblems%2Ftwo-sum/);
});

test('the result of a submission is visible, and a solved question is not recommended again', async ({ page }) => {
  await registerAndAuthenticateUser(page, 'walk');
  await page.goto('/problems/two-sum');
  await page.getByLabel('Programming language').selectOption('cpp');
  const submit = async (code: string, verdict: string) => {
    await setMonacoCode(page, code);
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await expect(page.getByText(verdict, { exact: true }).last()).toBeVisible({ timeout: 45_000 });
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };
  const solution = (body: string) => `class Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) {\n${body}\n    }\n};`;
  await submit(solution('        return foo;'), 'Compilation Error');
  await expect(page.locator('pre', { hasText: '4 |         return foo;' })).toBeVisible();
  await submit(solution('        for (int i = 0; i < nums.size(); i++) for (int j = i + 1; j < nums.size(); j++) if (nums[i] + nums[j] == target) return {i, j};\n        return {};'), 'Accepted');

  const stats = await (await page.request.get('/api/dashboard/stats')).json();
  expect(stats.solved.total).toBe(1);
  expect(stats.recommendedNext.slug).not.toBe('two-sum');

  await page.goto('/problems?status=solved');
  await expect(page.getByRole('row')).toHaveCount(2);
  await expect(page.getByRole('link', { name: 'Two Sum', exact: true })).toBeVisible();
});

test('starting an interview does not move the page', async ({ page }) => {
  await registerAndAuthenticateUser(page, 'interview');
  await page.goto('/mock-interview');
  await page.getByRole('button', { name: /Start 45-Minute/ }).click();
  await expect(page.getByPlaceholder(/Explain your approach/)).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
