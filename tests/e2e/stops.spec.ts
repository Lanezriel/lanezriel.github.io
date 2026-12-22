import { expect, test, type Page } from '@playwright/test';

const STOPS = ['home', 'about', 'career', 'skills', 'projects', 'contact'] as const;
const shot = (project: string, name: string) => `screenshots/${project}-${name}.png`;
/** The landing builds itself (particles converge, then text, then buttons); slow under software WebGL. */
const revealed = (page: Page) => expect(page.locator('#home')).toHaveAttribute('data-reveal', 'ready', { timeout: 30000 });

test('landing: Enter glides to the light, flashes and lands on About', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Dimitri Delbrouck' })).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await revealed(page);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: shot(info.project.name, '00-landing') });

  await page.getByRole('button', { name: 'Enter' }).click();
  for (let f = 1; f <= 4; f++) {
    await page.waitForTimeout(700);
    await page.screenshot({ path: shot(info.project.name, `01-enter-${f}`) });
  }
  // The glide is frame-clamped, so it runs longer under software WebGL.
  await expect(page).toHaveURL(/#about$/, { timeout: 15000 });
  await expect(page.locator('#about-title')).toBeInViewport();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: shot(info.project.name, '02-about') });
});

test('skip intro reveals the nav, which opens a stop directly', async ({ page }) => {
  await page.goto('/');
  await revealed(page);
  await page.getByRole('button', { name: 'or go directly to a section' }).click();
  const nav = page.getByRole('navigation');
  await expect(nav).toBeVisible();
  await nav.getByRole('link', { name: 'Career' }).click();
  await expect(page.locator('#career-title')).toBeInViewport();
  await expect(page).toHaveURL(/#career$/);
});

for (const [i, id] of STOPS.entries()) {
  test(`deep link #${id}`, async ({ page }, info) => {
    await page.goto(id === 'home' ? '/' : `/#${id}`);
    await expect(page.locator(`#${id}-title`)).toBeInViewport();
    if (id === 'home') await revealed(page);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: shot(info.project.name, `1${i}-${id}`) });
  });
}

test('nav jumps between stops; Home returns to the landing with a clean URL', async ({ page }) => {
  await page.goto('/#about');
  const nav = page.getByRole('navigation');
  await nav.getByRole('link', { name: 'Projects' }).click();
  await expect(page.locator('#projects-title')).toBeInViewport();
  await expect(page).toHaveURL(/#projects$/);
  await expect(nav.getByRole('link', { name: 'Projects' })).toHaveAttribute('aria-current', 'location');

  await nav.getByRole('link', { name: 'Home' }).click();
  await expect(page.locator('#home-title')).toBeInViewport();
  await expect(page).toHaveURL(/\/$/);
});

test('camera follows the road between stops', async ({ page }, info) => {
  await page.goto('/#career');
  await page.waitForTimeout(2500);
  await page.getByRole('navigation').getByRole('link', { name: 'Skills' }).click();
  for (let f = 1; f <= 3; f++) {
    await page.waitForTimeout(350);
    await page.screenshot({ path: shot(info.project.name, `20-travel-${f}`) });
  }
});

test('keys and wheel move one stop per gesture, with a lock in between', async ({ page }) => {
  await page.goto('/#about');
  await page.waitForTimeout(2000);
  await page.keyboard.press('ArrowDown');
  await expect(page).toHaveURL(/#career$/);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/#career$/);
  await page.waitForTimeout(1800);
  await page.mouse.move(400, 400);
  await page.mouse.wheel(0, 120);
  await expect(page).toHaveURL(/#skills$/);
});
