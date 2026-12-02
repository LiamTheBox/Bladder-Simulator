// Urge waves: st.urge builds over the last seconds before a spike, peaks during the minigame and passes.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.js';

async function started(browser) {
  const game = await openGame(browser, 390, 844);
  const { pg } = game;
  await pg.mouse.click(195, 300); await pg.waitForTimeout(300);
  await pg.evaluate('st.pendingFluid=0; st.minigame.cooldown=999');
  return { ...game, ev: (js) => pg.evaluate(js), wait: (ms) => pg.waitForTimeout(ms) };
}

test('the wave rises before a spike, shows in the ring, peaks in the minigame and passes after it', async ({ browser }) => {
  const { context, pg, errors, ev, wait } = await started(browser);
  const ring = () => ev("Number(document.getElementById('urge-ring').style.getPropertyValue('--urge'))");
  await ev('st.volume=56; st.isClosed=true; st.stamina=100'); await wait(300);
  expect(await ev('st.urge'), 'calm while the next spike is far off').toBe(0);
  expect(await ring()).toBe(0);

  await ev('st.minigame.cooldown=3'); await wait(1000); // 56% is just above where spikes begin: the countdown runs at about normal speed
  const rising = await ev('st.urge');
  expect(rising, 'a quarter of the way in at 3 s, about half at 2 s').toBeGreaterThan(0.35);
  expect(rising).toBeLessThan(0.7);
  expect(await ring(), 'the ring follows').toBeCloseTo(rising, 1);
  expect(await ev('st.minigame.active')).toBe(false);

  await expect.poll(() => ev('st.minigame.active'), { timeout: 4000 }).toBe(true);
  expect(await ev('st.urge'), 'at the top when the minigame starts').toBe(1);
  await ev('st.stamina=100; endMinigame(true)');
  await wait(1500);
  expect(await ev('st.urge'), 'it passes').toBeLessThan(0.2);
  await wait(2500);
  expect(await ev('st.urge')).toBe(0);
  expect(errors).toEqual([]);
  await context.close();
});

test('waves come sooner in a fuller bladder, and a rising wave makes holding cost more', async ({ browser }) => {
  const { context, errors, ev, wait } = await started(browser);
  const countedDown = async (volume) => {
    await ev(`st.volume=${volume}; st.isClosed=true; st.stamina=100; st.minigame.cooldown=500`); await wait(1000);
    return 500 - await ev('st.minigame.cooldown');
  };
  const low = await countedDown(56), high = await countedDown(100);
  expect(low).toBeGreaterThan(0.8); expect(low).toBeLessThan(1.3);
  expect(high / low, 'twice as fast when full').toBeGreaterThan(1.7);

  // the same fullness for one second: calm, then with a wave half risen
  const lost = async (cooldown) => {
    await ev(`st.volume=80; st.isClosed=true; st.stamina=100; st.minigame.cooldown=${cooldown}; st.dev.noSpikes=false`); await wait(100);
    const before = await ev('st.stamina'); await wait(800);
    return before - await ev('st.stamina');
  };
  const calm = await lost(500);
  await ev('TUNING.urgeHurry=0'); // hold the countdown's pace still, so the wave's height is known
  const wave = await lost(3);     // 3 s to 2 s left of a 4 s build: the wave is a quarter to a half up
  expect(wave / calm).toBeGreaterThan(1.2);
  expect(wave / calm).toBeLessThan(1.7);
  expect(errors).toEqual([]);
  await context.close();
});

test('no wave where no spike can come: below the spike level, unlocked, switched off, or in a story', async ({ browser }) => {
  const { context, errors, ev, wait } = await started(browser);
  for (const [why, setup] of [
    ['under 55% full', 'st.volume=52; st.isClosed=true'],
    ['unlocked', 'st.volume=90; st.isClosed=false'],
    ['spikes switched off (developer)', 'st.volume=90; st.isClosed=true; st.dev.noSpikes=true'],
    ['story mode', 'st.volume=90; st.isClosed=true; st.dev.noSpikes=false; st.storyMode=true'],
  ]) {
    await ev(`st.stamina=100; st.urge=0; ${setup}; st.minigame.cooldown=1.5`); await wait(500);
    expect(await ev('st.urge'), why).toBe(0);
    await ev('st.isClosed=true; st.volume=20'); await wait(100);
  }
  expect(errors).toEqual([]);
  await context.close();
});

