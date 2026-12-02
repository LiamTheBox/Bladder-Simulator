import { st } from '../sim/state.js';
import { TUNING } from '../config/tuning.js';
import { contractionPull, contractionGape } from '../sim/geometry.js';

export function drawPottyDanceLegs(ctx, cx, cy, baseR, t = 0) {
  ctx.save();
  const isClosed = st.isClosed;
  const sy = cy + baseR * (1.0 - contractionPull(1));
  const legLen = baseR * 0.6;

  // Floor shadow while the body is in the air (hops, marching, tap steps)
  const lift = -st.body.y;
  if (lift > 1.5) {
    const floorY = (cy - st.body.y) + baseR + legLen * 0.95;
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.28, (lift / (baseR * 0.1)) * 0.28)})`;
    ctx.beginPath();
    ctx.ellipse(cx - st.body.x, floorY, baseR * (0.55 - Math.min(0.15, lift / baseR)), baseR * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineCap = 'round'; ctx.strokeStyle = '#831843'; ctx.fillStyle = '#ec4899';
  const drawTubeLeg = (ang, offsetX, bendY) => {
      ctx.beginPath();
      const startX = cx + offsetX * baseR, endX = startX + Math.cos(ang) * legLen, endY = sy + Math.sin(ang) * legLen + bendY;
      ctx.moveTo(startX, sy); ctx.quadraticCurveTo(startX, sy + legLen*0.4, endX, endY);
      ctx.lineWidth = Math.max(6, baseR * 0.08); ctx.strokeStyle = '#831843'; ctx.stroke();
      ctx.lineWidth = Math.max(3, baseR * 0.04); ctx.strokeStyle = '#fbcfe8'; ctx.stroke();
  };

  if (st.legs.xl > 0) { drawTubeLeg(st.legs.ar, st.legs.xr, st.legs.br); drawTubeLeg(st.legs.al, st.legs.xl, st.legs.bl); }
  else { drawTubeLeg(st.legs.al, st.legs.xl, st.legs.bl); drawTubeLeg(st.legs.ar, st.legs.xr, st.legs.br); }

  // The sphincter shows when it is open, and smaller when a hard squeeze is forcing liquid past it. While the
  // minigame's "wishing to void" balloon is out (introduced once as the contraction builds, kept until the game
  // ends), it flutters partway open, trembling, at the balloon's tip: the needy look of a bladder that can
  // barely hold (sim/geometry.js contractionGape).
  const flare = (isClosed && !st.failureEvent && st.volume > 0) ? contractionGape() : 0;
  const gape = TUNING.contractionGapeMax * flare;
  const tipY = sy + 5 + flare * TUNING.contractionBulbLen * baseR;
  const open = (!isClosed || st.failureEvent) ? 1 : st.squeeze.forcing ? 0.6 : gape;
  if (open > 0.02) {
    const tremble = gape > 0 ? Math.sin(t * 30) * baseR * 0.01 * gape : 0;
    ctx.beginPath(); ctx.ellipse(cx + tremble, tipY, baseR * 0.15 * open, baseR * 0.08 * open, 0, 0, Math.PI*2);
    ctx.fillStyle = '#4c0519'; ctx.fill();
    // At the peak of a flare a drop swells at the tip — and (just) does not fall
    if (gape > TUNING.contractionGapeMax * 0.7) {
      const k = (gape - TUNING.contractionGapeMax * 0.7) / (TUNING.contractionGapeMax * 0.3);
      ctx.beginPath();
      ctx.ellipse(cx, tipY + baseR * (0.05 + 0.05 * k), baseR * 0.025 * (0.6 + 0.4 * k), baseR * 0.045 * (0.6 + 0.6 * k), 0, 0, Math.PI*2);
      ctx.fillStyle = `rgba(253, 224, 71, ${0.45 + 0.4 * k})`; ctx.fill();
    }
  }
  ctx.restore();
}
