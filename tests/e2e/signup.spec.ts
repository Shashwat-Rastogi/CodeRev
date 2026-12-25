import { expect, test } from '@playwright/test';
import { buildTestUser, cleanupTestUserByEmail } from './helpers';

test('user can register via OTP flow and reach authenticated dashboard', async ({ page }) => {
  const testUser = buildTestUser('signup');

  try {
    await page.goto('/register');

    await page.getByLabel('Full Name').fill(testUser.name);
    await page.getByLabel('Email Address').fill(testUser.email);
    await page.getByLabel('Password', { exact: true }).fill(testUser.password);
    await page.getByLabel('Confirm Password').fill(testUser.password);

    const sendCodePromise = page.waitForResponse(
      (res) => res.url().includes('/api/auth/send-code') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: /send verification code/i }).click();
    const sendCodeRes = await sendCodePromise;
    expect(sendCodeRes.ok()).toBeTruthy();

    const sendCodeData = (await sendCodeRes.json()) as { devCode?: string };
    const devCode = String(sendCodeData.devCode || '');
    expect(devCode).toMatch(/^\d{6}$/);

    const verifyPromise = page.waitForResponse(
      (res) => res.url().includes('/api/auth/verify-code') && res.request().method() === 'POST',
    );

    for (let index = 0; index < 6; index += 1) {
      await page.getByLabel(`Verification code digit ${index + 1}`).fill(devCode[index]);
    }

    const verifyRes = await verifyPromise;
    expect(verifyRes.ok()).toBeTruthy();

    await page.waitForURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: new RegExp(testUser.name, 'i') })).toBeVisible();

    const navProfileButton = page.locator('nav button.liquid-profile[aria-haspopup="menu"]');
    await expect(navProfileButton).toBeVisible();
    await expect(navProfileButton).toContainText(testUser.name);

    const meRes = await page.request.get('/api/auth/me');
    expect(meRes.ok()).toBeTruthy();
    const meJson = (await meRes.json()) as { user?: { email?: string; name?: string } | null };
    expect(meJson.user?.email).toBe(testUser.email.toLowerCase());
    expect(meJson.user?.name).toBe(testUser.name);
  } finally {
    await cleanupTestUserByEmail(testUser.email);
  }
});
