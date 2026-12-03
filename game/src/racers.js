// The 15 AI opponents: grid placement, standings, and driving behaviour.
// Each opponent follows a racing line (positioning for upcoming curves),
// brakes for bends according to skill, avoids and overtakes slower cars,
// and is rubber-banded gently so the pack keeps racing. VEX, the rival
// gridded just ahead of the player, is banded harder to stay a nemesis.
import { ACCEL, BRAKING, CAR_W, MAX_SPEED, PLAYER_GRID_SLOT, PLAYER_W, RACE_LAPS, RACER_COUNT, SEG_LEN } from './config.js';
import { clamp, percentRemaining, rand, rng, wrapDist } from './random.js';
import { sprites } from './sprites.js';
import { S, currentLap, world } from './state.js';
import { curveAhead, findSegment } from './track.js';

export const OPP_NAMES = ['VEX', 'MIRA', 'KAIRO', 'JUNO', 'OTTO', 'PIXL', 'RHEA', 'DANTE', 'SORA', 'BLAZE', 'NOVA', 'KOBALT', 'IRIS', 'FENN', 'ORCA'];

export function gridSlotDist(slot) {
  const row = Math.floor(slot / 2), col = slot % 2;
  return -row * SEG_LEN * 2.2 - col * SEG_LEN * 0.35;
}
export function gridSlotOffset(slot) { return slot % 2 ? 0.42 : -0.42; }

export function buildGrid() {
  for (const seg of world.segments) seg.cars.length = 0;
  world.opponents = [];
  const slots = [];
  for (let s = 0; s < RACER_COUNT; s++) if (s !== PLAYER_GRID_SLOT) slots.push(s);
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = slots[i]; slots[i] = slots[j]; slots[j] = t;
  }
  const rivalSlot = PLAYER_GRID_SLOT - 1;
  const ri = slots.indexOf(rivalSlot);
  if (ri >= 0) { slots.splice(ri, 1); slots.unshift(rivalSlot); }
  for (let i = 0; i < OPP_NAMES.length; i++) {
    const slot = slots[i];
    const isRival = OPP_NAMES[i] === 'VEX';
    const frontBias = 1 - slot / RACER_COUNT; // front of the grid tends to be quicker
    const skill = isRival ? 0.945 : clamp(0.74 + frontBias * 0.16 + rand(-0.02, 0.05), 0.72, 0.965);
    const opp = {
      name: OPP_NAMES[i],
      isRival,
      slot,
      sprite: sprites.cars.length ? sprites.cars[i % sprites.cars.length] : null,
      skill,
      aggression: isRival ? 0.9 : rand(0.25, 0.85),
      laneBias: rand(-0.18, 0.18),
      phase: rand(0, 6.28),
      totalDist: gridSlotDist(slot),
      z: 0, offset: gridSlotOffset(slot), speed: 0, percent: 0,
      finished: false, finishTime: 0,
      overtakeTimer: 0, overtakeSide: 1
    };
    opp.z = wrapDist(opp.totalDist, world.trackLength);
    opp.percent = percentRemaining(opp.z, SEG_LEN);
    world.opponents.push(opp);
    findSegment(opp.z).cars.push(opp);
  }
}

/** Race order: finished racers first (by finish time), then by race distance. */
export function standings() {
  const list = [{ isPlayer: true, name: 'YOU', totalDist: S.totalDist, finished: S.finished, finishTime: S.finishTime }];
  for (const o of world.opponents) list.push({ isPlayer: false, name: o.name, totalDist: o.totalDist, finished: o.finished, finishTime: o.finishTime, opp: o });
  list.sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalDist - a.totalDist;
  });
  return list;
}

export function playerRank() {
  const list = standings();
  for (let i = 0; i < list.length; i++) if (list[i].isPlayer) return i + 1;
  return RACER_COUNT;
}

