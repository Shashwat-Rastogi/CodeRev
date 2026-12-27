import { expect, test } from '@playwright/test';
import {
  TWO_SUM_PYTHON_SOLUTION,
  cleanupBattleRoom,
  cleanupTestUserByEmail,
  registerAndAuthenticateUser,
  setBattleRoomProblemToTwoSum,
  setMonacoCode,
} from './helpers';

test('user can create a SQUAD battle room, start battle, submit Accepted solution, and score points', async ({
  page,
}) => {
  const user = await registerAndAuthenticateUser(page, 'battle');
  let createdRoomCode = '';

  try {
    const mePromise = page.waitForResponse((res) => res.url().includes('/api/auth/me'));
    await page.goto('/contests');
    await mePromise;

    await expect(page.locator('nav button.liquid-profile[aria-haspopup="menu"]')).toContainText(user.name);
    await page.getByRole('button', { name: /create private room/i }).click();

    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible();
    await modal.getByLabel('Room name').fill(`E2E Squad ${Date.now()}`);
    await modal.getByRole('button', { name: /squad race/i }).click();
    await modal.getByRole('button', { name: /^EASY$/ }).click();

    const createPromise = page.waitForResponse(
      (res) => res.url().includes('/api/rooms/create') && res.request().method() === 'POST',
    );
    await modal.getByRole('button', { name: /create battle room/i }).click();
    const createRes = await createPromise;
    expect(createRes.ok()).toBeTruthy();

    await page.waitForURL(/\/contests\/room\/BATTLE-[A-Z0-9]+/);
    const match = page.url().match(/\/contests\/room\/(BATTLE-[A-Z0-9]+)/i);
    expect(match).toBeTruthy();
    createdRoomCode = match![1].toUpperCase();

    await setBattleRoomProblemToTwoSum(createdRoomCode);
    await page.reload();

    // Nobody, the host included, may read the problems before the battle starts.
    await expect(page.getByText('The problems appear when the host starts the battle.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Two Sum/i })).toHaveCount(0);

    const startPromise = page.waitForResponse(
      (res) => res.url().includes(`/api/rooms/${createdRoomCode}`) && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: /start battle/i }).click();
    const startRes = await startPromise;
    expect(startRes.ok()).toBeTruthy();
    await expect(page.getByRole('button', { name: /start battle/i })).toBeHidden();
    await expect(page.getByRole('button', { name: /Q1\.\s*Two Sum/i })).toBeVisible();

    await page.getByLabel('Contest programming language').selectOption('python');
    await setMonacoCode(page, TWO_SUM_PYTHON_SOLUTION);

    const runPromise = page.waitForResponse(
      (res) => res.url().includes('/api/execute') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: /run code/i }).click();
    const runRes = await runPromise;
    expect(runRes.ok()).toBeTruthy();
    await expect(page.getByText('Execution Output:')).toBeVisible();

    const submitPromise = page.waitForResponse(
      (res) => res.url().includes('/api/submissions') && res.request().method() === 'POST',
    );
    const scorePromise = page.waitForResponse(
      (res) => res.url().includes(`/api/rooms/${createdRoomCode}`) && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: /^submit$/i }).click();
    const submitRes = await submitPromise;
    expect(submitRes.ok()).toBeTruthy();
    const scoreRes = await scorePromise;
    expect(scoreRes.ok()).toBeTruthy();

    const judgeDialog = page.getByRole('dialog');
    if (await judgeDialog.isVisible().catch(() => false)) {
      await page.keyboard.press('Escape');
      await expect(judgeDialog).toBeHidden();
    }

    await expect(page.getByText('Accepted').first()).toBeVisible();

    const rankingsHeading = page.getByRole('heading', { name: /live battle rankings/i });
    await expect(rankingsHeading).toBeVisible();
    const sidebar = page.locator('aside', { has: rankingsHeading });
    await expect(sidebar).toContainText(user.name);
    await expect(sidebar).toContainText('150 pts');
    await expect(sidebar).toContainText('1 Solved');
  } finally {
    if (createdRoomCode) {
      await cleanupBattleRoom(createdRoomCode);
    }
    await cleanupTestUserByEmail(user.email);
  }
});
