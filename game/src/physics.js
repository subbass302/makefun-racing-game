// Player physics and race flow: steering with weight, acceleration taper,
// centrifugal curve push, off-road drag, collisions with opponents and
// roadside objects, lap timing, the finish, and the mode state machine
// (menu attract -> start lights -> racing -> results).
import { ACCEL, BRAKING, CAR_W, CENTRIFUGAL, DECEL, MAX_SPEED, OFFROAD_DECEL, OFFROAD_LIMIT, PALETTES, PLAYER_GRID_SLOT, PLAYER_W, PLAYER_Z, RACE_LAPS, RACE_TIME_CAP, RACER_COUNT, SEG_LEN } from './config.js';
import { clamp, fmtTime, increase, overlap, rand, reseed, rng, wrapDist } from './random.js';
import { buildGrid, gridSlotDist, gridSlotOffset, playerRank, racerDesiredSpeed, updateOpponents } from './racers.js';
import { applyPalette, spriteWorldW } from './sprites.js';
import { S, bestStore, keys, particles, saveBest, spawnParticles, updateParticles, world } from './state.js';
import { curveAhead, findSegment } from './track.js';
import { initAudio, playBeep, playCheckpoint, playCrash, playFinish, playOvertake } from './audio.js';
import { refreshMenuBest, showMessage, showOverlay, showResults, updateLightsDOM, updateMessage } from './hud.js';

export function resetRace(seed) {
  reseed(seed === undefined ? S.seed : seed);
  buildGrid();
  S.totalDist = gridSlotDist(PLAYER_GRID_SLOT);
  S.position = wrapDist(S.totalDist - PLAYER_Z, world.trackLength);
  S.playerX = gridSlotOffset(PLAYER_GRID_SLOT);
  S.speed = 0; S.steerVel = 0;
  S.lapIndex = -1; S.lapStartTime = 0; S.lapTimes = []; S.bestLap = Infinity; S.lastLap = 0;
  S.raceTime = 0; S.finished = false; S.finishTime = 0; S.finalRank = 0;
  S.overtakes = 0; S.score = 0; S.topSpeed = 0;
  S.shake = 0; S.hitCooldown = 0; S.newBest = false;
  S.time = 0; S.skyOff = 0; S.hillOff = 0; S.treeOff = 0; S.cloudOff = 0;
  keys.left = keys.right = keys.up = keys.down = false;
  S.lights = 0; S.lightTimer = 0.7; S.lightsHolding = false;
  S.paletteIndex = 0;
  S.rank = playerRank(); S.prevRank = S.rank;
  particles.length = 0;
  applyPalette();
  updateLightsDOM();
}

export function startRace(seed) {
  initAudio();
  if (seed !== undefined) S.seed = seed;
  resetRace();
  S.mode = 'countdown';
  updateLightsDOM();
  showOverlay(null);
}

export function toMenu() {
  resetRace();
  S.mode = 'menu';
  refreshMenuBest();
  updateLightsDOM();
  showOverlay('menu');
}

export function togglePause() {
  if (S.mode === 'racing' || S.mode === 'countdown') {
    S.modeBeforePause = S.mode;
    S.mode = 'paused';
    showOverlay('paused');
  } else if (S.mode === 'paused') {
    S.mode = S.modeBeforePause || 'racing';
    showOverlay(null);
  }
  updateLightsDOM();
}

function checkOpponentCollisions(playerSegment) {
  const total = world.segments.length;
  const segsToCheck = [
    world.segments[(playerSegment.index + total - 1) % total],
    playerSegment,
    world.segments[(playerSegment.index + 1) % total]
  ];
  for (const seg of segsToCheck) {
    for (const opp of seg.cars) {
      const rel = opp.totalDist - S.totalDist;
      if (Math.abs(rel) > SEG_LEN * 1.2) continue;
      if (!overlap(S.playerX, PLAYER_W, opp.offset, CAR_W, 0.8)) continue;
      if (rel >= -50 && S.speed > opp.speed && S.hitCooldown <= 0) {
        // player runs into an opponent ahead: both lose speed, sparks fly
        S.speed = Math.min(S.speed, opp.speed * 0.9);
        opp.speed *= 0.94;
        opp.offset = clamp(opp.offset + (opp.offset < S.playerX ? -0.1 : 0.1), -0.88, 0.88);
        S.playerX += (S.playerX < opp.offset ? -0.1 : 0.1);
        S.shake = 0.9;
        S.hitCooldown = 0.5;
        spawnParticles('sparks', S.playerScreen.x, S.playerScreen.y + S.playerScreen.h * 0.3, 14);
        playCrash();
      } else if (rel <= 50 && opp.speed > S.speed && S.hitCooldown <= 0) {
        // opponent nudges the player from behind
        opp.speed = S.speed * 0.97;
        S.shake = Math.max(S.shake, 0.35);
        S.hitCooldown = 0.4;
        spawnParticles('sparks', S.playerScreen.x, S.playerScreen.y + S.playerScreen.h * 0.55, 7);
        playCrash();
      }
    }
  }
}

