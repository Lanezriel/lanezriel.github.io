import { expect, test, type Page } from '@playwright/test';

const shot = (project: string, name: string) => `screenshots/${project}-${name}.png`;

/** A card's control (button or link), once its object has assembled (cards are inert until then). */
async function card(page: Page, name: RegExp, role: 'button' | 'link' = 'button') {
  const button = page.getByRole(role, { name });
  await expect(button).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.card.on').filter({ has: button })).toHaveCount(1, { timeout: 10000 });
  return button;
}

test('career: a card toggles its details; Escape and empty space close it', async ({ page }, info) => {
  await page.goto('/#career');
  const mind = await card(page, /Mind Technology/);
  await mind.click();
  await expect(mind).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#mind-technology-detail')).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: shot(info.project.name, '30-career-open') });

  // One card open at a time.
  const atlas = await card(page, /Atlas Copco/);
  await atlas.click();
  await expect(atlas).toHaveAttribute('aria-expanded', 'true');
  await expect(mind).toHaveAttribute('aria-expanded', 'false');

  await page.keyboard.press('Escape');
  await expect(atlas).toHaveAttribute('aria-expanded', 'false');

  // Keyboard: Enter on the focused card.
  await mind.focus();
  await page.keyboard.press('Enter');
  await expect(mind).toHaveAttribute('aria-expanded', 'true');
  // Click on empty sky closes it.
  await page.mouse.click(10, page.viewportSize()!.height / 2);
  await expect(mind).toHaveAttribute('aria-expanded', 'false');
});

test('career mixes groups and simple objects; group cards show a subtitle with their count', async ({ page }, info) => {
  await page.goto('/#career');
  const infrabel = await card(page, /Infrabel/);
  await card(page, /CGI/);
  await card(page, /Mind Technology/);
  await card(page, /Atlas Copco/);
  await expect(page.locator('.card.on')).toHaveCount(4);
  await expect(infrabel).not.toHaveAttribute('aria-expanded');
  await expect(page.locator('#infrabel-sub')).toHaveText('April 2022 – now · 2 projects');
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot(info.project.name, '34-career-mixed') });

  await infrabel.click();
  await expect(page.locator('#career-title')).toContainText('Infrabel');
  await card(page, /Project management app/);
  await card(page, /Asset management app/);
  await expect(page.locator('.card.on')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await card(page, /Atlas Copco/);
});

test('about: the profile card opens on arrival; clicking a 3D object opens its card', async ({ page }) => {
  await page.goto('/#about');
  const profile = await card(page, /Profile/);
  await expect(profile).toHaveAttribute('aria-expanded', 'true');
  const approach = await card(page, /Approach/);
  const box = (await approach.boundingBox())!;
  // The object sits right above its card.
  await page.mouse.click(box.x + box.width / 2, box.y - 30);
  await expect(approach).toHaveAttribute('aria-expanded', 'true');
  await expect(profile).toHaveAttribute('aria-expanded', 'false');
});

test('groups: open into their kids, back with the breadcrumb or Escape', async ({ page }, info) => {
  await page.goto('/#skills');
  const frontend = await card(page, /Frontend/);
  await expect(frontend).not.toHaveAttribute('aria-expanded');
  await expect(frontend).toContainText('3');
  await frontend.click();

  const back = page.getByRole('button', { name: 'Back to 03 · Skills' });
  await expect(back).toBeFocused();
  await expect(page.getByRole('status')).toContainText(/go back/i);
  await expect(page.locator('#skills-title')).toContainText('Frontend');
  const ui = await card(page, /Angular/);
  await expect(page.locator('#angular-level')).toHaveText('Daily use');
  await expect(page.getByRole('button', { name: /Backend/ })).toBeHidden();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: shot(info.project.name, '33-skills-group') });

  await ui.click();
  await expect(ui).toHaveAttribute('aria-expanded', 'true');
  // Escape closes the card first, then leaves the group.
  await page.keyboard.press('Escape');
  await expect(ui).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Escape');
  await expect(back).toBeHidden();
  await card(page, /Backend/);

  // The breadcrumb button goes back too; the hint is shown only once.
  await (await card(page, /Frontend/)).click();
  await expect(page.getByRole('status')).toHaveText('');
  await page.getByRole('button', { name: 'Back to 03 · Skills' }).click();
  await card(page, /Frontend/);
});

test('changing stop closes the opened group', async ({ page }) => {
  await page.goto('/#career');
  await (await card(page, /Infrabel/)).click();
  await card(page, /Project management app/);
  await page.getByRole('navigation').getByRole('link', { name: 'Skills' }).click();
  await expect(page.getByRole('button', { name: /Back to/ })).toHaveCount(0);
});

test('projects: simple objects; a detail card can end with a link', async ({ page }) => {
  await page.goto('/#projects');
  const app = await card(page, /Monthly Charges/);
  await expect(page.locator('.card.on')).toHaveCount(3);
  await app.click();
  await expect(page.locator('#monthly-charges-detail').getByRole('link', { name: /Open the app/ })).toHaveAttribute(
    'href',
    'https://lanezriel.github.io/monthly-charges-pwa/',
  );
});

test('contact: copy, link and download cards', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#contact');
  const linkedin = await card(page, /LinkedIn.*new tab/, 'link');
  await expect(linkedin).toHaveAttribute('href', 'https://www.linkedin.com/in/dimitri-delbrouck');
  await expect(linkedin).toHaveAttribute('target', '_blank');
  await expect(linkedin).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(await card(page, /GitHub/, 'link')).toHaveAttribute('href', 'https://github.com/lanezriel');
  // The CV isn't available yet.
  await expect(page.getByText('Coming soon')).toBeVisible();

  const email = await card(page, /Email.*copy/);
  await email.click();
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'Copied' })).toHaveCount(1);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('dimitri.delbrouck@gmail.com');
});

test('language: the switcher translates the page and the choice is remembered', async ({ page }) => {
  await page.goto('/#career');
  const nav = page.getByRole('navigation');
  await expect(nav.getByRole('link', { name: 'Career' })).toBeVisible();

  const languages = page.getByRole('group', { name: 'Language' });
  await languages.getByRole('button', { name: 'Français' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page).toHaveTitle(/Développeur/);
  await expect(nav.getByRole('link', { name: 'Parcours' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Langue' }).getByRole('button', { name: 'Français' })).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Parcours' })).toBeVisible();

  await page.getByRole('group', { name: 'Langue' }).getByRole('button', { name: '日本語' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await expect(page.getByRole('navigation').getByRole('link', { name: '経歴' })).toBeVisible();
});

test('language: ?lang= in the URL wins', async ({ page }) => {
  await page.goto('/?lang=fr#skills');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Compétences' })).toBeVisible();
});

test.describe('Japanese browser', () => {
  test.use({ locale: 'ja-JP' });

  test('language: detected from the browser on the first visit', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('.reading')).toHaveText('ディミトリ・デルブルック');
    await expect(page.getByRole('button', { name: 'はじめる' })).toBeVisible({ timeout: 15000 });
  });
});
