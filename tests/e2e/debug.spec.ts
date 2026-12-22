import { expect, test } from '@playwright/test';

test('debug panel is clickable above the header', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop only');
  await page.goto('/#home');
  // Playwright fails the click if another element (e.g. the header) intercepts it.
  await page.getByRole('button', { name: 'Particles (dev)' }).click();
  await expect(page.getByRole('button', { name: 'Journey' })).toBeVisible();
});
