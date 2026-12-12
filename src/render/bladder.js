// The bladder's outline: a pear that bulges with fill, squeeze, stretch, tilt, slosh and pokes.
import { st } from '../sim/state.js';
import { TUNING } from '../config/tuning.js';
import { tautness, contractionPull, contractionGape } from '../sim/geometry.js';

export function drawSmoothPath(ctx, points) {
  ctx.beginPath();
  let mid = { x: (points[points.length-1].x + points[0].x)/2, y: (points[points.length-1].y + points[0].y)/2 };
  ctx.moveTo(mid.x, mid.y);
  for (let i = 0; i < points.length; i++) {
    let p1 = points[i], p2 = points[(i + 1) % points.length];
    mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    ctx.quadraticCurveTo(p1.x, p1.y, mid.x, mid.y);
  }
  ctx.closePath();
}

// How squeezed the waist is: 0 at rest, 1 at the hardest squeeze, below zero while it rebounds
export function squeezeAmount() { return Math.max(-0.6, Math.min(1, (st.squeeze.tension + st.squeeze.wobble) / TUNING.squeezeMax)); }

// The water-balloon look: with little inside there is nothing to hold the shape up, so the top dome collapses
// toward a flat pancake (to topSquash of its height) and the slack skin spreads sideways. The bottom of the
// outline stays put, so the legs and the sphincter keep their anchor. 0 from DEFL.from fullness up (a held
// shape), 1 when empty. Drawing only — the sim and the pointer tests keep using the round bladderGeom radius,
// and the fluid surface measures itself between the outline's own top and bottom (scene.js), so the liquid
// still sits inside the deflated skin.
const DEFL = { from: 0.3, topSquash: 0.35, spread: 0.18 };
export function deflation(fillPerc) { return Math.max(0, Math.min(1, 1 - fillPerc / DEFL.from)); }

export function getPearPoints(cx, cy, baseR, t, fillPerc) {
  const points = [];
  const defl = deflation(fillPerc);
  for(let i=0; i<64; i++) {
    const th = (i / 64) * Math.PI * 2, ex = Math.cos(th), ey = Math.sin(th);
    let r = baseR;

    if (ey < 0) r += Math.abs(ey) * baseR * 0.15; 
    if (ey > 0) r -= ey * baseR * 0.1; 

    if (fillPerc > 0.3) {
       const lobe = (fillPerc - 0.3) * 1.5;
       r += Math.pow(Math.abs(ex), 3) * baseR * 0.25 * lobe;
       if (ey > 0) r += ey * baseR * 0.1 * lobe;
    }

    // Squeeze: a rubber band around the waist. The sides are pulled in at mid height, and the top and bottom
    // bulge to make room. On release the wobble swings the same shape the other way (sq below zero).
    const sq = squeezeAmount();
    r -= baseR * 0.4 * sq * Math.exp(-(ey * ey) / 0.16);
    r += baseR * 0.2 * sq * ey * ey;

    // an urge wave: before a spike, the whole bladder swells and sinks in quick throbs; as a minigame runs,
    // downward contraction waves tighten inward as if trying to push liquid out
    r += baseR * TUNING.urgeThrob * st.urge * (1 - st.contraction) * Math.pow(Math.sin(t * 9), 2);
    r -= baseR * contractionPull(ey);
    // the straining wall shivers in ripples while contracting; they ride the wave phase (sim/step.js),
    // so they get faster along with the waves as the minigame nears its end
    if (st.contraction > 0) {
      r += baseR * TUNING.contractionWobbleAmp * st.contraction
        * Math.sin(th * TUNING.contractionWobbleLobes + st.contractionPhase * Math.PI * 2 * TUNING.contractionWobbleCycles);
    }

    // "Wishing to void" (the owner's sketch): once the minigame's contraction takes hold, the bottom pinches
    // into a narrow neck and a ROUND balloon of liquid inflates past it, like a balloon being given air.
    // Introduced once and kept until the minigame ends (sim/geometry.js contractionGape); the shiver above
    // makes it wobble.
    const flare = contractionGape();
    if (flare > 0.02 && st.isClosed && !st.failureEvent) {
      let bd = Math.abs(th - Math.PI / 2);
      if (bd > Math.PI) bd = Math.PI * 2 - bd;
      // a semicircular profile in angle, so the bulge reads as a round balloon, not an elongated teardrop
      const bw = TUNING.contractionBulbWidth;
      if (bd < bw) r += flare * baseR * TUNING.contractionBulbLen * Math.sqrt(1 - (bd * bd) / (bw * bw));
      const nd = bd - TUNING.contractionNeckAt, nw = TUNING.contractionNeckWidth;
      r -= flare * baseR * TUNING.contractionNeckPinch * Math.exp(-(nd * nd) / (2 * nw * nw));
    }

    const stretch = Math.max(st.drag.dist, st.viscoelasticCreep * 3);
    if (stretch > 0.1) {
      let diff = th - st.drag.angle;
      while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
      r += stretch * 0.8 * Math.exp(-(diff * diff) / 0.15); 
    }

    r += Math.cos(th) * st.gravity.x * baseR * 0.25 * fillPerc;
    let wobble = Math.sin(th * 4 + t * 5) * 0.02 * baseR + Math.sin(th * 2 + st.slosh.val * 3) * 0.06 * baseR; 
    r += wobble * ((fillPerc > 0.5 ? 1 : 0.5) + Math.abs(st.slosh.vel) * 0.2) * (1 - tautness() * TUNING.tautWobbleCut); // taut: it barely wobbles

    if (st.pokeTimer > 0) {
       let pDiff = th - (Math.PI/2); 
       while (pDiff > Math.PI) pDiff -= Math.PI * 2; while (pDiff < -Math.PI) pDiff += Math.PI * 2;
       r -= (st.pokeTimer * baseR * 0.15) * Math.exp(-(pDiff * pDiff) / 0.1);
    }
    r = Math.max(baseR * 0.25, r);
    let px = cx + Math.cos(th) * r, py = cy + Math.sin(th) * r;
    if (defl > 0) {
      // Deflated: the dome collapses toward the bottom (which stays put, so the legs keep their anchor) and
      // the slack skin spreads sideways — a water balloon with nothing in it.
      const bottom = cy + baseR * 0.9;
      py = bottom + (py - bottom) * (DEFL.topSquash + (1 - DEFL.topSquash) * (1 - defl));
      px = cx + (px - cx) * (1 + defl * DEFL.spread);
    }
    points.push({ x: px, y: py });
  }
  return points;
}
