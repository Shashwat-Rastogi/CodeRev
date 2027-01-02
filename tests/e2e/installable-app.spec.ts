import { chromium, expect, test } from '@playwright/test';

test('browsers are given everything they need to install the app', async ({ page, request }) => {
  await page.goto('/app');
  const client = await page.context().newCDPSession(page);
  const { errors } = await client.send('Page.getAppManifest');
  expect(errors).toEqual([]);
  const { installabilityErrors } = await client.send('Page.getInstallabilityErrors');
  // Test browsers run in a private window, which can never install apps.
  expect(installabilityErrors.filter((error) => error.errorId !== 'in-incognito')).toEqual([]);

  const manifest = await (await request.get('/manifest.webmanifest')).json();
  for (const { src, sizes } of [...manifest.icons, ...manifest.screenshots]) {
    const size = await page.evaluate(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return `${image.naturalWidth}x${image.naturalHeight}`;
    }, src);
    expect(size, src).toBe(sizes);
  }
  for (const { url } of manifest.shortcuts) {
    expect((await request.get(url)).status(), url).toBe(200);
  }
});

test('the install button uses the offer from the browser', async ({ page }) => {
  await page.goto('/app');
  await expect(page.getByRole('heading', { name: 'iPhone and iPad' })).toBeVisible();
  const button = page.getByRole('button', { name: 'Install AlgoLamp' });

  await page.evaluate(() => {
    const offer = Object.assign(new Event('beforeinstallprompt'), {
      prompt: async () => undefined,
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    window.dispatchEvent(offer);
  });
  await button.click();
  await expect(page.getByText('AlgoLamp is installed.')).toBeVisible();
  await expect(button).toHaveCount(0);
});

test('the installed app shows bottom tabs on phones, and the website does not', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/problems');
  await expect(page.getByRole('navigation', { name: 'App tabs' })).toBeHidden();

  // --app opens the same window an installed app gets. Only the full browser supports it, not the headless shell.
  const app = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    args: [`--app=${baseURL}/problems`],
    viewport: { width: 375, height: 812 },
  });
  try {
    const appPage = app.pages()[0] ?? (await app.waitForEvent('page'));
    const tabs = appPage.getByRole('navigation', { name: 'App tabs' });
    await expect(tabs).toBeVisible();
    await tabs.getByRole('link', { name: 'Visualizer' }).click();
    await expect(appPage).toHaveURL(/\/visualizer$/);
    await expect(tabs.getByRole('link', { name: 'Visualizer' })).toHaveAttribute('aria-current', 'page');

    await appPage.goto(`${baseURL}/app`);
    await expect(appPage.getByText('You are using the AlgoLamp app.')).toBeVisible();

    await appPage.goto(`${baseURL}/problems/two-sum`);
    await expect(appPage.getByText('Problem Statement').first()).toBeVisible();
    await expect(tabs).toHaveCount(0);

    await appPage.goto(`${baseURL}/problems`);
    await expect(tabs).toBeVisible();
    await appPage.setViewportSize({ width: 1280, height: 800 });
    await expect(tabs).toBeHidden();
  } finally {
    await app.close();
  }
});

test('losing the connection shows the offline screen, and reconnecting brings the page back', async ({ page, context }) => {
  await page.goto('/app');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.goto('/problems').catch(() => undefined);
  await expect(page.getByRole('heading', { name: 'You are offline' })).toBeVisible();
  await context.setOffline(false);
  await expect(page).toHaveTitle(/Problem/);
  await expect(page.getByRole('heading', { name: 'You are offline' })).toHaveCount(0);

  const stored = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) urls.push(new URL(request.url).pathname);
    }
    return urls;
  });
  expect(stored).toEqual(['/offline.html']);
});
