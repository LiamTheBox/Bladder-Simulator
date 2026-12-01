/* --- IDLE LIFE --- */
// Below TUNING.idleBelow fullness, a closed bladder with nothing else going on amuses itself: a yawn, a small
// stretch of its wall, a calm dance move, or a fidgety wiggle. Pure state changes plus an idleAction event
// (sim/events.js), so audio / tests can listen. Called from the game loop in main.js, like updateDance().
import { TUNING as T } from '../config/tuning.js';
import { st } from './state.js';
import { emit } from './events.js';

const ACTIONS = ['yawn', 'stretch', 'dance', 'wiggle'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Anything that means the bladder is busy (or being played with): no idling, and an action in progress stops
function busy() {
  return st.storyMode || st.minigame.active || st.failureEvent || st.isVoiding || !st.isClosed
    || st.drag.active || st.squeeze.active || st.pokeTimer > 0 || st.soothe.timer > 0
    || st.pendingFluid > 0 || st.volume / 100 >= T.idleBelow;
}

function stopAction() {
  if (st.idle.action === 'dance') st.dance.calm = 0;
  st.idle.action = null; st.idle.actionTimer = 0;
}

function startAction(type) {
  st.idle.action = type;
  if (type === 'yawn') {
    st.idle.actionTimer = T.idleYawnSec;
    st.faceState = { e: 'happy_closed', m: 'small_o' }; st.faceTimer = T.idleYawnSec;
  } else if (type === 'stretch') {
    // a small self-stretch: the wall bulges out (viscoelasticCreep, the same knob a real stretch uses)
    // at a random spot and relaxes back on its own within about a second (TUNING.creepRelaxRate)
    st.idle.actionTimer = T.idleStretchSec;
    st.drag.angle = Math.random() * Math.PI * 2;
    st.viscoelasticCreep = T.idleStretchCreep;
    st.faceState = { e: 'happy_closed', m: 'wavy' }; st.faceTimer = T.idleStretchSec;
  } else if (type === 'dance') {
    // updateDance() keeps a calm move going while st.dance.calm runs (urgency 0: only sway / shift)
    st.idle.actionTimer = T.idleCalmDanceSec;
    st.dance.beat = null; st.dance.timer = 0; st.dance.calm = T.idleCalmDanceSec;
  } else if (type === 'wiggle') {
    st.idle.actionTimer = 0.4;
    st.slosh.vel += (Math.random() > 0.5 ? 1 : -1) * T.idleWiggleSlosh;
  }
  emit('idleAction', { type });
}

export function updateIdle(dt) {
  if (busy()) { stopAction(); st.idle.timer = T.idleEveryMin + Math.random() * T.idleEverySpread; return; }

  if (st.idle.actionTimer > 0) {
    st.idle.actionTimer -= dt;
    if (st.idle.actionTimer <= 0) stopAction();
  }

  st.idle.timer -= dt;
  if (st.idle.timer <= 0 && st.idle.action === null) {
    st.idle.timer = T.idleEveryMin + Math.random() * T.idleEverySpread;
    startAction(pick(ACTIONS));
  }
}
