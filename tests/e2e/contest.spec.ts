import { expect, test } from '@playwright/test';
import {
  TWO_SUM_PYTHON_SOLUTION,
  cleanupTestUserByEmail,
  ensureActiveTestContest,
  registerAndAuthenticateUser,
} from './helpers';

test('user can register for an active contest, submit Python solution, and update scoreboard', async ({
  page,
}) => {
  const contestSetup = await ensureActiveTestContest();
  const user = await registerAndAuthenticateUser(page, 'contest');

  try {
    const mePromise = page.waitForResponse((res) => res.url().includes('/api/auth/me'));
    await page.goto('/contests');
    await mePromise;

    const contestHeading = page.getByRole('heading', { name: contestSetup.contestTitle });
    await expect(contestHeading).toBeVisible();
    const contestCard = page.locator('div', { has: contestHeading }).filter({
      has: page.getByRole('link', { name: /enter contest/i }),
    }).first();
    await contestCard.getByRole('link', { name: /enter contest/i }).click();

    await page.waitForURL(new RegExp(`/contests/${contestSetup.contestId}`));
    await expect(page.getByRole('heading', { name: contestSetup.contestTitle })).toBeVisible();

    const registerButton = page.getByRole('button', { name: /^register$/i });
    if (await registerButton.isVisible()) {
      const registerPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/contests/${contestSetup.contestId}/register`),
      );
      await registerButton.click();
      const registerRes = await registerPromise;
      expect(registerRes.ok()).toBeTruthy();
    }
    await expect(page.getByText('Registered', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: /live arena code editor/i }).click();
    await page.getByLabel('Contest solution code').fill(TWO_SUM_PYTHON_SOLUTION);

    const submitPromise = page.waitForResponse(
      (res) => res.url().includes(`/api/contests/${contestSetup.contestId}/submit`),
    );
    await page.getByRole('button', { name: /submit code/i }).click();
    const submitRes = await submitPromise;
    expect(submitRes.ok()).toBeTruthy();

    await expect(page.getByText(/Verdict:\s*Accepted/i)).toBeVisible();

    await page.getByRole('button', { name: /real-time scoreboard/i }).click();
    const scoreboardRow = page.locator('tbody tr', { hasText: user.name });
    await expect(scoreboardRow).toBeVisible();
    await expect(scoreboardRow).toContainText('100');
  } finally {
    await contestSetup.cleanup();
    await cleanupTestUserByEmail(user.email);
  }
});
