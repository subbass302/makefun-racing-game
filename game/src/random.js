// Seeded randomness (mulberry32) and small numeric helpers shared by every module.
// All gameplay randomness flows through rng() so a seed fully determines a race,
// which is what makes the screenshot scenes in shots.js reproducible.
let rngState = 1;

export function reseed(n) { rngState = (n >>> 0) || 1; }

export function rng() {
  rngState |= 0; rngState = rngState + 0x6D2B79F5 | 0;
  let t = Math.imul(rngState ^ rngState >>> 15, 1 | rngState);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}

export const rand = (a, b) => a + rng() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const choice = (arr) => arr[Math.floor(rng() * arr.length)];

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** 1D overlap test for two spans centred at x1/x2; percent shrinks both spans (forgiving collisions). */
export function overlap(x1, w1, x2, w2, percent) {
  const p = percent === undefined ? 1 : percent;
  const h1 = w1 * p / 2, h2 = w2 * p / 2;
  return !((x1 + h1) < (x2 - h2) || (x1 - h1) > (x2 + h2));
}

/** start + inc wrapped into [0, max). */
export function increase(start, inc, max) {
  let r = start + inc;
  while (r >= max) r -= max;
  while (r < 0) r += max;
  return r;
}

export function wrapDist(d, max) { const r = d % max; return r < 0 ? r + max : r; }
export function percentRemaining(n, total) { return (n % total) / total; }
export function interpolate(a, b, p) { return a + (b - a) * p; }
export function exponentialFog(d, density) { return 1 - Math.exp(-Math.pow(d * density, 2)); }
export function easeIn(a, b, p) { return a + (b - a) * p * p; }
export function easeInOut(a, b, p) { return a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5); }

/** Seconds -> "m:ss.d" for lap and race clocks. */
export function fmtTime(t) {
  if (!isFinite(t) || t < 0) return '—';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}
