// Every sprite and background layer is drawn programmatically onto offscreen
// canvases at startup: cars (rear view), trees, palms, rocks, lamps, signs,
// billboards, the start gantry and the parallax mountain/hill/tree silhouettes.
import { PALETTES } from './config.js';
import { clamp, rand, reseed, rng } from './random.js';
import { HAS_DOM, S } from './state.js';

export const sprites = { player: null, cars: [], roadside: {}, billboards: [], gantry: null, bgLayers: null };
export const BILLBOARD_TEXTS = [['TURBO!', '#ff512f', '#dd2476'], ['GO GO GO', '#f7971e', '#ffd200'],
  ['makefun.gg', '#11998e', '#38ef7d'], ['NITRO+', '#8e2de2', '#4a00e0'],
  ['SUNSET GP', '#fc4a1a', '#f7b733'], ['RACE!', '#2193b0', '#6dd5ed']];

export function currentPalette() { return PALETTES[S.paletteIndex % PALETTES.length]; }
export function applyPalette() { if (HAS_DOM) buildBackground(currentPalette()); }

function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

/** Rear-view car painter. kind: 'player' | 'sports' | 'sedan' | 'hatch' | 'truck'. */
function paintCar(g, w, h, color, kind) {
  const truck = kind === 'truck';
  const bodyY = truck ? h * 0.10 : h * 0.34;
  const bodyH = truck ? h * 0.72 : h * 0.52;
  g.fillStyle = '#14151c';
  const wheelW = w * 0.13, wheelH = h * 0.20, wheelY = h - wheelH - 2;
  rr(g, w * 0.045, wheelY, wheelW, wheelH, 6); g.fill();
  rr(g, w * 0.825, wheelY, wheelW, wheelH, 6); g.fill();
  g.fillStyle = '#3a3f4d';
  g.beginPath(); g.arc(w * 0.11, wheelY + wheelH * 0.55, wheelW * 0.28, 0, 7); g.fill();
  g.beginPath(); g.arc(w * 0.89, wheelY + wheelH * 0.55, wheelW * 0.28, 0, 7); g.fill();
  const grad = g.createLinearGradient(0, bodyY, 0, bodyY + bodyH);
  grad.addColorStop(0, shade(color, 1.25));
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, shade(color, 0.62));
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(w * 0.06, bodyY + bodyH);
  g.lineTo(w * 0.075, bodyY + bodyH * 0.22);
  g.quadraticCurveTo(w * 0.09, bodyY, w * 0.20, bodyY);
  g.lineTo(w * 0.80, bodyY);
  g.quadraticCurveTo(w * 0.91, bodyY, w * 0.925, bodyY + bodyH * 0.22);
  g.lineTo(w * 0.94, bodyY + bodyH);
  g.closePath(); g.fill();
  if (truck) {
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3;
    g.strokeRect(w * 0.13, bodyY + 8, w * 0.74, bodyH - 26);
    g.beginPath(); g.moveTo(w * 0.5, bodyY + 8); g.lineTo(w * 0.5, bodyY + bodyH - 18); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.font = '900 ' + Math.round(w * 0.09) + 'px Arial'; g.textAlign = 'center';
    g.fillText('CARGO', w * 0.5, bodyY + bodyH * 0.42);
  } else {
    const cabY = kind === 'hatch' ? h * 0.10 : h * 0.16;
    const cabH = bodyY - cabY + h * 0.06;
    const glass = g.createLinearGradient(0, cabY, 0, cabY + cabH);
    glass.addColorStop(0, '#9fd4ef'); glass.addColorStop(0.5, '#2c4a66'); glass.addColorStop(1, '#16283c');
    g.fillStyle = glass;
    g.beginPath();
    g.moveTo(w * 0.20, cabY + cabH);
    g.lineTo(w * 0.27, cabY + cabH * 0.18);
    g.quadraticCurveTo(w * 0.30, cabY, w * 0.38, cabY);
    g.lineTo(w * 0.62, cabY);
    g.quadraticCurveTo(w * 0.70, cabY, w * 0.73, cabY + cabH * 0.18);
    g.lineTo(w * 0.80, cabY + cabH);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.fillRect(w * 0.34, cabY + 3, w * 0.32, 3);
  }
  if (kind === 'sports' || kind === 'player') {
    g.fillStyle = shade(color, 0.55);
    g.fillRect(w * 0.30, bodyY - h * 0.055, w * 0.05, h * 0.06);
    g.fillRect(w * 0.65, bodyY - h * 0.055, w * 0.05, h * 0.06);
    const sg = g.createLinearGradient(0, bodyY - h * 0.11, 0, bodyY - h * 0.04);
    sg.addColorStop(0, shade(color, 1.3)); sg.addColorStop(1, shade(color, 0.7));
    g.fillStyle = sg;
    rr(g, w * 0.10, bodyY - h * 0.115, w * 0.80, h * 0.055, 5); g.fill();
  }
  if (kind === 'player') {
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.fillRect(w * 0.465, bodyY + 2, w * 0.07, bodyH - 4);
  }
  g.save();
  g.shadowColor = '#ff2a1e'; g.shadowBlur = 10;
  g.fillStyle = '#ff3b2f';
  rr(g, w * 0.10, bodyY + bodyH * 0.30, w * 0.20, h * 0.055, 4); g.fill();
  rr(g, w * 0.70, bodyY + bodyH * 0.30, w * 0.20, h * 0.055, 4); g.fill();
  if (kind === 'sports' || kind === 'player') { rr(g, w * 0.30, bodyY + bodyH * 0.30, w * 0.40, h * 0.03, 3); g.fill(); }
  g.restore();
  g.fillStyle = 'rgba(10,10,16,.55)';
  rr(g, w * 0.08, bodyY + bodyH * 0.80, w * 0.84, bodyH * 0.18, 5); g.fill();
  g.fillStyle = '#f5f7fa';
  rr(g, w * 0.42, bodyY + bodyH * 0.60, w * 0.16, h * 0.075, 3); g.fill();
  g.fillStyle = '#22304a'; g.font = '900 ' + Math.round(w * 0.045) + 'px Arial'; g.textAlign = 'center';
  g.fillText(kind === 'player' ? 'GP-01' : '· · ·', w * 0.5, bodyY + bodyH * 0.60 + h * 0.055);
  g.fillStyle = '#c8ccd6';
  const exY = bodyY + bodyH * 0.90;
  g.beginPath(); g.arc(w * 0.36, exY, w * 0.022, 0, 7); g.fill();
  g.beginPath(); g.arc(w * 0.64, exY, w * 0.022, 0, 7); g.fill();
  g.fillStyle = '#555b6b';
  g.beginPath(); g.arc(w * 0.36, exY, w * 0.012, 0, 7); g.fill();
  g.beginPath(); g.arc(w * 0.64, exY, w * 0.012, 0, 7); g.fill();
}

