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
  '/contact',
];

test('mobile viewport (375x812) has zero horizontal overflow across main, legal, and contest routes', async ({
  page,
}) => {
  const contestSetup = await ensureActiveTestContest();

  try {
    const routesToCheck = [
      ...STATIC_MOBILE_ROUTES.slice(0, 4),
      `/contests/${contestSetup.contestId}`,
      ...STATIC_MOBILE_ROUTES.slice(4),
    ];

    for (const route of routesToCheck) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => undefined);
      await page.waitForTimeout(300);

      const layout = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));

      expect(
        layout.scrollWidth,
        `Expected no horizontal overflow on ${route} (scrollWidth=${layout.scrollWidth}, innerWidth=${layout.innerWidth})`,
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
