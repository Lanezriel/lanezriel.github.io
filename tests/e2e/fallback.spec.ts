import { expect, test, type Page } from '@playwright/test';

/** Loses (and optionally restores) the scene's WebGL context, as a GPU reset or driver crash would. */
async function loseContext(page: Page, restoreAfterMs?: number) {
  await page.evaluate((ms) => {
    const gl = document.querySelector<HTMLCanvasElement>('canvas.scene')!.getContext('webgl2')!;
    const ext = gl.getExtension('WEBGL_lose_context')!;
    ext.loseContext();
    if (ms !== undefined) setTimeout(() => ext.restoreContext(), ms);
  }, restoreAfterMs);
}

/** A card of the current stop is live (its object has assembled, so frames are being drawn). */
const liveCard = (page: Page, name: RegExp) => expect(page.locator('.card.on').filter({ has: page.getByRole('button', { name }) })).toHaveCount(1, { timeout: 15000 });

test('without WebGL the stops are plain scrolling sections', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error overload mismatch
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      return type.includes('webgl') ? null : original.call(this, type, ...args);
    };
  });
  await page.goto('/');
  await expect(page.locator('#boot')).toBeHidden();
  await expect(page.locator('canvas.scene')).toHaveCount(0);
  await expect(page.locator('#home')).toHaveAttribute('data-reveal', 'ready');

  await page.getByRole('button', { name: 'Enter' }).click();
  await expect(page).toHaveURL(/#about$/);
  await expect(page.locator('#about-title')).toBeInViewport();
  // Groups are a heading over their kids, all in the flow.
  await expect(page.getByRole('heading', { name: 'Infrabel' })).toBeAttached();
  await expect(page.getByRole('button', { name: /Project management app/ })).toBeAttached();

  await page.getByRole('navigation').getByRole('link', { name: 'Contact' }).click();
  await expect(page.locator('#contact-title')).toBeInViewport();
  await expect(page).toHaveURL(/#contact$/);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(page).toHaveURL(/#about$/);
});

test('a lost WebGL context that comes back resumes the scene', async ({ page }) => {
  await page.goto('/#career');
  await liveCard(page, /Mind Technology/);
  await loseContext(page, 500);
  await page.waitForTimeout(1500);
  await expect(page.locator('html')).toHaveAttribute('data-scene');
  await page.getByRole('navigation').getByRole('link', { name: 'Skills' }).click();
  await expect(page).toHaveURL(/#skills$/);
  await liveCard(page, /Frontend/);
});

test('a lost WebGL context that never comes back falls back to plain sections', async ({ page }) => {
  await page.goto('/#career');
  await liveCard(page, /Mind Technology/);
  await loseContext(page);
  await expect(page.locator('canvas.scene')).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('html')).not.toHaveAttribute('data-scene');
  await expect(page.locator('#career-title')).toBeInViewport();
  await expect(page.locator('.card.on')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Project management app/ })).toBeAttached();
  await page.getByRole('navigation').getByRole('link', { name: 'Contact' }).click();
  await expect(page.locator('#contact-title')).toBeInViewport();
});
