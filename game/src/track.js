// The track: a loop of road segments with curves and gentle hills, built from
// straights, curves, S-curves and rolling hills, dressed with roadside sprites,
// billboards, corner-warning signs and the start/finish gantry.
// Elevation stays gentle (peak ~34 segment-units, max slope ~0.31 per segment)
// so the segmented projection never drops the road out of sight.
import { RUMBLE, SEG_LEN } from './config.js';
import { choice, easeIn, easeInOut, rand, randInt, reseed, rng, wrapDist } from './random.js';
import { BILLBOARD_TEXTS } from './sprites.js';
import { world } from './state.js';

const CURVE = { EASY: 2, MEDIUM: 4, HARD: 6 };

function lastY() {
  const segs = world.segments;
  return segs.length === 0 ? 0 : segs[segs.length - 1].p2.world.y;
}

function addSegment(curve, y) {
  const n = world.segments.length;
  world.segments.push({
    index: n,
    p1: { world: { x: 0, y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y: y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    curve: curve,
    sprites: [], cars: [],
    colorKey: Math.floor(n / RUMBLE) % 2 ? 'dark' : 'light',
    fog: 0, clip: 0, looped: false
  });
}

function addRoad(enter, hold, leave, curve, y) {
  const startY = lastY();
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

const addStraight = (n) => addRoad(n, n, n, 0, 0);
const addCurve = (n, c, h) => addRoad(n, n, n, c, h || 0);
const addHill = (n, h) => addRoad(n, n, n, 0, h);

function addLowRollingHills(n, h) {
  addRoad(n, n, n, 0, h / 2);
  addRoad(n, n, n, 0, -h);
  addRoad(n, n, n, CURVE.EASY, h);
  addRoad(n, n, n, 0, 0);
  addRoad(n, n, n, -CURVE.EASY, h / 2);
  addRoad(n, n, n, 0, 0);
}

function addSCurves(n) {
  addRoad(n, n, n, -CURVE.EASY, 3);
  addRoad(n, n, n, CURVE.MEDIUM, 5);
  addRoad(n, n, n, CURVE.EASY, -3);
  addRoad(n, n, n, -CURVE.EASY, 5);
  addRoad(n, n, n, -CURVE.MEDIUM, -5);
}

function addDownhillToEnd(n) { addRoad(n, n, n, -CURVE.EASY, -lastY() / SEG_LEN); }

export function buildTrack() {
  reseed(777); // track layout + scenery identical for every seed/run
  world.segments = [];
  addStraight(10);                          // start straight (grid exit)
  addCurve(16, CURVE.EASY, 8);
  addLowRollingHills(10, 6);
  addCurve(18, CURVE.MEDIUM, 10);
  addStraight(10);
  addHill(16, 9);
  addCurve(20, -CURVE.MEDIUM, -12);
  addSCurves(10);
  addCurve(16, CURVE.HARD, -10);
  addStraight(14);
  addCurve(16, -CURVE.EASY, 8);
  addCurve(18, -CURVE.HARD, -10);
  addHill(14, -8);
  addCurve(16, CURVE.EASY, -4);
  addCurve(18, CURVE.MEDIUM, 6);
  addLowRollingHills(10, 6);
  addDownhillToEnd(24);
  world.trackLength = world.segments.length * SEG_LEN;
  world.segments[world.segments.length - 1].p2.world.y = 0; // exact lap closure
  for (let i = 0; i < 3 && i < world.segments.length; i++) world.segments[i].colorKey = 'start';
  addRoadside();
}

function addRoadside() {
  const segments = world.segments;
  const total = segments.length;
  segments[1].sprites.push({ type: 'gantry', offset: 0 });
  let bb = 0;
  for (let n = 34; n < total - 10; n += 46) {
    const side = (bb % 2 === 0) ? 1 : -1;
    segments[n].sprites.push({ type: 'billboard', bbIndex: bb % BILLBOARD_TEXTS.length, offset: side * 2.3 });
    bb++;
  }
  const kinds = ['tree', 'tree', 'palm', 'tree', 'palm', 'rock', 'lamp', 'tree'];
  for (let n = 14; n < total - 6; n += randInt(3, 7)) {
    const side = rng() < 0.5 ? -1 : 1;
    segments[n].sprites.push({ type: choice(kinds), offset: side * rand(1.5, 3.4) });
    if (rng() < 0.3) segments[n].sprites.push({ type: choice(kinds), offset: -side * rand(1.6, 3.2) });
  }
  // chevron warning signs on the outside of hard curves
  for (let n = 10; n < total - 4; n++) {
    if (Math.abs(segments[n].curve) >= 4.5 && Math.abs(segments[n - 8].curve) < 1.2) {
      segments[n - 6].sprites.push({ type: 'sign', offset: segments[n].curve > 0 ? -1.7 : 1.7 });
    }
  }
}

export function findSegment(z) {
  return world.segments[Math.floor(wrapDist(z, world.trackLength) / SEG_LEN) % world.segments.length];
}

/** Curve strength ahead of a track distance: worst bend and average bend over a segment window. */
export function curveAhead(z, fromSeg, toSeg) {
  let maxAbs = 0, signedSum = 0, count = 0;
  const base = Math.floor(wrapDist(z, world.trackLength) / SEG_LEN);
  for (let n = fromSeg; n <= toSeg; n++) {
    const c = world.segments[(base + n) % world.segments.length].curve;
    maxAbs = Math.max(maxAbs, Math.abs(c));
    signedSum += c; count++;
  }
  return { maxAbs, avg: count ? signedSum / count : 0 };
}
