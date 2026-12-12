// The water-balloon look: with little inside, the dome collapses into a flat pancake that keeps its bottom
// (the legs' anchor) and spreads sideways; from 30% full it holds the round pear (render/bladder.js deflation()).
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.js';

// Outline of a bladder of radius 100 at the given fill, with every motion source held at rest, plus the
// deflation itself. Cardinal points are sampled, where the idle wobble is exactly zero.
const PEAR = (fill) => `import('/src/render/bladder.js').then(({ getPearPoints, deflation }) => {
  st.volume = ${fill} * 100; st.pendingFluid = 0;
  st.slosh.val = 0; st.slosh.vel = 0; st.pokeTimer = 0; st.drag.dist = 0; st.viscoelasticCreep = 0;
  st.contraction = 0; st.urge = 0; st.squeeze.tension = 0; st.squeeze.wobble = 0;
  const p = getPearPoints(0, 0, 100, 0, ${fill});
  return { top: p[48].y, bottom: p[16].y, right: p[0].x, defl: deflation(${fill}) };
})`;

test('deflation is 1 when empty, 0 from 30% full, and linear between', async ({ browser }) => {
  const { context, pg, errors } = await openGame(browser, 390, 844);
  await pg.mouse.click(195, 400); await pg.waitForTimeout(300);
  const d = await pg.evaluate(`import('/src/render/bladder.js').then(({ deflation }) =>
    [0, 0.15, 0.3, 0.6, 1].map(deflation))`);
  expect(d[0]).toBe(1);
  expect(d[1]).toBeCloseTo(0.5, 5);
  expect(d[2]).toBe(0);
  expect(d[3]).toBe(0);
  expect(d[4]).toBe(0);
  expect(errors).toEqual([]);
  await context.close();
});

test('an empty bladder is a pancake: dome collapsed, bottom kept, skin spread', async ({ browser }) => {
  const { context, pg, errors } = await openGame(browser, 390, 844);
  await pg.mouse.click(195, 400); await pg.waitForTimeout(300);
  const empty = await pg.evaluate(PEAR(0));
  expect(empty.defl).toBe(1);
  expect(empty.top, 'the dome has collapsed to just below the centre line').toBeGreaterThan(0);
  expect(empty.top).toBeLessThan(30);
  expect(empty.bottom, 'the bottom stays put, so the legs keep their anchor').toBeCloseTo(90, 0);
  expect(empty.right, 'the slack skin spreads sideways').toBeCloseTo(118, 0);

  const part = await pg.evaluate(PEAR(0.15));
  expect(part.defl).toBeCloseTo(0.5, 5);
  expect(part.top, 'halfway: the dome is halfway back up').toBeLessThan(-40);
  expect(part.top).toBeGreaterThan(-90);

  const full = await pg.evaluate(PEAR(0.6));
  expect(full.defl).toBe(0);
  expect(full.top, 'a held bladder is the old pear again').toBeCloseTo(-115, 0);
  expect(errors).toEqual([]);
  await context.close();
});
