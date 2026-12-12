// The optional body layer (render/body.js): Settings toggle + opacity slider, persistence, junk-storage
// fallback, and the drawing itself, checked deterministically on an offscreen canvas via the test hook.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.js';

const KEY = 'bladderSim.settings';

async function start(pg) { await pg.mouse.click(195, 400); await pg.waitForTimeout(300); await pg.evaluate('st.pendingFluid=0; st.minigame.cooldown=999'); }

const bodyCheck = (pg) => pg.locator('#settings-comfort .setting-check', { hasText: 'Body layer' }).locator('input');

// Draws the layer on a clean offscreen canvas with the legs at their rest pose (unless `setup` moves them),
// and samples pixels: the panty centre, beside each thigh, and a point outside the silhouette.
function sampleBody(pg, setup = '') {
  return pg.evaluate(`(() => {
    st.volume = 15; st.gravity.x = 0; st.squeeze.tension = 0; st.squeeze.wobble = 0;
    st.urge = 0; st.contraction = 0; st.body.x = 0; st.body.y = 0;
    st.legs.al = Math.PI * 0.65; st.legs.ar = Math.PI * 0.35;
    st.legs.bl = 0; st.legs.br = 0; st.legs.xl = -0.15; st.legs.xr = 0.15;
    ${setup}
    const c = document.createElement('canvas'); c.width = 240; c.height = 320;
    const x = c.getContext('2d');
    drawBodyLayer(x, 120, 100, 80, 0);
    const at = (px, py) => [...x.getImageData(px, py, 1, 1).data];
    return { panty: at(120, 150), thigh: at(102, 195), thighWide: at(82, 195), outside: at(5, 5) };
  })()`);
}

test('off by default; toggled and adjusted in Settings; remembered across a reload', async ({ browser }) => {
  const { context, pg, errors } = await openGame(browser, 390, 844);
  await start(pg);

  await pg.locator('#btn-settings').dispatchEvent('pointerdown');
  await expect(bodyCheck(pg), 'off by default').not.toBeChecked();
  await expect(pg.locator('#body-opacity')).toHaveValue('50');

  await bodyCheck(pg).check();
  await pg.locator('#body-opacity').fill('80');
  expect(JSON.parse(await pg.evaluate(`localStorage.getItem('${KEY}')`)))
    .toMatchObject({ bodyLayer: true, bodyLayerOpacity: 80 });

  await pg.locator('.close-modal[data-target=settings-overlay]').dispatchEvent('pointerdown');
  await pg.waitForTimeout(300); // a few frames with the layer on, over the live canvas
  expect(await pg.evaluate('settings.bodyLayer')).toBe(true);

  await pg.reload(); await pg.waitForTimeout(300);
  await pg.locator('#btn-settings').dispatchEvent('pointerdown');
  await expect(bodyCheck(pg), 'still on after a reload').toBeChecked();
  await expect(pg.locator('#body-opacity')).toHaveValue('80');
  expect(errors).toEqual([]);
  await context.close();
});

test('junk body-layer settings fall back to the defaults', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pg = await context.newPage();
  const errors = [];
  pg.on('pageerror', (e) => errors.push(String(e)));
  await pg.addInitScript(`try { localStorage.setItem('${KEY}', '${JSON.stringify({
    ageConfirmed: true, bodyLayer: 'yes', bodyLayerOpacity: 500,
  })}'); } catch (e) {}`);
  await pg.goto('/'); await pg.waitForTimeout(300);
  await start(pg);
  expect(await pg.evaluate('({ on: settings.bodyLayer, opacity: settings.bodyLayerOpacity })'))
    .toEqual({ on: false, opacity: 50 });
  expect(errors).toEqual([]);
  await context.close();
});

test('the layer draws panties, skin and nothing outside, at the chosen opacity', async ({ browser }) => {
  const { context, pg, errors } = await openGame(browser, 390, 844);
  await start(pg);
  await pg.evaluate('Object.assign(settings, { bodyLayer: true, bodyLayerOpacity: 100 })');

  const solid = await sampleBody(pg);
  expect(solid.outside, 'transparent outside the silhouette').toEqual([0, 0, 0, 0]);
  expect(solid.panty.slice(0, 3), 'the lilac panty fabric at the centre').toEqual([221, 214, 254]);
  expect(solid.panty[3]).toBe(255);
  expect(solid.thigh.slice(0, 3), 'the pink skin of the thigh at rest').toEqual([251, 207, 232]);
  expect(solid.thighWide, 'no thigh there while the legs are at rest').toEqual([0, 0, 0, 0]);

  await pg.evaluate('settings.bodyLayerOpacity = 50');
  const sheer = await sampleBody(pg);
  expect(sheer.panty[3], '50% opacity lets the bladder show through').toBeLessThan(200);
  expect(sheer.panty[3]).toBeGreaterThan(60);
  expect(sheer.panty[2], 'still bluer than red where the fabric is').toBeGreaterThan(sheer.panty[0]);
  expect(errors).toEqual([]);
  await context.close();
});

test('the thighs follow the dancing legs', async ({ browser }) => {
  const { context, pg, errors } = await openGame(browser, 390, 844);
  await start(pg);
  await pg.evaluate('Object.assign(settings, { bodyLayer: true, bodyLayerOpacity: 100 })');

  const spread = await sampleBody(pg, 'st.legs.xl = -0.45;');
  expect(spread.thighWide.slice(0, 3), 'the left thigh swings out with the leg').toEqual([251, 207, 232]);
  expect(spread.thigh, 'and is no longer at its rest position').toEqual([0, 0, 0, 0]);
  expect(errors).toEqual([]);
  await context.close();
});
