// Player input: keyboard (arrow keys and WASD, matched by code and by key so
// synthetic gate events work too), on-screen touch buttons, and the menu
// buttons. Driving keys also start the race from the menu/results screens.
import { els } from './hud.js';
import { S, keys } from './state.js';

export function bindInput(actions) {
  const codeMap = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down'
  };
  const keyMap = {
    ArrowLeft: 'left', a: 'left', A: 'left',
    ArrowRight: 'right', d: 'right', D: 'right',
    ArrowUp: 'up', w: 'up', W: 'up',
    ArrowDown: 'down', s: 'down', S: 'down'
  };
  const driveKey = (e) => codeMap[e.code] || keyMap[e.key];

  window.addEventListener('keydown', (e) => {
    const dk = driveKey(e);
    if (dk) { keys[dk] = true; e.preventDefault(); }
    if (e.code === 'Space' || e.key === ' ') e.preventDefault();
    if (e.repeat) return;
    const isEnter = e.code === 'Enter' || e.key === 'Enter' || e.code === 'Space' || e.key === ' ';
    if (isEnter) {
      if (S.mode === 'menu' || S.mode === 'results') actions.startRace();
      else if (S.mode === 'paused') actions.togglePause();
    } else if (dk && (S.mode === 'menu' || S.mode === 'results')) {
      actions.startRace();
    }
    if (e.code === 'KeyR' || e.key === 'r' || e.key === 'R') { if (S.mode !== 'menu') actions.startRace(); }
    if (e.code === 'KeyP' || e.code === 'Escape' || e.key === 'p' || e.key === 'P') actions.togglePause();
    if (e.code === 'KeyM' || e.key === 'm' || e.key === 'M') actions.toggleMute();
  });
  window.addEventListener('keyup', (e) => {
    const dk = driveKey(e);
    if (dk) keys[dk] = false;
  });
  window.addEventListener('blur', () => { keys.left = keys.right = keys.up = keys.down = false; });

  const bindBtn = (id, key) => {
    const b = els[id];
    if (!b) return;
    const on = (e) => {
      e.preventDefault();
      keys[key] = true;
      b.classList.add('active');
      if (S.mode === 'menu' || S.mode === 'results') actions.startRace();
    };
    const off = (e) => { e.preventDefault(); keys[key] = false; b.classList.remove('active'); };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointerleave', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  bindBtn('btn-left', 'left');
  bindBtn('btn-right', 'right');
  bindBtn('btn-gas', 'up');
  bindBtn('btn-brake', 'down');
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) document.body.classList.add('touch');

  const click = (id, fn) => { if (els[id]) els[id].addEventListener('click', fn); };
  click('start-btn', () => actions.startRace());
  click('restart-btn', () => actions.startRace());
  click('menu-btn', actions.toMenu);
  click('resume-btn', actions.togglePause);
  click('pause-restart-btn', () => actions.startRace());
  click('pause-menu-btn', actions.toMenu);
  click('mute-btn', actions.toggleMute);
}
