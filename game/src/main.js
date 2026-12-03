// TURBO SUNSET GP — a pseudo-3D segmented-road GP racer.
// Entry point: builds the track and sprites, wires input, runs the
// fixed-timestep game loop (or a deterministic screenshot scene), and
// exposes window.__game for automated checks.
import { STEP } from './config.js';
import { toggleMute, updateAudio } from './audio.js';
import { collectEls, refreshMenuBest, refreshMuteLabel, updateHUD } from './hud.js';
import { bindInput } from './input.js';
import { resetRace, startRace, stepPhysics, toMenu, togglePause } from './physics.js';
import { playerRank, standings } from './racers.js';
import { exponentialFog, increase, overlap, percentRemaining, reseed } from './random.js';
import { project, render } from './render.js';
import { runShot } from './shots.js';
import { initSprites } from './sprites.js';
import { HAS_DOM, ROOT, S, SEED_PARAM, SHOT, keys, loadBest, view, world } from './state.js';
import { buildTrack, curveAhead, findSegment } from './track.js';
import { driveAI } from './physics.js';

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth, h = window.innerHeight;
  if (w === view.width && h === view.height && view.canvas.width === Math.round(w * dpr)) return; // avoid clearing the canvas
  view.width = w;
  view.height = h;
  view.canvas.width = Math.round(w * dpr);
  view.canvas.height = Math.round(h * dpr);
  view.canvas.style.width = w + 'px';
  view.canvas.style.height = h + 'px';
  view.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (SHOT) render();
}

let lastT = 0, accumulator = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (!lastT) lastT = t;
  let dt = (t - lastT) / 1000;
  lastT = t;
  dt = Math.min(dt, 0.1);
  accumulator += dt;
  let steps = 0;
  while (accumulator >= STEP && steps < 5) {
    stepPhysics(STEP, false);
    accumulator -= STEP;
    steps++;
  }
  if (steps === 5) accumulator = 0; // drop backlog after long stalls
  render();
  updateHUD();
  updateAudio();
}

function init() {
  view.canvas = document.getElementById('game');
  view.ctx = view.canvas.getContext('2d');
  collectEls();
  loadBest();
  buildTrack();
  initSprites();
  if (SEED_PARAM) S.seed = parseInt(SEED_PARAM, 10) || 4242;
  resetRace();
  S.mode = 'menu';
  refreshMenuBest();
  bindInput({
    startRace: () => startRace(),
    toMenu,
    togglePause,
    toggleMute: () => refreshMuteLabel(toggleMute())
  });
  resize();
  window.addEventListener('resize', resize);
  if (SHOT) runShot(SHOT);
  else requestAnimationFrame(frame);
}
if (HAS_DOM) init();

/* test hooks (used by the node logic tests and browser gate checks; harmless in play) */
ROOT.__game = {
  S, keys,
  buildTrack, findSegment, resetRace, startRace, stepPhysics, project, standings, playerRank, driveAI, curveAhead,
  overlap, increase, percentRemaining, exponentialFog, reseed,
  segments: () => world.segments,
  opponents: () => world.opponents,
  trackLength: () => world.trackLength,
  constants: { STEP }
};
