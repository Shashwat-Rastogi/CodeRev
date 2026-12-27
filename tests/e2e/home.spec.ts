import { expect, test } from '@playwright/test';
import { cleanupTestUserByEmail, registerAndAuthenticateUser } from './helpers';

const SIGN_UP_FAQ = 'Can I try a problem before signing up?';

test('home page invites visitors to try a problem without an account', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Try a Problem Free' })).toHaveAttribute('href', '/problems/two-sum');
  await expect(page.getByText(/5 languages without signing up/)).toBeVisible();
  await expect(page.getByRole('button', { name: SIGN_UP_FAQ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign Up' })).toBeVisible();
});

test('home page never shows sign-up wording to a signed-in user', async ({ page }) => {
  const user = await registerAndAuthenticateUser(page, 'home');
  try {
    // Hold the session check back so the page is seen before it knows who is visiting.
    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    await page.route('**/api/auth/me', async (route) => {
      await held;
      await route.continue();
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Try a Problem Free')).toBeHidden();
    await expect(page.getByText(/5 languages without signing up/)).toBeHidden();
    await expect(page.getByRole('link', { name: 'Sign Up' })).toHaveCount(0);
    release();

    const practice = page.getByRole('link', { name: 'Continue Practicing' });
    await expect(practice).toBeVisible();
    await expect(page.getByText('Try a Problem Free')).toHaveCount(0);
    await expect(page.getByText(/without signing up/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: SIGN_UP_FAQ })).toHaveCount(0);

    await practice.click();
    await expect(page).toHaveURL(/\/problems$/);
  } finally {
    await cleanupTestUserByEmail(user.email);
  }
});
