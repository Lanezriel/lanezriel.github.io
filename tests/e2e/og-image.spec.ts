import { expect, test } from '@playwright/test';

// Regenerates public/og-image.png (the social preview) from the landing: `npm run og-image` (1200×630, see playwright.config.ts).

test('og:image from the landing', async ({ page }) => {
  await page.goto('/?lang=en');
  await expect(page.locator('#home')).toHaveAttribute('data-reveal', 'ready', { timeout: 30000 });
  // Only the name, the role and the sea: no controls.
  await page.addStyleTag({ content: '.lang, [data-debug], .landing .cta { visibility: hidden !important; }' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'public/og-image.png' });
});
