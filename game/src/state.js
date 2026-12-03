// Shared game state: the canvas view, the track/opponent world, the player's
// race state, input keys, the persistent best result and screen-space particles.
// Modules mutate these objects in place; nothing here touches the DOM at load.
import { RACE_LAPS } from './config.js';
import { choice, rand } from './random.js';

export const HAS_DOM = typeof document !== 'undefined';
export const ROOT = typeof window !== 'undefined' ? window : globalThis;
const PARAMS = (HAS_DOM && typeof URLSearchParams !== 'undefined')
  ? new URLSearchParams(window.location.search)
  : { get: () => null };

/** Screenshot scene requested via ?shot=start|grid|play|end (or the older ?demo= names), else null. */
export const SHOT = PARAMS.get('shot') || PARAMS.get('demo');
export const SEED_PARAM = PARAMS.get('seed');

export const view = { canvas: null, ctx: null, width: 1280, height: 720 };
export const world = { segments: [], trackLength: 0, opponents: [] };

export const S = {
  mode: 'menu',           // menu | countdown | racing | paused | results
  modeBeforePause: 'racing',
  position: 0,            // camera position along the track, wrapped
  playerX: 0,             // lateral offset in road units (road surface is [-1, 1])
  speed: 0, steerVel: 0,
  totalDist: 0,           // continuous race distance of the player's nose (grid slots start negative)
  lapIndex: -1, lapStartTime: 0, lapTimes: [], bestLap: Infinity, lastLap: 0,
  raceTime: 0, finished: false, finishTime: 0, finalRank: 0,
  rank: 16, prevRank: 16, overtakes: 0,
  score: 0, topSpeed: 0,
  shake: 0, hitCooldown: 0,
  lights: 0, lightTimer: 0, lightsHolding: false,
  skyOff: 0, hillOff: 0, treeOff: 0, cloudOff: 0,
  time: 0, paletteIndex: 0, newBest: false, seed: 4242,
  playerScreen: { x: 640, y: 600, w: 300, h: 200 }
};

export const keys = { left: false, right: false, up: false, down: false };

export function currentLap() {
  const lap = S.lapIndex + 1;
  return lap < 1 ? 1 : lap > RACE_LAPS ? RACE_LAPS : lap;
}

/* ---------------- persistent best result ---------------- */
export const bestStore = { best: { position: 0, time: 0, score: 0 } }; // position 0 = no result yet

export function loadBest() {
  try {
    const raw = localStorage.getItem('turbo-sunset-gp-best');
    if (raw) { const p = JSON.parse(raw); if (p && typeof p.position === 'number') bestStore.best = p; }
  } catch (e) { /* storage unavailable (sandboxed frame): play without persistence */ }
  return bestStore.best;
}
export function saveBest() {
  try { localStorage.setItem('turbo-sunset-gp-best', JSON.stringify(bestStore.best)); } catch (e) { /* ignore */ }
}
export function bestText() {
  const b = bestStore.best;
  return b.position > 0 ? 'P' + b.position + ' · ' + b.time.toFixed(1) + 's' : '—';
}

/* ---------------- particles (sparks, dust, confetti) ---------------- */
export const particles = [];

export function spawnParticles(kind, x, y, n) {
  for (let i = 0; i < n && particles.length < 240; i++) {
    if (kind === 'sparks') {
      const a = rand(-2.6, -0.5), sp = rand(120, 420);
      particles.push({ kind, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, maxLife: rand(0.25, 0.55), size: rand(1.5, 3), color: choice(['#ffd23f', '#ffb347', '#fff3b0', '#ff7a3d']) });
    } else if (kind === 'dust') {
      particles.push({ kind, x: x + rand(-26, 26), y: y + rand(-4, 4), vx: rand(-30, 30), vy: rand(-70, -25), life: 0, maxLife: rand(0.4, 0.9), size: rand(4, 10), color: 'rgba(196,170,130,' });
    } else if (kind === 'confetti') {
      particles.push({ kind, x: rand(0, view.width), y: rand(-40, -5), vx: rand(-40, 40), vy: rand(60, 160), life: 0, maxLife: rand(2.2, 3.6), size: rand(5, 9), color: choice(['#ffd23f', '#ff512f', '#37e08b', '#4db8ff', '#e879f9']), angle: rand(0, 6.28), spin: rand(-4, 4) });
    }
  }
}

export function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) { particles.splice(i, 1); continue; }
    if (p.kind === 'sparks') p.vy += 900 * dt;
    if (p.kind === 'confetti') { p.angle += p.spin * dt; p.vx += Math.sin(S.time * 3 + p.angle) * 22 * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
}
