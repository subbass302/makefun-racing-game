// DOM heads-up display and screens: position/gap, lap counter and clocks,
// speedometer, centre messages, the start-light gantry lights, and the
// menu / results / pause overlays. Canvas drawing lives in render.js.
import { MAX_SPEED, RACER_COUNT, RACE_LAPS, TOP_KMH } from './config.js';
import { fmtTime, wrapDist } from './random.js';
import { standings } from './racers.js';
import { HAS_DOM, S, bestStore, bestText, currentLap, world } from './state.js';

export const els = {};
function el(id) { return HAS_DOM ? document.getElementById(id) : null; }

export function collectEls() {
  for (const id of ['pos-val', 'gap-val', 'lap-val', 'laptime-val', 'bestlap-val', 'time-val', 'score-val',
    'speed-val', 'lastlap-val', 'over-val', 'speed-fill', 'lap-fill', 'center-msg', 'lights',
    'menu', 'results', 'paused', 'newbest', 'res-head', 'res-sub', 'res-time', 'res-bestlap', 'res-over',
    'res-top', 'res-score', 'res-best', 'menu-best', 'mute-btn', 'start-btn', 'restart-btn', 'menu-btn',
    'resume-btn', 'pause-restart-btn', 'pause-menu-btn', 'btn-left', 'btn-right', 'btn-gas', 'btn-brake']) {
    els[id] = el(id);
  }
}

const hudCache = {};
export function setText(id, value) {
  if (hudCache[id] === value) return;
  hudCache[id] = value;
  const e = els[id];
  if (e) e.textContent = value;
}

function gapText() {
  const list = standings();
  let idx = -1;
  for (let i = 0; i < list.length; i++) if (list[i].isPlayer) idx = i;
  if (idx < 0) return '—';
  const parts = [];
  const spd = Math.max(S.speed, MAX_SPEED * 0.25);
  if (idx > 0) {
    const ahead = list[idx - 1];
    parts.push('▲ ' + ahead.name + ' +' + ((ahead.totalDist - S.totalDist) / spd).toFixed(1) + 's');
  }
  if (idx < list.length - 1) {
    const behind = list[idx + 1];
    parts.push('▼ ' + behind.name + ' -' + ((S.totalDist - behind.totalDist) / spd).toFixed(1) + 's');
  }
  return parts.join('  ') || '—';
}

export function updateHUD() {
  if (!HAS_DOM) return;
  const kmh = Math.round(S.speed / MAX_SPEED * TOP_KMH);
  setText('pos-val', S.rank + '/' + RACER_COUNT);
  if (els['pos-val']) els['pos-val'].classList.toggle('podium', S.rank <= 3 && S.mode !== 'menu');
  setText('gap-val', (S.mode === 'racing' || S.mode === 'results') ? gapText() : '—');
  setText('lap-val', currentLap() + '/' + RACE_LAPS);
  const lapNow = S.lapIndex >= 0 ? S.raceTime - S.lapStartTime : 0;
  setText('laptime-val', fmtTime(lapNow));
  setText('bestlap-val', isFinite(S.bestLap) ? fmtTime(S.bestLap) : '—');
  setText('time-val', fmtTime(S.raceTime));
  setText('score-val', String(S.score));
  setText('speed-val', String(kmh));
  setText('lastlap-val', S.lastLap ? fmtTime(S.lastLap) : '—');
  setText('over-val', String(S.overtakes));
  if (els['speed-fill']) els['speed-fill'].style.width = (S.speed / MAX_SPEED * 100).toFixed(1) + '%';
  if (els['lap-fill']) els['lap-fill'].style.width = (wrapDist(S.totalDist, world.trackLength) / world.trackLength * 100).toFixed(1) + '%';
}

let msgTimer = 0;
export function showMessage(text, dur) {
  if (!els['center-msg']) return;
  els['center-msg'].textContent = text;
  els['center-msg'].classList.add('show');
  msgTimer = dur || 1.4;
}
export function updateMessage(dt) {
  if (msgTimer > 0) {
    msgTimer -= dt;
    if (msgTimer <= 0 && els['center-msg']) els['center-msg'].classList.remove('show');
  }
}

export function updateLightsDOM() {
  if (!els['lights']) return;
  els['lights'].classList.toggle('show', S.mode === 'countdown');
  const lights = els['lights'].children;
  for (let i = 0; i < lights.length; i++) lights[i].classList.toggle('on', i < S.lights);
}

export function showOverlay(id) {
  for (const oid of ['menu', 'results', 'paused']) {
    if (els[oid]) els[oid].classList.toggle('hidden', oid !== id);
  }
}

export function showResults() {
  if (!HAS_DOM) return;
  const podium = S.finalRank <= 3;
  if (els['res-head']) {
    els['res-head'].textContent = 'P' + S.finalRank + (podium ? ' — PODIUM!' : '');
    els['res-head'].classList.toggle('podium', podium);
  }
  setText('res-sub', podium ? 'PODIUM FINISH — YOU WIN!' : (S.finalRank <= 8 ? 'SOLID FINISH — PODIUM NEXT TIME' : 'OUT OF THE POINTS — RUN IT BACK'));
  setText('res-time', fmtTime(S.finishTime));
  setText('res-bestlap', isFinite(S.bestLap) ? fmtTime(S.bestLap) : '—');
  setText('res-over', String(S.overtakes));
  setText('res-top', Math.round(S.topSpeed / MAX_SPEED * TOP_KMH) + ' km/h');
  setText('res-score', String(S.score));
  setText('res-best', bestText());
  if (els['newbest']) els['newbest'].style.display = S.newBest ? 'block' : 'none';
  showOverlay('results');
}

export function refreshMenuBest() { setText('menu-best', bestText()); }
export function refreshMuteLabel(muted) {
  if (els['mute-btn']) els['mute-btn'].textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
}
export function storedBest() { return bestStore.best; }
