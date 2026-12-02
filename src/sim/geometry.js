// Bladder placement and size. Every pointer test, the particle spawner and the renderer share this one function.
import { TUNING } from '../config/tuning.js';
import { st } from './state.js';

// sim/ never touches the DOM, so whoever owns the play area tells it how to measure it.
let measure = () => ({ W: 0, H: 0 });
export function setPlayAreaSize(fn) { measure = fn; }
export function playAreaSize() { return measure(); }

export function bladderGeom(fill = st.volume / 100) {
  const { W, H } = measure();
  // In a story on a phone the play area is a short strip above the text: the bladder is drawn smaller and
  // higher so its legs and bubble still fit. Beside the text (wide screens) the area is tall and it is not needed.
  const strip = st.storyMode && H < W;
  const m = Math.min(W, strip ? H * TUNING.storyBodyShare : H);
  return { W, H, cx: W / 2 + st.body.x, cy: H * (strip ? TUNING.storyBodyCy : TUNING.bodyCy) + st.body.y, Rr: m * TUNING.minR + m * (TUNING.maxR - TUNING.minR) * fill };
}

// How taut the bladder is: 0 up to TUNING.tautFrom % full, 1 when full. Rules (stiffness, stretch, squeeze) and the
// drawing (wobble, thinning skin) both read it.
export function tautness(volume = st.volume) { return Math.max(0, Math.min(1, (volume - TUNING.tautFrom) / (100 - TUNING.tautFrom))); }

// How far the bladder wall is pulled inward (as a share of baseR) at vertical position ey (-1 top .. 1 bottom)
// during a minigame's contraction waves: sustained squeeze + top pressing down + downward peristaltic wave.
// The wave runs on st.contractionPhase, which sim/step.js advances faster as the minigame nears its end.
export function contractionPull(ey) {
  const c = st.contraction;
  if (c <= 0) return 0;
  const phase = ((st.contractionPhase % 1) + 1) % 1;
  const env = Math.pow(Math.sin(phase * Math.PI), 0.7);
  const waveY = -1.15 + phase * 2.3;
  const band = Math.exp(-((ey - waveY) * (ey - waveY)) / 0.28);
  const topPress = ey < 0 ? TUNING.contractionTopPress * (-ey) : 0;
  return (TUNING.contractionShrink + topPress) * c + TUNING.contractionWaveAmp * Math.sqrt(c) * env * band;
}

// The "wishing to void" flare (0..1): the round balloon at the outlet inflates ONCE, as the minigame's
// contraction builds to TUNING.contractionGapeFrom, and then stays inflated until the minigame ends — no
// repeating pulse with the waves (the owner's request). Afterwards it deflates with the relaxing contraction.
export function contractionGape() {
  const c = st.contraction;
  if (c <= 0) return 0;
  return st.minigame.active ? Math.min(1, c / TUNING.contractionGapeFrom) : c;
}