function checkSpriteCollisions(playerSegment) {
  for (const spr of playerSegment.sprites) {
    if (spr.type === 'gantry') {
      for (const post of [-1.18, 1.18]) {
        if (overlap(S.playerX, PLAYER_W, post, 0.18, 0.8) && S.hitCooldown <= 0 && S.speed > MAX_SPEED * 0.08) {
          S.speed *= 0.3; S.shake = 1.4; S.hitCooldown = 0.8; playCrash();
        }
      }
      continue;
    }
    const sprW = spriteWorldW(spr.type) / 2000;
    if (overlap(S.playerX, PLAYER_W, spr.offset, sprW, 0.7)) {
      if (S.hitCooldown <= 0 && S.speed > MAX_SPEED * 0.08) {
        S.speed *= 0.3;
        S.shake = 1.4;
        S.hitCooldown = 0.8;
        spawnParticles('dust', S.playerScreen.x, S.playerScreen.y + S.playerScreen.h * 0.8, 10);
        playCrash();
      }
    }
  }
}

function updateOffsets(startPos) {
  let d = S.position - startPos;
  if (d < -world.trackLength / 2) d += world.trackLength;
  const seg = findSegment(S.position + PLAYER_Z);
  const k = d / SEG_LEN;
  S.skyOff = increase(S.skyOff, 0.0016 * seg.curve * k, 1);
  S.hillOff = increase(S.hillOff, 0.0032 * seg.curve * k, 1);
  S.treeOff = increase(S.treeOff, 0.0052 * seg.curve * k, 1);
}

function onLineCrossing(newIndex) {
  if (newIndex === 0) {
    S.lapStartTime = S.raceTime; // lap 1 timing starts at the line
    return;
  }
  const lapTime = S.raceTime - S.lapStartTime;
  S.lapTimes.push(lapTime);
  S.lastLap = lapTime;
  if (lapTime < S.bestLap) S.bestLap = lapTime;
  S.lapStartTime = S.raceTime;
  if (newIndex >= RACE_LAPS) { finishRace(); return; }
  S.paletteIndex = newIndex % PALETTES.length;
  applyPalette();
  if (newIndex === RACE_LAPS - 1) showMessage('FINAL LAP!', 1.8);
  else showMessage('LAP ' + (newIndex + 1) + ' · ' + fmtTime(lapTime), 1.8);
  playCheckpoint();
}

function computeScore() {
  const posPoints = Math.max(0, (RACER_COUNT + 1 - (S.finalRank || playerRank())) * 400);
  return Math.floor(S.totalDist / 20) + S.overtakes * 150 + posPoints;
}

function finishRace() {
  S.finished = true;
  S.finishTime = S.raceTime;
  S.finalRank = playerRank();
  S.mode = 'results';
  S.score = computeScore();
  const best = bestStore.best;
  const isBest = best.position === 0 || S.finalRank < best.position || (S.finalRank === best.position && S.finishTime < best.time);
  if (isBest) {
    bestStore.best = { position: S.finalRank, time: Math.round(S.finishTime * 10) / 10, score: S.score };
    S.newBest = true;
    saveBest();
  }
  if (S.finalRank <= 3) spawnParticles('confetti', 0, 0, 90);
  showResults();
  playFinish(S.finalRank <= 3);
}

/** Shared car motion: steering feel, throttle/brake, off-road drag. Returns nothing; moves S. */
function driveCar(dt, playerSegment) {
  const speedPercent = S.speed / MAX_SPEED;
  const steerTarget = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  S.steerVel += (steerTarget - S.steerVel) * Math.min(1, dt * 9);
  const dx = dt * 2.3 * Math.max(speedPercent, 0.12) * (1.12 - speedPercent * 0.4);
  S.playerX += S.steerVel * dx;
  S.playerX -= dx * speedPercent * playerSegment.curve * CENTRIFUGAL;
  if (keys.down) S.speed += BRAKING * dt; // brake wins over throttle, like a real car
  else if (keys.up) S.speed += ACCEL * (1 - speedPercent * 0.38) * dt;
  else S.speed += DECEL * dt;
  if (Math.abs(S.playerX) > 1 && S.speed > OFFROAD_LIMIT) S.speed += OFFROAD_DECEL * dt;
}

