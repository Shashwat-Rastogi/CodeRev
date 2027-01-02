import { expect, test } from '@playwright/test';
import { ensureActiveTestContest } from './helpers';

test.use({ viewport: { width: 375, height: 812 } });

const STATIC_MOBILE_ROUTES = [
  '/',
  '/problems',
  '/problems/two-sum',
  '/contests',
  '/leaderboard',
  '/company',
  '/company/google',
  '/company/system-design',
  '/dashboard',
  '/admin',
  '/revision',
  '/mock-interview',
  '/visualizer',
  '/login',
  '/register',
  '/privacy',
  '/terms',
  '/account-deletion',
  '/credits',
  '/contact',
  '/app',
];

test('mobile viewport (375x812) has zero horizontal overflow across main, legal, and contest routes', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const contestSetup = await ensureActiveTestContest();

  try {
    const routesToCheck = [
      ...STATIC_MOBILE_ROUTES.slice(0, 4),
      `/contests/${contestSetup.contestId}`,
      ...STATIC_MOBILE_ROUTES.slice(4),
    ];

    for (const route of routesToCheck) {
      const routeStart = Date.now();
      try {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
      } catch (err) {
        if (err instanceof Error && err.message.includes('ERR_ABORTED')) {
          await page.waitForLoadState('domcontentloaded').catch(() => undefined);
          await page.goto(route, { waitUntil: 'domcontentloaded' });
        } else {
          throw err;
        }
      }
      await page.waitForFunction(() => document.readyState === 'complete', { timeout: 10_000 });
      await page.locator('body').waitFor({ state: 'visible', timeout: 10_000 });

      const measureLayout = async () =>
        page.evaluate(async () => {
          if (document.fonts?.ready) {
            await document.fonts.ready.catch(() => undefined);
          }
          await new Promise<void>((resolve) => {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => resolve());
            });
          });
          return {
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
          };
        });

      let layout: { scrollWidth: number; innerWidth: number };
      try {
        layout = await measureLayout();
      } catch (err) {
        if (err instanceof Error && err.message.includes('Execution context was destroyed')) {
          await page.waitForLoadState('domcontentloaded');
          await page.waitForFunction(() => document.readyState === 'complete', { timeout: 10_000 });
          await page.locator('body').waitFor({ state: 'visible', timeout: 10_000 });
          layout = await measureLayout();
        } else {
          throw err;
        }
      }

      const elapsedMs = Date.now() - routeStart;
      if (elapsedMs > 3_000) {
        console.warn(`[mobile-overflow] slow route ${route} took ${elapsedMs}ms`);
      }

      expect(
        layout.scrollWidth,
        `Expected no horizontal overflow on ${route} after ${elapsedMs}ms (scrollWidth=${layout.scrollWidth}, innerWidth=${layout.innerWidth})`,
      ).toBeLessThanOrEqual(layout.innerWidth);
    }
  } finally {
    await contestSetup.cleanup();
  }
});

test('footer legal links navigate cleanly and sitemap.xml and robots.txt are valid', async ({
  page,
}) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const footer = page.locator('footer');
  await expect(footer).toBeVisible();

  const legalLinks: Array<{ name: RegExp; href: string; heading: RegExp }> = [
    { name: /privacy policy/i, href: '/privacy', heading: /privacy policy/i },
    { name: /terms of service/i, href: '/terms', heading: /terms of service/i },
    { name: /credits/i, href: '/credits', heading: /credits/i },
    { name: /account deletion/i, href: '/account-deletion', heading: /account deletion/i },
    { name: /contact/i, href: '/contact', heading: /contact and support/i },
  ];

  for (const item of legalLinks) {
    const link = footer.getByRole('link', { name: item.name });
    await expect(link).toHaveAttribute('href', item.href);
    await link.click();
    await page.waitForURL(new RegExp(`${item.href}$`));
    await expect(page.getByRole('heading', { level: 1, name: item.heading })).toBeVisible();
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  }

  const sitemapRes = await page.request.get('/sitemap.xml');
  expect(sitemapRes.status()).toBe(200);
  const sitemapXml = await sitemapRes.text();
  expect(sitemapXml).toContain('<urlset');
  expect(sitemapXml).toContain('/problems');
  expect(sitemapXml).toContain('/contests');
  expect(sitemapXml).toContain('/privacy');
  expect(sitemapXml).toContain('/terms');
  expect(sitemapXml).toContain('/account-deletion');
  expect(sitemapXml).toContain('/contact');
  expect(sitemapXml).toContain('/company/google');

  const robotsRes = await page.request.get('/robots.txt');
  expect(robotsRes.status()).toBe(200);
  const robotsTxt = await robotsRes.text();
  expect(robotsTxt).toMatch(/user-agent:\s*\*/i);
  expect(robotsTxt).toMatch(/disallow:\s*\/api\//i);
  expect(robotsTxt).toMatch(/disallow:\s*\/admin\//i);
  expect(robotsTxt).toMatch(/sitemap:\s*https?:\/\/.+\/sitemap\.xml/i);
});

test('search engines can read public pages from the server HTML', async ({ page }) => {
  const read = async (path: string) => (await page.request.get(path)).text();

  const problem = await read('/problems/two-sum');
  expect(problem).toContain('<title>Two Sum (Easy) | AlgoLamp</title>');
  expect(problem).toMatch(/<link rel="canonical" href="[^"]+\/problems\/two-sum"/);
  expect(problem).toContain('Problem Statement</h3>');

  expect(await read('/problems')).toMatch(/<a [^>]*href="\/problems\/[a-z0-9-]+"/);
  expect(await read('/company/google')).toMatch(/<a [^>]*href="\/problems\/[a-z0-9-]+"/);
  expect(await read('/company')).toMatch(/<a [^>]*href="\/company\/google"/);
  expect(await read('/company/system-design')).toMatch(/<link rel="canonical" href="[^"]+\/company\/system-design"/);

  for (const path of ['/problems/no-such-problem', '/login', '/dashboard', '/revision']) {
    expect(await read(path), `${path} must stay out of search results`).toMatch(/<meta name="robots" content="noindex/);
  }

  const api = await page.request.get('/api/problems?limit=1');
  expect(api.headers()['x-robots-tag']).toBe('noindex');
});
