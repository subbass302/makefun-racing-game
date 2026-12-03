[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/subbass302/makefun-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/subbass302/makefun-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# TURBO SUNSET GP

A pseudo-3D segmented-road Grand Prix racer in the browser: 16 cars, 3 laps,
one rival to beat. You start **P11** with your nemesis **VEX** gridded right in
front of you. Finish **top 3** for the podium.

Built for the make.fun contest "Make the best racing game".

## How to play

- **↑ / W** accelerate · **↓ / S** brake · **← → / A D** steer
- **Enter** or any driving key starts · **P / Esc** pause · **R** restart · **M** mute
- Touch buttons appear automatically on mobile.
- Hold the throttle through the five start lights (revving is encouraged, the
  car holds until green), then hunt the pack. Curves push the car outward —
  lift or brake for the hard ones (watch for the chevron warning signs).
  Grass and gravel slow you down; roadside objects and other cars cost speed
  and shake the screen.
- The HUD shows live position with gaps to the cars ahead and behind, lap
  counter, current/best/last lap times, race time, overtakes, score, speed,
  and a right-edge strip with every racer's progress around the lap.
- Best result (position, then time) is stored in `localStorage`.

## Features

- **Racing, not traffic-dodging**: 15 AI opponents with names, skill levels
  and personalities. They follow a racing line, brake for bends, avoid and
  overtake slower cars, and pace up slightly each lap. Gentle rubber-banding
  keeps the pack honest; VEX is banded harder so he stays your problem.
- **Full race loop**: start lights with a random hold, lap timing with
  line-crossing detection, final-lap callout, podium win condition, results
  screen with race time / best lap / overtakes / top speed / score, instant
  restart, pause, and a menu attract mode where the car laps the track.
- **Driving feel**: smoothed steering with weight, acceleration taper near
  top speed, brake-over-throttle priority, centrifugal curve push, off-road
  drag, collisions priced by closing speed with sparks and screen shake,
  body lean, brake-light flare and exhaust flames.
- **Track**: a closed loop of ~1,190 segments — straights, easy/medium/hard
  curves, S-curves, low rolling hills and a downhill run to the line, with a
  start/finish gantry, billboards, corner-warning signs, palms, trees, rocks
  and lamps. The sky cycles Day → Golden Hour → Dusk as laps progress.
- **Presentation**: every sprite and parallax layer is drawn programmatically
  on canvas (no image assets); engine sound, start beeps, collision thuds,
  overtake whooshes and finish fanfares are synthesized live with WebAudio.
- **Deterministic**: a seeded RNG drives the grid, AI and scenery; physics
  runs on a fixed 1/60 timestep. `?seed=N` picks a race seed; the screenshot
  scenes (`?shot=start|grid|play|end`) replay fixed races frame-exactly.

## Run it

- Play: `node serve.ts` then open the printed localhost address
  (default port 8080, `--port N` to change). Any static file server pointed
  at `game/` works the same.
- Package for the contest: `node main.ts` copies `game/` and `screenshots/`
  into `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via
  the vendor toolkit in `vendor/makefun-game.ts`.

## Project layout

- `game/index.html` — page, HUD and screens (markup + CSS).
- `game/src/config.js` — tuning constants and sky palettes.
- `game/src/random.js` — seeded RNG and math helpers.
- `game/src/state.js` — shared state, best-result storage, particles.
- `game/src/sprites.js` — programmatic sprite/background painting.
- `game/src/track.js` — track construction and roadside dressing.
- `game/src/racers.js` — grid, standings and AI driving.
- `game/src/physics.js` — player physics, collisions, laps, race flow.
- `game/src/render.js` — segmented-road projection and all canvas drawing.
- `game/src/hud.js` — DOM HUD, messages, lights and result screens.
- `game/src/audio.js` — WebAudio engine note and effects.
- `game/src/input.js` — keyboard (arrows + WASD) and touch controls.
- `game/src/shots.js` — deterministic screenshot scenes.
- `game/src/main.js` — entry point, fixed-timestep loop, test hooks.
- `main.ts` / `serve.ts` — contest packaging and local preview server.
- `screenshots/` — real headless-browser captures (see `shots.json`).

## How it was tested

- **Node logic tests (43 assertions)**: track structure (segment count, exact
  lap closure, max slope), projection helpers, grid order (player P11, VEX
  directly ahead), start-light hold, acceleration/steering/braking/off-road
  behaviour, rear-end collision cost, a full autopilot race to a podium
  finish with 3 timed laps, same-seed determinism (identical rank/time/score
  across runs), clean restart, and a 2-minute mixed-driving NaN soak.
- **Headless Chrome (CDP)**: zero console errors or failed resources; real
  dispatched key events verified Enter → countdown → green (start-light
  panel shows then hides), throttle builds speed and distance, arrows and
  WASD steer, brake sheds speed, pause and restart work.
- **Screenshots**: captured from the real game at 1280×480 via the
  `?shot=` scenes; the play scene captured twice is byte-identical.
- **Packaging**: `node main.ts` run twice produces byte-identical
  `/output` trees and `dossier.json`; every RULES.txt gate checked
  (file counts/sizes, screenshot limits, no external references, vendor
  library unchanged).