function racePhysics(dt) {
  const playerSegment = findSegment(S.position + PLAYER_Z);
  const startPos = S.position;
  S.raceTime += dt;

  updateOpponents(dt);
  driveCar(dt, playerSegment);

  if (Math.abs(S.playerX) > 1) {
    if (S.speed > MAX_SPEED * 0.2 && rng() < 0.5) {
      spawnParticles('dust', S.playerScreen.x + rand(-30, 30), S.playerScreen.y + S.playerScreen.h * 0.85, 1);
    }
    checkSpriteCollisions(playerSegment);
  }
  checkOpponentCollisions(playerSegment);

  S.playerX = clamp(S.playerX, -2.4, 2.4);
  S.speed = clamp(S.speed, 0, MAX_SPEED);
  const move = dt * S.speed;
  S.totalDist += move;
  S.position = increase(S.position, move, world.trackLength);
  if (S.speed > S.topSpeed) S.topSpeed = S.speed;
  S.score = Math.floor(S.totalDist / 20) + S.overtakes * 150;

  const newLapIndex = Math.floor(S.totalDist / world.trackLength);
  if (newLapIndex > S.lapIndex) {
    S.lapIndex = newLapIndex;
    onLineCrossing(newLapIndex);
    if (S.mode !== 'racing') return; // finished this step
  }
  if (S.raceTime > RACE_TIME_CAP) { finishRace(); return; }

  S.rank = playerRank();
  if (S.rank < S.prevRank) {
    S.overtakes += S.prevRank - S.rank;
    playOvertake();
  }
  S.prevRank = S.rank;

  updateOffsets(startPos);
  S.shake = Math.max(0, S.shake - dt * 2.2);
  S.hitCooldown -= dt;
}

/** Autopilot: sets the virtual keys from the racing line. Used by the menu attract mode and screenshot scenes. */
export function driveAI(dt, skill, cruiseCap) {
  const ahead = curveAhead(S.totalDist, 5, 9);
  let target = clamp(ahead.avg * 0.115, -0.62, 0.62);
  for (const opp of world.opponents) {
    const gap = opp.totalDist - S.totalDist;
    if (gap > 0 && gap < SEG_LEN * 3 && Math.abs(opp.offset - S.playerX) < 0.62) {
      target = clamp(opp.offset + (S.playerX < opp.offset ? -0.62 : 0.62), -0.85, 0.85);
    }
  }
  const desired = Math.min(racerDesiredSpeed(skill, S.totalDist, S.totalDist, false) * 1.02, cruiseCap || MAX_SPEED);
  keys.left = target < S.playerX - 0.04;
  keys.right = target > S.playerX + 0.04;
  keys.down = S.speed > desired * 1.03;
  keys.up = !keys.down;
  void dt;
}

function attractDrive(dt) {
  const startPos = S.position;
  updateOpponents(dt);
  driveAI(dt, 0.85, MAX_SPEED * 0.5);
  driveCar(dt, findSegment(S.position + PLAYER_Z));
  S.playerX = clamp(S.playerX, -1.7, 1.7);
  S.speed = clamp(S.speed, 0, MAX_SPEED);
  const move = dt * S.speed;
  S.totalDist += move;
  S.position = increase(S.position, move, world.trackLength);
  updateOffsets(startPos);
}

export function stepPhysics(dt, autopilot) {
  S.time += dt;
  S.cloudOff += dt * 0.0022;
  updateParticles(dt);
  updateMessage(dt);
  if (S.mode === 'menu') {
    attractDrive(dt);
  } else if (S.mode === 'countdown') {
    S.lightTimer -= dt;
    if (S.lightTimer <= 0) {
      if (S.lights < 5) {
        S.lights++;
        S.lightTimer = 0.55;
        updateLightsDOM();
        playBeep(440, 0.1);
      } else if (!S.lightsHolding) {
        S.lightsHolding = true;
        S.lightTimer = 0.5 + rng() * 0.7;
      } else {
        S.lights = 0;
        S.mode = 'racing';
        updateLightsDOM();
        S.raceTime = 0;
        showMessage('GO!', 0.9);
        playBeep(880, 0.3);
      }
    }
  } else if (S.mode === 'racing') {
    if (autopilot) driveAI(dt, 0.94, MAX_SPEED);
    racePhysics(dt);
  } else if (S.mode === 'results') {
    // victory-lap coast: opponents keep racing, the player cruises
    updateOpponents(dt);
    driveAI(dt, 0.8, MAX_SPEED * 0.45);
    const startPos = S.position;
    driveCar(dt, findSegment(S.position + PLAYER_Z));
    S.playerX = clamp(S.playerX, -1.7, 1.7);
    S.speed += (MAX_SPEED * 0.42 - S.speed) * Math.min(1, dt * 1.2);
    S.speed = clamp(S.speed, 0, MAX_SPEED);
    const move = dt * S.speed;
    S.totalDist += move;
    S.position = increase(S.position, move, world.trackLength);
    updateOffsets(startPos);
    S.shake = Math.max(0, S.shake - dt * 2.2);
    if (S.finalRank <= 3 && rng() < 0.12) spawnParticles('confetti', 0, 0, 2);
  }
  // paused: physics frozen
}
