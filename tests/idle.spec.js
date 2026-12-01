// Idle life: below 30% fullness, a closed bladder with nothing to do amuses itself — a yawn, a small stretch
// of its wall, a calm dance move, or a fidgety wiggle (sim/idle.js, announced as idleAction events).
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.js';

async function started(browser) {
  const game = await openGame(browser, 390, 844);
  const { pg } = game;
  await pg.mouse.click(195, 400); await pg.waitForTimeout(300);
  await pg.evaluate('st.pendingFluid=0; st.minigame.cooldown=999; st.dev.noSpikes=true; st.dev.holdStamina=true; st.volume=20; window.__idle=[]; onSimEvent("idleAction", (a) => window.__idle.push(a.type))');
  return { ...game, ev: (js) => pg.evaluate(js), wait: (ms) => pg.waitForTimeout(ms) };
}

// Hurry the idle timer along and cut a running action short, so the random actions come around quickly
const nudge = 'st.idle.timer=0.05; if (st.idle.actionTimer > 0.05) st.idle.actionTimer=0.05';

test('a calm, nearly empty bladder amuses itself on its own', async ({ browser }) => {
  const { context, ev, wait, errors } = await started(browser);
  for (let i = 0; i < 30 && (await ev('window.__idle.length')) < 4; i++) { await ev(nudge); await wait(150); }
  const seen = await ev('window.__idle');
  expect(seen.length, 'idle actions happen without any touching').toBeGreaterThanOrEqual(4);
  for (const type of seen) expect(['yawn', 'stretch', 'dance', 'wiggle'], `unknown idle action ${type}`).toContain(type);
  expect(errors).toEqual([]);
  await context.close();
});

test('an idle dance keeps a calm move going, and a stretch bulges the wall', async ({ browser }) => {
  const { context, ev, wait, errors } = await started(browser);
  for (let i = 0; i < 40 && !(await ev("window.__idle.includes('dance') && window.__idle.includes('stretch')")); i++) {
    const before = await ev('window.__idle.length');
    await ev(nudge); await wait(150);
    const fresh = await ev(`window.__idle.slice(${before})`);
    if (fresh.includes('dance')) {
      expect(await ev('st.dance.calm'), 'the calm dance runs for a while').toBeGreaterThan(1);
      expect(['sway', 'shift'], 'only the calm moves at this fullness').toContain(await ev('st.dance.id'));
    }
    if (fresh.includes('stretch')) {
      expect(await ev('st.viscoelasticCreep'), 'the wall bulges out and relaxes on its own').toBeGreaterThan(1);
    }
  }
  expect(await ev("window.__idle.includes('dance')"), 'a dance came around').toBe(true);
  expect(await ev("window.__idle.includes('stretch')"), 'a stretch came around').toBe(true);
  expect(errors).toEqual([]);
  await context.close();
});

test('no idle life while full, digesting, or busy with a minigame', async ({ browser }) => {
  const { context, ev, wait, errors } = await started(browser);
  const seen = () => ev('window.__idle.length');

  await ev('st.volume=60; st.idle.timer=0.05'); await wait(350);
  expect(await seen(), 'too full to amuse itself').toBe(0);

  await ev('st.volume=20; st.pendingFluid=10; st.idle.timer=0.05'); await wait(350);
  expect(await seen(), 'busy digesting a drink').toBe(0);

  await ev('st.pendingFluid=0; st.volume=20');
  // practice: a normal game at 20% fullness would be cancelled at once by the spike rules (below 50%)
  await ev("startMinigame({ id: 'mash', duration: 30, practice: true }); st.idle.timer=0.05"); await wait(350);
  expect(await seen(), 'busy with a minigame').toBe(0);
  await ev('endMinigame(false, true)');

  expect(errors).toEqual([]);
  await context.close();
});
