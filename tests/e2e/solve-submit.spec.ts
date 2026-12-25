import { expect, test } from '@playwright/test';
import {
  TWO_SUM_PYTHON_SOLUTION,
  cleanupTestUserByEmail,
  registerAndAuthenticateUser,
  setMonacoCode,
} from './helpers';

test('user can search Two Sum, run Python code, submit Accepted solution, and view submission history', async ({
  page,
}) => {
  const user = await registerAndAuthenticateUser(page, 'solve');

  try {
    const mePromise = page.waitForResponse((res) => res.url().includes('/api/auth/me'));
    await page.goto('/problems');
    await mePromise;

    await page.getByLabel('Search problems').fill('Two Sum');
    const twoSumLink = page.getByRole('link', { name: 'Two Sum', exact: true }).first();
    await expect(twoSumLink).toBeVisible();
    await twoSumLink.click();

    await page.waitForURL(/\/problems\/two-sum/);
    await expect(page.getByRole('heading', { name: 'Two Sum', exact: true })).toBeVisible();

    await page.getByLabel('Programming language').selectOption('python');
    await setMonacoCode(page, TWO_SUM_PYTHON_SOLUTION);

    const executePromise = page.waitForResponse(
      (res) => res.url().includes('/api/execute') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: /run code/i }).click();
    const executeRes = await executePromise;
    expect(executeRes.ok()).toBeTruthy();

    await expect(page.getByText('Sample Test Case Results:')).toBeVisible();
    await expect(page.getByText('Accepted').first()).toBeVisible();

    const submitPromise = page.waitForResponse(
      (res) => res.url().includes('/api/submissions') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: /^submit$/i }).click();
    const submitRes = await submitPromise;
    expect(submitRes.ok()).toBeTruthy();
    const submitJson = (await submitRes.json()) as { verdict?: string };
    expect(submitJson.verdict).toBe('Accepted');

    const reviewDialog = page.getByRole('dialog');
    await expect(reviewDialog).toBeVisible();
    await page.getByRole('button', { name: /close code review/i }).first().click();
    await expect(reviewDialog).toBeHidden();

    await expect(page.getByText('Accepted').first()).toBeVisible();

    const historyPromise = page.waitForResponse(
      (res) => res.url().includes('/api/submissions') && res.request().method() === 'GET',
    );
    await page.getByRole('button', { name: /^submissions$/i }).click();
    await historyPromise;

    await expect(page.getByText('Submission History')).toBeVisible();
    await expect(page.getByText(/Language:\s*python/i).first()).toBeVisible();
  } finally {
    await cleanupTestUserByEmail(user.email);
  }
});
