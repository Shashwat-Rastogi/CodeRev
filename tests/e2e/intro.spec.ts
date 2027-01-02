import { expect, test, type Page } from '@playwright/test';

const intro = (page: Page) => page.getByRole('dialog', { name: 'AlgoLamp intro' });
const tryProblem = (page: Page) => page.getByRole('link', { name: 'Try a Problem Free' });

/** Automated browsers normally go straight to the home page, so these visits pose as an ordinary browser. */
const actAsPerson = (page: Page) =>
  page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));

test('the intro plays on the first visit, opens the home page by itself and does not return', async ({ page }) => {
  await actAsPerson(page);
  await page.goto('/');
  await expect(intro(page)).toBeVisible();
  await expect(page.locator('.intro-scene')).toContainText('Time Limit Exceeded');
  await expect(page.locator('.intro-scene')).toContainText('Accepted');
  await expect(intro(page)).toHaveCount(0);
  await expect(tryProblem(page)).toBeVisible();

  await page.reload();
  await expect(tryProblem(page)).toBeVisible();
  await expect(intro(page)).toHaveCount(0);
});

test('the intro can be skipped with the button or the Escape key', async ({ page }) => {
  await page.goto('/?intro=1');
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await expect(intro(page)).toHaveCount(0);
  await tryProblem(page).click({ trial: true });

  await page.goto('/?intro=1');
  await expect(page.locator('.intro-scene')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(intro(page)).toHaveCount(0);
});

test('the intro stays away from other pages, moves inside the site and people who ask for less motion', async ({ page }) => {
  await actAsPerson(page);
  await page.goto('/terms');
  await expect(intro(page)).toHaveCount(0);
  await page.locator('a[href="/"]').first().click();
  await expect(tryProblem(page)).toBeVisible();
  await expect(intro(page)).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?intro=1');
  await expect(tryProblem(page)).toBeVisible();
  await expect(intro(page)).toHaveCount(0);
});

test('on a slow connection the intro shows its first moment right away and never keeps anyone waiting', async ({ page }) => {
  await page.route('**/_next/static/**/*.js', () => {});
  await page.goto('/?intro=1', { waitUntil: 'commit' });
  await expect(page.locator('.intro-scene')).toBeVisible();
  await expect(page.locator('.intro-scene')).toContainText('Running');
  await expect(page.locator('.intro-early span').first()).toBeVisible();
  await expect(intro(page)).toBeHidden({ timeout: 6_000 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the intro can be skipped before its own code has loaded', async ({ page }) => {
  await page.route('**/_next/static/**/*.js', () => {});
  await page.goto('/?intro=1', { waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await expect(intro(page)).toBeHidden({ timeout: 1_000 });
});
