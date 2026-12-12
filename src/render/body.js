// The optional body layer: a cartoon adult woman's lower torso drawn over the bladder at the player's chosen
// opacity, so the bladder still shows through. The belly wraps around the bladder and grows with the fill, so
// the bladder always fits inside it; the panties share the torso's exact hip curves, so they sit worn on the
// body instead of floating over it; the legs are long skin sleeves along the same quadratic curves as the tube
// legs (render/legs.js), so every potty-dance move — crosses, marches, knocks, hops — carries the body. Hops
// and sways come free because bladderGeom() folds st.body into cx/cy; the lean follows the liquid's tilt; a
// squeeze narrows the waist; an urge wave makes it tremble. Art only: reads st, changes nothing.
import { st } from '../sim/state.js';
import { settings } from '../config/settings.js';
import { contractionPull } from '../sim/geometry.js';
import { squeezeAmount } from './bladder.js';

// Point on a leg's quadratic curve (the same shape as drawTubeLeg, at any length), s = 0 hip .. 1 foot
function legPoint(sx, sy, ang, bend, legLen, s) {
  const ex = sx + Math.cos(ang) * legLen, ey = sy + Math.sin(ang) * legLen + bend;
  const cyq = sy + legLen * 0.4;
  const u = 1 - s;
  return { x: u * u * sx + 2 * u * s * sx + s * s * ex, y: u * u * sy + 2 * u * s * cyq + s * s * ey };
}

// A tapered capsule (rounded at both ends) from (x0,y0) to (x1,y1), r0 wide at the start, r1 at the end
function capsulePath(ctx, x0, y0, x1, y1, r0, r1) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath();
  ctx.arc(x0, y0, r0, a + Math.PI / 2, a + Math.PI * 1.5);
  ctx.arc(x1, y1, r1, a + Math.PI * 1.5, a + Math.PI / 2);
  ctx.closePath();
}