test('the developer panel can bring a wave on to watch it build', async ({ browser }) => {
  const { context, pg, errors, ev, wait } = await started(browser);
  await ev('st.volume=20');
  await pg.locator('#btn-dev').dispatchEvent('pointerdown');
  await pg.locator('[data-dev="spike"]').click();
  expect(await ev('[st.volume, st.minigame.cooldown]')).toEqual([75, 4]);
  await wait(1500);
  expect(await ev('st.urge')).toBeGreaterThan(0.3);
  await expect.poll(() => ev('st.minigame.active'), { timeout: 4000 }).toBe(true);
  expect(errors).toEqual([]);
  await context.close();
});

test('during a minigame the bladder contracts in waves and relaxes back to its original size after it ends', async ({ browser }) => {
  const { context, errors, ev, wait } = await started(browser);
  await ev('st.volume=70; st.isClosed=true; st.stamina=100; st.urge=0; st.contraction=0');
  // The contraction wave runs on st.contractionPhase (it speeds up as the minigame nears its end), so the
  // measurement pins the phase to catch the wave at a chosen spot on its way down
  const measureWidth = (phase) => ev(`import('/src/render/bladder.js').then(({ getPearPoints }) => {
    const keepVal = st.slosh.val; st.slosh.val = 0;
    st.contractionPhase = ${phase};
    const p = getPearPoints(0, 0, 100, 0, 0.7);
    st.slosh.val = keepVal;
    return { width: p[0].x - p[32].x, height: p[16].y - p[48].y, off: Math.hypot(p[8].x, p[8].y) };
  })`);
  const rest = await measureWidth(0);

  await ev("startMinigame({ id: 'mash', difficulty: 2, duration: 8 })");
  await wait(800);
  const earlyC = await ev('st.contraction');
  expect(earlyC, 'contraction starts building during the minigame').toBeGreaterThan(0.08);
  await wait(1600);
  const laterC = await ev('st.contraction');
  expect(laterC, 'keeps contracting further as the minigame continues').toBeGreaterThan(earlyC + 0.15);

  const contracted = await measureWidth(0.45);
  expect(contracted.width, 'bladder shrinks inward horizontally').toBeLessThan(rest.width - 10);
  expect(contracted.height, 'bladder shrinks inward vertically').toBeLessThan(rest.height - 10);

  // At a fixed contraction level, different times in a wave cycle produce different waist widths as the wave sweeps down
  const wTop = await measureWidth(0.05);
  const wMid = await measureWidth(0.45);
  expect(wMid.width, 'downward contraction wave squeezes the waist tighter as it passes the middle').toBeLessThan(wTop.width - 2);

  // The straining wall shivers in ripples: same phase and contraction, only the wobble amplitude differs.
  // The phase is chosen so the ripple's sine peaks at the sample point (th = pi/4), read from TUNING rather
  // than hardcoded, so the test survives retuning of the wobble speed.
  const shiver = await ev(`import('/src/render/bladder.js').then(({ getPearPoints }) => {
    const keepC = st.contraction, keepAmp = TUNING.contractionWobbleAmp, keepPhase = st.contractionPhase;
    let phase = -0.375 / TUNING.contractionWobbleCycles;   // sin(th*lobes + phase*2pi*cycles) = 1 at th = pi/4
    while (phase < 0) phase += 1 / TUNING.contractionWobbleCycles;
    st.contraction = 0.6; st.contractionPhase = phase;
    const radiusAt = (amp) => { TUNING.contractionWobbleAmp = amp; const p = getPearPoints(0, 0, 100, 0, 0.7); return Math.hypot(p[8].x, p[8].y); };
    const shiverPx = radiusAt(keepAmp) - radiusAt(0);
    TUNING.contractionWobbleAmp = keepAmp; st.contraction = keepC; st.contractionPhase = keepPhase;
    return shiverPx;
  })`);
  expect(shiver, 'the straining wall shivers in ripples while contracting').toBeGreaterThan(0.8);

  // The "wishing to void" balloon is introduced once and stays: it inflates as the contraction builds, does
  // not pulse with the waves, and deflates with the relaxation after the game ends
  const gape = await ev(`import('/src/sim/geometry.js').then(({ contractionGape }) => {
    const keepC = st.contraction, keepA = st.minigame.active;
    st.contraction = 0.1; const inflating = contractionGape();        // still on its way up
    st.contraction = 1; const full = contractionGape();               // fully out
    st.minigame.active = false; const relaxed = contractionGape();    // follows the easing contraction
    st.minigame.active = keepA; st.contraction = keepC;
    return { inflating, full, relaxed };
  })`);
  expect(gape.inflating, 'inflates as the contraction builds').toBeGreaterThan(0);
  expect(gape.inflating, 'not yet full while the contraction is weak').toBeLessThan(0.5);
  expect(gape.full, 'fully inflated at full contraction, and it stays (no per-wave pulse)').toBe(1);
  expect(gape.relaxed, 'after the game it deflates with the relaxing contraction').toBe(1);

  // The outline follows: the bottom pinches into a neck and a round balloon of liquid hangs past it
  const hang = await ev(`import('/src/render/bladder.js').then(({ getPearPoints }) => {
    const keepC = st.contraction, keepP = st.contractionPhase, keepBulb = TUNING.contractionBulbLen;
    st.contraction = 1; st.contractionPhase = 0.935;
    const tipWith = getPearPoints(0, 0, 100, 0, 0.7)[16].y;
    TUNING.contractionBulbLen = 0;
    const tipWithout = getPearPoints(0, 0, 100, 0, 0.7)[16].y;
    TUNING.contractionBulbLen = keepBulb; st.contraction = keepC; st.contractionPhase = keepP;
    return tipWith - tipWithout;
  })`);
  expect(hang, 'a round balloon of liquid hangs past the neck').toBeGreaterThan(15);

  await ev('endMinigame(true)');
  await wait(800);
  const relaxingC = await ev('st.contraction');
  expect(relaxingC, 'relaxes smoothly after the minigame ends').toBeLessThan(laterC);
  await expect.poll(() => ev('st.contraction'), { timeout: 4000 }).toBe(0);
  const after = await measureWidth(0);
  expect(after.width).toBeCloseTo(rest.width, 5);
  expect(after.height).toBeCloseTo(rest.height, 5);
  expect(errors).toEqual([]);
  await context.close();
});

test('the contraction waves (and the wall shiver with them) speed up as the minigame nears its end', async ({ browser }) => {
  const { context, errors, ev, wait } = await started(browser);
  await ev('st.volume=70; st.isClosed=true; st.stamina=100; st.dev.holdStamina=true; st.contractionPhase=0');
  await ev("startMinigame({ id: 'mash', difficulty: 1, duration: 10 })");
  await wait(200);
  const earlyA = await ev('st.contractionPhase'); await wait(500);
  const earlyRate = (await ev('st.contractionPhase')) - earlyA;
  await ev('st.minigame.timer=0.7');
  const lateA = await ev('st.contractionPhase'); await wait(400);
  const lateRate = (await ev('st.contractionPhase')) - lateA;
  expect(earlyRate, 'waves run at the starting rate early in the game').toBeGreaterThan(0.4);
  expect(lateRate, 'and clearly faster near the end').toBeGreaterThan(earlyRate * 1.4);
  await ev('endMinigame(false, true)');
  expect(errors).toEqual([]);
  await context.close();
});
