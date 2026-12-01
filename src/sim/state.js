// The one mutable game state object. sim/ owns the rules that change it; render/, audio/, ui/ and minigames/
// read it (and a few of them write the parts they drive: input sets drag/squeeze/soothe, speech sets its timers).
import { TUNING } from '../config/tuning.js';

function initialState() {
  return {
  volume: TUNING.startVolume, pendingFluid: 0,
  drinks: [],          // drinks on their way in: { amount, left, age, tau } (sim/actions.js queueDrink)
  relaxedTimer: 0,
  fizz: 0,             // seconds of bubbles left from a fizzy drink (drawn rising through the liquid)
  strain: 0,           // seconds of holding not yet recovered from: recovery is slower while it lasts     // seconds a relaxing drink (beer) still makes holding harder
  isClosed: true, isSpeedingUp: false, isVoiding: false,
  stamina: 100, failureEvent: false,
  prevVolume: TUNING.startVolume, prevStamina: 100, // last frame's values, for the thresholdCrossed event
  flowRate: null, // percent per second while a minigame lets the bladder go at its own pace (null = nobody does)
  storyMode: false, // story mode drives fullness itself: no stamina drain, random spikes or idle chatter
  staminaDraining: false, // true while holding costs stamina; the HUD brightens the stamina bar from this
  // Minigame State
  minigame: {
      freezeBody: false, // the running game wants the bladder to hold still
      practice: false,   // a try-out from Settings: not cancelled by the spike rules, no stamina at stake
      wave: 0,           // Steady the slosh
      active: false, type: '', timer: 0, duration: 5, cooldown: TUNING.spikeFirstCooldown,
      clicks: 0, req: TUNING.mash.tapsByDifficulty[TUNING.simSpikeDifficulty - 1], // Mash
      phase: 'inhale', phaseTimer: 0, score: 0, holdingRing: false, // Breathe
      leaks: [] // Leaks
  },
  particles: [], sweatDrops: [],
  pokeTimer: 0, heartTimer: 0, faceTimer: 0, voiceCooldown: 0,
  faceState: { e: 'open', m: 'neutral' }, blinkTimer: 2.0,
  mood: { id: null, timer: 0, annoy: 0 }, // a lasting feeling that picks the faces (sim/mood.js, config/moods.js)
  dance: { id: 'sway', timer: 0, beat: null, calm: 0 }, body: { x: 0, y: 0 }, bubbleTimer: 0,
  idle: { timer: TUNING.idleEveryMin + TUNING.idleEverySpread, action: null, actionTimer: 0 }, // idle life below TUNING.idleBelow (sim/idle.js)
  legs: { al: Math.PI * 0.65, ar: Math.PI * 0.35, bl: 0, br: 0, xl: -0.15, xr: 0.15 },
  drag: { active: false, angle: 0, dist: 0, targetDist: 0, vel: 0, peakDist: 0 },
  soothe: { active: false, lastX: 0, lastY: 0, acc: 0, timer: 0 },
  squeeze: { active: false, tension: 0, wheelTimer: 0, initialDist: 0, spoke: false, peak: 0, wobble: 0, wobbleVel: 0, squirtTimer: 0, forcing: false, heldHard: 0 },
  flow: 0, // how strongly liquid is leaving right now, 0 (shut) to 1 (a full stream); see TUNING.streamCurve
  urge: 0, // the current urge wave, 0 (calm) to 1 (a spike is here); see TUNING.urgeBuildSec
  contraction: 0, // how tightly the bladder is contracting during a minigame, 0 (rest) to 1 (full squeeze)
  contractionPhase: 0, // accumulated contraction-wave cycles (sim/step.js): speeds up as a minigame nears its end
  dev: { holdStamina: false, noSpikes: false, endlessRun: false }, // developer-mode switches (sim/actions.js setDevSwitch)
  slosh: { val: 0, vel: 0 }, gravity: { x: 0, targetX: 0 },
  viscoelasticCreep: 0,
  desperateTimer: TUNING.desperateFirstSec, beggingTimer: TUNING.beggingFirstSec, lastBand: 0, voidBtnDisabled: false
  };
}

export const st = initialState();

// Back to the opening state, in place: every module keeps its reference to the same object
export function resetState() { Object.assign(st, initialState()); }