export function drawBodyLayer(ctx, cx, cy, baseR, t = 0) {
  const alpha = Math.max(0.2, Math.min(1, settings.bodyLayerOpacity / 100));
  const sq = Math.max(0, squeezeAmount());
  const fill = Math.max(0, Math.min(1, st.volume / 100));
  const tilt = st.gravity.x * 0.06 + Math.sin(t * 2.5) * 0.01;   // leans with the sloshing liquid
  const tremble = st.urge > 0 ? Math.sin(t * 26) * baseR * 0.008 * st.urge : 0;

  // Body space: x, y in units of baseR around the bladder's centre, y down. The waist pinches with a
  // squeeze (strongest at hip height) and the lean grows with depth, like the fluid's tilt.
  const X = (x, y) => cx + tremble + x * baseR * (1 - sq * 0.15 * Math.exp(-((y - 0.35) * (y - 0.35)) / 0.25)) + tilt * y * baseR;
  const Y = (y) => cy + y * baseR;

  // The torso's silhouette anchors. The belly is always wider than the bladder it holds (the pear reaches
  // ~1.26R at a full fill) and its top follows the dome up as the bladder rounds out; when empty both come
  // down with the pancake.
  const topY = -(0.35 + 0.85 * fill);
  const bw = 1.05 + 0.35 * fill;                                 // belly half-width at its widest
  const HIP = 1.22, LEGX = 0.55, CROTCH = 1.08;                  // hip flare, leg opening, crotch

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const skinOutline = Math.max(2, baseR * 0.025);
  const skin = () => { ctx.fillStyle = '#fbcfe8'; ctx.fill(); ctx.lineWidth = skinOutline; ctx.strokeStyle = '#831843'; ctx.stroke(); };

  // --- Legs: long skin sleeves along each dancing leg's curve — thigh, then calf to the foot ---
  const sy = cy + baseR * (1 - contractionPull(1));              // the legs' hip anchor (render/legs.js)
  const legLen = baseR * 1.15;                                   // nearly twice the bladder's stubby legs
  for (const [off, ang, bend] of [[st.legs.xl, st.legs.al, st.legs.bl], [st.legs.xr, st.legs.ar, st.legs.br]]) {
    const hx = cx + off * baseR, b = bend * 1.6;                 // the foot lifts carry over, amplified
    const knee = legPoint(hx, sy, ang, b, legLen, 0.5);
    const foot = legPoint(hx, sy, ang, b, legLen, 1.0);
    capsulePath(ctx, hx, sy - baseR * 0.05, knee.x, knee.y, baseR * 0.2, baseR * 0.125);
    skin();
    capsulePath(ctx, knee.x, knee.y, foot.x, foot.y, baseR * 0.125, baseR * 0.075);
    skin();
  }

  // --- Torso: the belly over the bladder, waist above, hips, crotch ---
  ctx.beginPath();
  ctx.moveTo(X(-0.75, topY), Y(topY));
  ctx.bezierCurveTo(X(-0.95, topY + 0.35), Y(topY + 0.35), X(-bw, -0.15), Y(-0.15), X(-bw, 0.15), Y(0.15));   // the belly swells out
  ctx.bezierCurveTo(X(-bw - 0.06, 0.38), Y(0.38), X(-HIP, 0.42), Y(0.42), X(-HIP, 0.62), Y(0.62));           // waist into the hip
  ctx.bezierCurveTo(X(-HIP, 0.85), Y(0.85), X(-LEGX - 0.35, 0.98), Y(0.98), X(-LEGX, 1.0), Y(1.0));           // down to the leg opening
  ctx.quadraticCurveTo(X(-0.25, 1.12), Y(1.12), X(0, CROTCH), Y(CROTCH));                                     // across the crotch
  ctx.quadraticCurveTo(X(0.25, 1.12), Y(1.12), X(LEGX, 1.0), Y(1.0));                                        // mirrored right side
  ctx.bezierCurveTo(X(LEGX + 0.35, 0.98), Y(0.98), X(HIP, 0.85), Y(0.85), X(HIP, 0.62), Y(0.62));
  ctx.bezierCurveTo(X(HIP, 0.42), Y(0.42), X(bw + 0.06, 0.38), Y(0.38), X(bw, 0.15), Y(0.15));
  ctx.bezierCurveTo(X(bw, -0.15), Y(-0.15), X(0.95, topY + 0.35), Y(topY + 0.35), X(0.75, topY), Y(topY));
  ctx.quadraticCurveTo(X(0, topY - 0.1), Y(topY - 0.1), X(-0.75, topY), Y(topY));                            // the top arcs up
  ctx.closePath();
  skin();

  // --- Panties: the same waist-to-hip curves as the torso, so the fabric sits on the body's own edge,
  //     cut up into the thighs and closed with a U-shaped waistband across the belly ---
  ctx.beginPath();
  ctx.moveTo(X(-bw, 0.15), Y(0.15));
  ctx.bezierCurveTo(X(-bw - 0.06, 0.38), Y(0.38), X(-HIP, 0.42), Y(0.42), X(-HIP, 0.62), Y(0.62));
  ctx.bezierCurveTo(X(-HIP, 0.85), Y(0.85), X(-LEGX - 0.35, 0.98), Y(0.98), X(-LEGX, 1.0), Y(1.0));
  ctx.quadraticCurveTo(X(-0.3, 1.1), Y(1.1), X(0, 1.04), Y(1.04));                                           // the leg opening, to the crotch
  ctx.quadraticCurveTo(X(0.3, 1.1), Y(1.1), X(LEGX, 1.0), Y(1.0));                                           // mirrored right side
  ctx.bezierCurveTo(X(LEGX + 0.35, 0.98), Y(0.98), X(HIP, 0.85), Y(0.85), X(HIP, 0.62), Y(0.62));
  ctx.bezierCurveTo(X(HIP, 0.42), Y(0.42), X(bw + 0.06, 0.38), Y(0.38), X(bw, 0.15), Y(0.15));
  ctx.quadraticCurveTo(X(0, 0.3), Y(0.3), X(-bw, 0.15), Y(0.15));                                            // the waistband dips at the front
  ctx.closePath();
  ctx.fillStyle = '#ddd6fe'; ctx.fill();
  ctx.lineWidth = skinOutline; ctx.strokeStyle = '#7c3aed'; ctx.stroke();

  // Waistband trim, along the same dip
  ctx.beginPath();
  ctx.moveTo(X(-bw, 0.15), Y(0.15));
  ctx.quadraticCurveTo(X(0, 0.3), Y(0.3), X(bw, 0.15), Y(0.15));
  ctx.lineWidth = Math.max(3, baseR * 0.06); ctx.strokeStyle = '#c4b5fd'; ctx.stroke();

  // The little bow at the centre of the waistband
  const bx = X(0, 0.225), by = Y(0.225), b = baseR * 0.05;
  ctx.fillStyle = '#f472b6';
  ctx.beginPath(); ctx.ellipse(bx - b, by, b, b * 0.65, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(bx + b, by, b, b * 0.65, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(bx, by, b * 0.45, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}
