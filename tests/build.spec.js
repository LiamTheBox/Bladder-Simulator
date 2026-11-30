// Smoke test of the real production build (vite build + vite preview): real Tone.js, no mocks, no test hook.
import { test, expect } from '@playwright/test';

const BUILD_URL = 'http://localhost:5184/';

test('production build starts and loads nothing from other hosts', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pg = await context.newPage();
  const errors = [], foreign = [];
  pg.on('pageerror', (e) => errors.push(String(e)));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  pg.on('request', (r) => { const u = r.url(); if (!u.startsWith(BUILD_URL) && !u.startsWith('data:') && !u.startsWith('blob:')) foreign.push(u); });

  await pg.goto(BUILD_URL);
  await expect(pg.locator('#age-gate'), 'a first visit meets the 18+ gate').toBeVisible();
  await pg.locator('#age-yes').click();
  await expect(pg.locator('#age-gate')).toBeHidden();
  await expect(pg.locator('#start-overlay')).toBeVisible();
  expect(await pg.evaluate('typeof window.st'), 'test hook is absent from the production build').toBe('undefined');

  // Fonts are self-hosted and actually load
  await pg.evaluate(() => document.fonts.ready);
  expect(await pg.evaluate(() => document.fonts.check('900 16px Inter') && document.fonts.check('800 16px "JetBrains Mono"'))).toBe(true);

  await pg.mouse.click(195, 300);
  await expect(pg.locator('#start-overlay')).toBeHidden();

  // The game is running: pick a drink, hold SPEED UP, and the volume readout rises above its starting 15%
  await pg.locator('#btn-shop').dispatchEvent('pointerdown');
  await pg.locator('.drink-btn').first().dispatchEvent('pointerdown');
  await pg.locator('#btn-speedup').dispatchEvent('pointerdown');
  await expect.poll(async () => parseInt(await pg.locator('#vol-lbl span:nth-child(2)').textContent(), 10)).toBeGreaterThan(20);

  // Story mode works in the real build too: the bundled stories load, validate and play
  await pg.locator('#btn-settings').dispatchEvent('pointerdown');
  await pg.locator('#btn-back-to-start').click();
  await pg.locator('#btn-story-mode').dispatchEvent('pointerdown');
  await expect(pg.locator('.story-card-title')).toHaveText(["Bonnie's Long Journey", "Bonnie's Long Journey: Day Two Extended", 'The Meeting That Would Not End']);
  await pg.locator('.story-card').filter({ has: pg.locator('.story-card-title', { hasText: /^Bonnie's Long Journey$/ }) }).locator('.story-play').click();
  await expect(pg.locator('#story-chapter')).toHaveText('Chapter 1 · 4:10 AM — The Silent House');
  await pg.locator('.story-continue').click();
  await expect(pg.locator('#bladder-bubble')).toHaveClass(/show/);
  const guide = await pg.request.get(BUILD_URL + 'modding-guide.md');
  expect(guide.ok(), 'the modder guide ships with the site').toBe(true);
  expect(await guide.text()).toContain('# Writing your own story');

  expect(foreign, 'requests to other hosts').toEqual([]);
  expect(errors, 'page and console errors').toEqual([]);
  await context.close();
});