function carSprite(color, kind) {
  const truck = kind === 'truck';
  const c = makeCanvas(truck ? 240 : 230, truck ? 215 : 160);
  paintCar(c.getContext('2d'), c.width, c.height, color, kind);
  return { canvas: c, worldW: truck ? 720 : 580, color };
}

function treeSprite(palm) {
  const c = makeCanvas(170, 270), g = c.getContext('2d');
  if (palm) {
    g.strokeStyle = '#8a5a33'; g.lineWidth = 13; g.lineCap = 'round';
    g.beginPath(); g.moveTo(70, 268); g.quadraticCurveTo(88, 170, 112, 78); g.stroke();
    g.strokeStyle = '#2e9e4f'; g.lineWidth = 9;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.95 + i * (Math.PI * 0.9 / 6);
      g.beginPath(); g.moveTo(112, 76);
      g.quadraticCurveTo(112 + Math.cos(a) * 52, 76 + Math.sin(a) * 40 - 14, 112 + Math.cos(a) * 84, 76 + Math.sin(a) * 58 + 16);
      g.stroke();
    }
    g.fillStyle = '#6e4525';
    g.beginPath(); g.arc(104, 84, 8, 0, 7); g.fill();
    g.beginPath(); g.arc(120, 86, 7, 0, 7); g.fill();
  } else {
    g.fillStyle = '#7a4a28';
    g.beginPath(); g.moveTo(76, 268); g.lineTo(82, 150); g.lineTo(92, 150); g.lineTo(96, 268); g.closePath(); g.fill();
    const blobs = [[85, 95, 52], [52, 120, 38], [118, 118, 40], [70, 66, 36], [102, 64, 34], [85, 130, 42]];
    for (const [x, y, r] of blobs) {
      const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
      gr.addColorStop(0, '#57c25e'); gr.addColorStop(1, '#22703a');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  }
  return { canvas: c, worldW: 760 };
}

