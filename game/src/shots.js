// Screenshot scenes behind ?shot=start|grid|play|end (shots.json lists them).
// Each scene plays the real rules forward from a fresh race for a fixed number
// of fixed-timestep steps with the autopilot driving, so the frame is what a
// short race really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { updateHUD, updateLightsDOM } from './hud.js';
import { resetRace, startRace, stepPhysics } from './physics.js';
import { render } from './render.js';
import { ROOT, S, SEED_PARAM } from './state.js';

export function runShot(scene) {
  const seed = SEED_PARAM ? parseInt(SEED_PARAM, 10) : 4242;
  const stepN = (n) => { for (let i = 0; i < n; i++) stepPhysics(STEP, true); };
  if (scene === 'start' || scene === 'menu') {
    resetRace(seed);
    S.mode = 'menu';
    stepN(150);
  } else if (scene === 'grid') {
    startRace(seed);
    let guard = 0;
    while (S.lights < 5 && guard++ < 600) stepPhysics(STEP, true);
    stepN(12);
  } else if (scene === 'play' || scene === 'race') {
    startRace(seed);
    let guard = 0;
    while (S.mode !== 'results' && S.raceTime < 11.5 && guard++ < 60 * 120) stepPhysics(STEP, true);
  } else if (scene === 'end' || scene === 'finish') {
    startRace(seed);
    let guard = 0;
    while (S.mode !== 'results' && guard++ < 60 * 300) stepPhysics(STEP, true);
    stepN(110);
  } else {
    resetRace(seed);
    S.mode = 'menu';
    stepN(60);
  }
  render();
  updateHUD();
  updateLightsDOM();
  ROOT.__ready = true;
  document.title = document.title + ' [READY]';
  // keep repainting the frozen frame so a late resize or compositor pass
  // can never leave a blank canvas in the screenshot
  const shotFrame = () => { render(); updateHUD(); requestAnimationFrame(shotFrame); };
  requestAnimationFrame(shotFrame);
}
