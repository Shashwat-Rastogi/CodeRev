import { expect, test } from '@playwright/test';

test.describe('Visualizer practice mode', () => {
  for (const [width, height] of [[1880, 740], [1440, 700], [1100, 560], [390, 700]]) {
    test(`answers and controls are reachable at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/visualizer?lesson=maximal-square');
      await page.getByRole('button', { name: 'Practice', exact: true }).click();
      await expect(page.getByText('Which line will be highlighted next?')).toBeVisible();

      // The whole drawing must fit in the window, not grow past it.
      const drawing = await page.getByRole('img', { name: /^Diagram/ }).boundingBox();
      expect(drawing!.height).toBeLessThan(height * 0.65);

      const options = page.getByRole('button', { name: /^\d\. / });
      const count = await options.count();
      expect(count).toBeGreaterThan(1);
      for (let i = 0; i < count; i += 1) {
        await options.nth(i).scrollIntoViewIfNeeded();
        await expect(options.nth(i)).toBeInViewport({ ratio: 1 });
      }

      // Maximal Square starts on a 1 in the top row, so line 3 is next. A wrong pick can be retried.
      await page.getByRole('button', { name: /^2\. / }).click();
      await expect(page.getByText('Not this one')).toBeVisible();
      await expect(page.getByText('That line is not the next one. Try another.')).toBeInViewport();
      await page.getByRole('button', { name: /^3\. / }).click();
      await expect(page.getByText("That's it.")).toBeInViewport();
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByText('Step 2 of 22', { exact: true })).toBeVisible();
      await expect(page.getByText('0 of 1 right on the first try')).toBeVisible();

      const next = page.getByRole('button', { name: 'Next visualization step' });
      await next.scrollIntoViewIfNeeded();
      await expect(next).toBeInViewport({ ratio: 1 });
    });
  }
});