function rockSprite() {
  const c = makeCanvas(150, 105), g = c.getContext('2d');
  const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); g.fill(); };
  poly([[8, 100], [30, 52], [62, 30], [95, 44], [120, 72], [142, 100]], '#8d93a1');
  poly([[30, 52], [62, 30], [78, 58], [52, 86], [24, 80]], '#a7adba');
  poly([[95, 44], [120, 72], [142, 100], [96, 100], [78, 58]], '#6e7482');
  poly([[62, 30], [78, 58], [52, 86], [40, 60]], '#c3c9d4');
  return { canvas: c, worldW: 620 };
}

function lampSprite() {
  const c = makeCanvas(90, 300), g = c.getContext('2d');
  g.strokeStyle = '#2c3038'; g.lineWidth = 8; g.lineCap = 'round';
  g.beginPath(); g.moveTo(24, 298); g.lineTo(24, 40); g.quadraticCurveTo(24, 18, 52, 16); g.stroke();
  const glow = g.createRadialGradient(58, 22, 2, 58, 22, 30);
  glow.addColorStop(0, 'rgba(255,240,170,.95)'); glow.addColorStop(1, 'rgba(255,240,170,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(58, 22, 30, 0, 7); g.fill();
  g.fillStyle = '#ffeeb0'; g.beginPath(); g.arc(58, 22, 7, 0, 7); g.fill();
  return { canvas: c, worldW: 330 };
}

function signSprite() {
  const c = makeCanvas(170, 210), g = c.getContext('2d');
  g.fillStyle = '#4a4f5a'; g.fillRect(80, 96, 10, 112);
  g.fillStyle = '#1c2438'; rr(g, 10, 14, 150, 88, 10); g.fill();
  g.strokeStyle = '#ffb347'; g.lineWidth = 5; rr(g, 14, 18, 142, 80, 8); g.stroke();
  g.fillStyle = '#ffb347'; g.font = '900 52px Arial'; g.textAlign = 'center';
  g.fillText('›››', 85, 78);
  return { canvas: c, worldW: 820 };
}

function billboardSprite(text, c1, c2) {
  const c = makeCanvas(340, 230), g = c.getContext('2d');
  g.fillStyle = '#3a3f4a'; g.fillRect(52, 150, 14, 78); g.fillRect(274, 150, 14, 78);
  const grad = g.createLinearGradient(0, 8, 0, 160);
  grad.addColorStop(0, c1); grad.addColorStop(1, c2);
  g.fillStyle = grad; rr(g, 6, 8, 328, 150, 12); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 5; rr(g, 12, 14, 316, 138, 9); g.stroke();
  g.fillStyle = '#fff'; g.font = 'italic 900 44px Arial'; g.textAlign = 'center';
  g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 4; g.shadowOffsetY = 3;
  g.fillText(text, 170, 98);
  return { canvas: c, worldW: 1850 };
}

function gantrySprite() {
  const c = makeCanvas(1080, 300), g = c.getContext('2d');
  g.fillStyle = '#23262f';
  g.fillRect(66, 70, 34, 230); g.fillRect(980, 70, 34, 230);
  g.fillStyle = '#3a3f4d';
  g.fillRect(66, 70, 8, 230); g.fillRect(980, 70, 8, 230);
  const grad = g.createLinearGradient(0, 8, 0, 92);
  grad.addColorStop(0, '#ff7a3d'); grad.addColorStop(1, '#dd2476');
  g.fillStyle = grad; rr(g, 40, 8, 1000, 84, 10); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 4; rr(g, 46, 14, 988, 72, 8); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center';
  g.font = 'italic 900 40px Arial';
  g.fillText('TURBO SUNSET GP', 540, 50);
  g.font = '900 19px Arial';
  g.fillText('S T A R T  ·  F I N I S H', 540, 78);
  for (let i = 0; i < 50; i++) {
    g.fillStyle = i % 2 ? '#14161c' : '#f4f6fa';
    g.fillRect(40 + i * 20, 94, 20, 12);
    g.fillStyle = i % 2 ? '#f4f6fa' : '#14161c';
    g.fillRect(40 + i * 20, 106, 20, 12);
  }
  return { canvas: c, worldW: 5600 };
}

export function initSprites() {
  const pc = makeCanvas(280, 190);
  paintCar(pc.getContext('2d'), 280, 190, '#e81e3c', 'player');
  sprites.player = { canvas: pc, worldW: 600, color: '#e81e3c' };
  sprites.cars = [];
  const defs = [
    ['#2f7fe0', 'sedan'], ['#12b5a5', 'sedan'], ['#f2b705', 'sedan'], ['#e8ecf2', 'sedan'],
    ['#8b5cf6', 'sedan'], ['#3fae4a', 'sedan'], ['#9aa5b1', 'sedan'], ['#ff7a1a', 'sedan'],
    ['#e04a7a', 'hatch'], ['#35507a', 'hatch'], ['#ffd23f', 'sports'], ['#7c3aed', 'sports'],
    ['#0ea5e9', 'sports'], ['#f43f5e', 'sports'], ['#c7ccd6', 'truck'], ['#7d8aa0', 'truck'],
    ['#b08968', 'truck'], ['#16a34a', 'hatch']
  ];
  for (const [col, kind] of defs) sprites.cars.push(carSprite(col, kind));
  sprites.roadside.tree = treeSprite(false);
  sprites.roadside.palm = treeSprite(true);
  sprites.roadside.rock = rockSprite();
  sprites.roadside.lamp = lampSprite();
  sprites.roadside.sign = signSprite();
  sprites.billboards = BILLBOARD_TEXTS.map(t => billboardSprite(t[0], t[1], t[2]));
  sprites.gantry = gantrySprite();
}

export function spriteWorldW(type) {
  if (type === 'billboard') return 1850;
  if (type === 'gantry') return 5600;
  const s = sprites.roadside[type];
  return s ? s.worldW : 700;
}

/* ---------------- parallax background layers (2048px, tileable) ---------------- */
const BG_W = 2048;
function layerCanvas(h, draw) { const c = makeCanvas(BG_W, h); draw(c.getContext('2d'), h); return c; }

export function buildBackground(pal) {
  const mountain = layerCanvas(300, (g, h) => {
    const ridge = (dy) => {
      g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= BG_W; x += 8) {
        const y = h * 0.62
          - Math.sin(x * Math.PI * 2 * 3 / BG_W) * 62
          - Math.sin(x * Math.PI * 2 * 7 / BG_W + 1.3) * 38
          - Math.sin(x * Math.PI * 2 * 13 / BG_W + 4.1) * 18 + dy;
        g.lineTo(x, y);
      }
      g.lineTo(BG_W, h); g.closePath(); g.fill();
    };
    g.fillStyle = pal.mountain; ridge(0);
    g.fillStyle = 'rgba(255,255,255,.18)'; ridge(14);
  });
  const hill = layerCanvas(220, (g, h) => {
    g.fillStyle = pal.hill; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= BG_W; x += 8) {
      const y = h * 0.55
        - Math.sin(x * Math.PI * 2 * 2 / BG_W + 0.6) * 34
        - Math.sin(x * Math.PI * 2 * 5 / BG_W + 2.2) * 20;
      g.lineTo(x, y);
    }
    g.lineTo(BG_W, h); g.closePath(); g.fill();
  });
  const tree = layerCanvas(170, (g, h) => {
    g.fillStyle = pal.treeLine;
    g.fillRect(0, h - 26, BG_W, 26);
    for (let i = 0; i < 26; i++) {
      const x = (i * 173 + 60) % BG_W;
      const r = 26 + ((i * 37) % 22);
      const y = h - 30 - r * 0.55;
      for (const ox of [-BG_W, 0, BG_W]) {
        g.fillRect(x + ox - 3, y + r * 0.4, 6, h - y);
        g.beginPath(); g.arc(x + ox, y, r, 0, 7); g.fill();
        g.beginPath(); g.arc(x + ox - r * 0.55, y + r * 0.35, r * 0.62, 0, 7); g.fill();
        g.beginPath(); g.arc(x + ox + r * 0.55, y + r * 0.35, r * 0.62, 0, 7); g.fill();
      }
    }
  });
  sprites.bgLayers = { mountain, hill, tree };
}

reseed(999);
export const STARS = [];
for (let i = 0; i < 130; i++) STARS.push({ x: rng(), y: rng() * 0.42, r: rand(0.6, 1.8), p: rand(0, 6.28) });
export const CLOUDS = [];
for (let i = 0; i < 7; i++) CLOUDS.push({ x: rng(), y: rand(0.05, 0.26), s: rand(0.6, 1.5) });