/** Target speed for a driver of the given skill: bends cost speed, skill pays less. */
export function racerDesiredSpeed(skill, z, totalDist, isRival) {
  const ahead = curveAhead(z, 2, 10);
  const skillNorm = clamp((skill - 0.7) / 0.3, 0, 1);
  const curveFactor = 1 - clamp(ahead.maxAbs / 6, 0, 1) * (0.30 - 0.16 * skillNorm);
  let desired = MAX_SPEED * skill * curveFactor;
  const gap = totalDist - S.totalDist;
  let band = 1 - clamp(gap / world.trackLength, -0.5, 0.5) * 0.10;
  if (isRival) band = 1 - clamp(gap / world.trackLength, -0.25, 0.25) * 0.16;
  desired *= band;
  desired *= 1 + Math.max(0, currentLap() - 1) * 0.012; // gentle pace-up per lap
  return Math.min(desired, MAX_SPEED * 0.985);
}

function racerTargetOffset(opp) {
  const ahead = curveAhead(opp.z, 5, 9);
  const target = clamp(ahead.avg * 0.115, -0.62, 0.62) + opp.laneBias + Math.sin(S.time * 0.6 + opp.phase) * 0.07;
  return clamp(target, -0.85, 0.85);
}

function updateOpponent(opp, dt) {
  const oldSeg = findSegment(opp.z);
  let desired = racerDesiredSpeed(opp.skill, opp.z, opp.totalDist, opp.isRival);
  let target = racerTargetOffset(opp);

  const consider = (otherDist, otherOffset, otherSpeed) => {
    const gapSegs = (otherDist - opp.totalDist) / SEG_LEN;
    if (gapSegs > 0 && gapSegs < 3.2 && Math.abs(otherOffset - opp.offset) < 0.62) {
      if (otherSpeed < opp.speed * 0.92 && opp.overtakeTimer <= 0) {
        opp.overtakeTimer = 0.9;
        opp.overtakeSide = opp.offset < otherOffset ? -1 : 1;
        if (otherOffset + opp.overtakeSide * 0.6 > 0.85 || otherOffset + opp.overtakeSide * 0.6 < -0.85) opp.overtakeSide *= -1;
      }
      if (opp.overtakeTimer > 0) {
        target = clamp(otherOffset + opp.overtakeSide * 0.62, -0.85, 0.85);
      } else {
        target = clamp(otherOffset + (opp.offset < otherOffset ? -0.62 : 0.62), -0.85, 0.85);
        desired = Math.min(desired, otherSpeed * 0.99);
      }
    }
  };
  for (const other of world.opponents) {
    if (other !== opp) consider(other.totalDist, other.offset, other.speed);
  }
  consider(S.totalDist, S.playerX, S.speed);
  opp.overtakeTimer -= dt;

  const steerRate = 0.55 + opp.aggression * 0.55;
  opp.offset += clamp(target - opp.offset, -steerRate * dt, steerRate * dt);
  opp.offset = clamp(opp.offset, -0.88, 0.88);
  if (desired > opp.speed) opp.speed += ACCEL * 0.85 * dt;
  else opp.speed += BRAKING * 0.85 * dt;
  opp.speed = clamp(opp.speed, 0, MAX_SPEED * 0.99);

  opp.totalDist += opp.speed * dt;
  opp.z = wrapDist(opp.totalDist, world.trackLength);
  opp.percent = percentRemaining(opp.z, SEG_LEN);
  const newSeg = findSegment(opp.z);
  if (newSeg !== oldSeg) {
    const i = oldSeg.cars.indexOf(opp);
    if (i >= 0) oldSeg.cars.splice(i, 1);
    newSeg.cars.push(opp);
  }
  if (!opp.finished && opp.totalDist >= RACE_LAPS * world.trackLength) {
    opp.finished = true;
    opp.finishTime = S.raceTime;
  }
}

export function updateOpponents(dt) {
  for (const opp of world.opponents) updateOpponent(opp, dt);
}
