// Sound, synthesized live with WebAudio: a sawtooth engine note that steps
// through gears with speed, start-light beeps, collision thuds, overtake
// whooshes and finish fanfares. No audio files, nothing fetched.
import { MAX_SPEED } from './config.js';
import { HAS_DOM, S, SHOT, keys } from './state.js';

let AC = null, engineOsc = null, engineGain = null, muted = false;

export function initAudio() {
  if (!HAS_DOM || SHOT) return;
  if (AC) { if (AC.resume) AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = AC.createOscillator();
    engineOsc.type = 'sawtooth';
    const filt = AC.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = 850;
    engineGain = AC.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filt); filt.connect(engineGain); engineGain.connect(AC.destination);
    engineOsc.start();
  } catch (e) { AC = null; }
}

export function updateAudio() {
  if (!AC || !engineGain) return;
  if (muted) { engineGain.gain.value = 0; return; }
  const sp = S.speed / MAX_SPEED;
  if (S.mode === 'countdown') {
    engineOsc.frequency.value = keys.up ? 150 + Math.sin(S.time * 26) * 22 : 58;
    engineGain.gain.value = keys.up ? 0.055 : 0.02;
    return;
  }
  const gearFloat = sp * 5, gear = Math.floor(gearFloat);
  engineOsc.frequency.value = 52 + (gearFloat - gear) * 150 + gear * 16;
  engineGain.gain.value = (S.mode === 'racing') ? 0.025 + sp * 0.05 : 0.012;
}

function tone(freq, dur, delay, type, vol) {
  if (!AC || muted) return;
  try {
    const t0 = AC.currentTime + (delay || 0);
    const osc = AC.createOscillator(), g = AC.createGain();
    osc.type = type || 'square'; osc.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.07, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(AC.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  } catch (e) { /* audio is best-effort */ }
}

function noiseBurst(dur, freq, vol) {
  if (!AC || muted) return;
  try {
    const buf = AC.createBuffer(1, Math.max(1, AC.sampleRate * dur), AC.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = AC.createBufferSource(); src.buffer = buf;
    const filt = AC.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = freq;
    const g = AC.createGain(); g.gain.value = vol;
    src.connect(filt); filt.connect(g); g.connect(AC.destination);
    src.start();
  } catch (e) { /* audio is best-effort */ }
}

export function playBeep(freq, dur) { tone(freq, dur, 0, 'square', 0.08); }
export function playCheckpoint() { tone(660, 0.1, 0, 'square', 0.07); tone(990, 0.18, 0.1, 'square', 0.07); }
export function playOvertake() { noiseBurst(0.16, 1800, 0.05); tone(1180, 0.07, 0, 'sine', 0.04); }
export function playFinish(podium) {
  if (podium) { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, i * 0.13, 'triangle', 0.09)); }
  else { tone(392, 0.2, 0, 'triangle', 0.09); tone(311, 0.2, 0.18, 'triangle', 0.09); tone(233, 0.4, 0.36, 'triangle', 0.09); }
}
export function playCrash() { noiseBurst(0.22, 700, 0.22); tone(65, 0.25, 0, 'sine', 0.16); }

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }
