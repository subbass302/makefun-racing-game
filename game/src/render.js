// Canvas rendering: the segmented pseudo-3D road projection, parallax
// background, roadside sprites, opponent cars with name tags, the player's
// car (lean, brake flare, exhaust flames), particles and the lap-progress
// strip. One render() call draws the whole frame from the current state.
import { CAM_DEPTH, CAM_H, DRAW_DIST, FOG_DENSITY, LANES, MAX_SPEED, PLAYER_Z, ROAD_W, SEG_LEN } from './config.js';
import { clamp, exponentialFog, interpolate, percentRemaining, reseed, rng } from './random.js';
import { CLOUDS, STARS, currentPalette, sprites } from './sprites.js';
import { S, SHOT, keys, particles, view, world } from './state.js';
import { findSegment } from './track.js';

export function project(p, cameraX, cameraY, cameraZ) {
  const { width, height } = view;
  p.camera.x = p.world.x - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = CAM_DEPTH / p.camera.z;
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * width / 2);
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * height / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * width / 2);
}

function polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
  const ctx = view.ctx;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function renderSegment(x1, y1, w1, x2, y2, w2, colors) {
  const ctx = view.ctx, width = view.width;
  const r1 = w1 / Math.max(6, 2 * LANES), r2 = w2 / Math.max(6, 2 * LANES);
  const l1 = w1 * 2 / Math.max(32, 8 * LANES), l2 = w2 * 2 / Math.max(32, 8 * LANES);
  ctx.fillStyle = colors.grass;
  ctx.fillRect(0, y2, width, y1 - y2);
  polygon(x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, colors.rumble);
  polygon(x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, colors.rumble);
  polygon(x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, colors.road);
  if (colors.lane) {
    for (let lane = 1; lane < LANES; lane++) {
      const lx1 = x1 - w1 + (2 * w1 * lane / LANES);
      const lx2 = x2 - w2 + (2 * w2 * lane / LANES);
      polygon(lx1 - l1 / 2, y1, lx1 + l1 / 2, y1, lx2 + l2 / 2, y2, lx2 - l2 / 2, y2, colors.lane);
    }
  }
}

function segmentColors(seg, pal) {
  if (seg.colorKey === 'start') {
    return { grass: pal.grassL, road: seg.index % 2 ? '#14161c' : '#f4f6fa', rumble: seg.index % 2 ? '#f4f6fa' : '#14161c', lane: null };
  }
  const dark = seg.colorKey === 'dark';
  return {
    grass: dark ? pal.grassD : pal.grassL,
    road: dark ? pal.roadD : pal.roadL,
    rumble: dark ? pal.rumbleD : pal.rumbleL,
    lane: dark ? null : pal.lane
  };
}

function renderSprite(sprite, scale, destX, destY, offsetX, offsetY, clipY) {
  const ctx = view.ctx, width = view.width;
  const destW = scale * width / 2 * sprite.worldW;
  const destH = destW * sprite.canvas.height / sprite.canvas.width;
  destX += destW * offsetX;
  destY += destH * offsetY;
  const clipH = clipY ? Math.max(0, destY + destH - clipY) : 0;
  if (clipH >= destH) return null;
  ctx.drawImage(sprite.canvas, 0, 0, sprite.canvas.width,
    sprite.canvas.height - sprite.canvas.height * clipH / destH,
    destX, destY, destW, destH - clipH);
  return { x: destX, y: destY, w: destW, h: destH };
}

function drawLayer(layer, offset01, bottomY, drawH) {
  const ctx = view.ctx, width = view.width;
  const drawW = layer.width * drawH / layer.height;
  let x = -((offset01 % 1) * drawW);
  while (x < width) { ctx.drawImage(layer, x, bottomY - drawH, drawW, drawH); x += drawW; }
}

function renderBackground() {
  const ctx = view.ctx, width = view.width, height = view.height;
  const pal = currentPalette();
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  sky.addColorStop(0, pal.sky[0]); sky.addColorStop(0.55, pal.sky[1]); sky.addColorStop(1, pal.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  if (pal.star) {
    ctx.fillStyle = '#fff';
    for (const s of STARS) {
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(S.time * 1.4 + s.p));
      ctx.beginPath(); ctx.arc(s.x * width, s.y * height, s.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const sunX = width * 0.72, sunY = height * 0.27, sunR = Math.min(width, height) * 0.055;
  const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 4.2);
  glow.addColorStop(0, pal.sun); glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 0.55; ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR * 4.2, 0, 7); ctx.fill();
  ctx.globalAlpha = 1; ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, 7); ctx.fill();
  ctx.fillStyle = pal.cloud;
  for (const c of CLOUDS) {
    const cx = (((c.x + S.cloudOff + S.skyOff * 0.25) % 1.2) - 0.1) * width;
    const cy = c.y * height, s = c.s * Math.min(width, height) * 0.045;
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 2.4, s * 0.72, 0, 0, 7);
    ctx.ellipse(cx - s * 1.4, cy + s * 0.2, s * 1.4, s * 0.55, 0, 0, 7);
    ctx.ellipse(cx + s * 1.5, cy + s * 0.18, s * 1.5, s * 0.6, 0, 0, 7);
    ctx.fill();
  }
  if (!sprites.bgLayers) return;
  drawLayer(sprites.bgLayers.mountain, S.skyOff, height * 0.545, height * 0.30);
  drawLayer(sprites.bgLayers.hill, S.hillOff, height * 0.565, height * 0.20);
  drawLayer(sprites.bgLayers.tree, S.treeOff, height * 0.585, height * 0.13);
}

function renderRoad() {
  const ctx = view.ctx, width = view.width, height = view.height;
  const pal = currentPalette();
  const segments = world.segments;
  const baseSegment = findSegment(S.position);
  const basePercent = percentRemaining(S.position, SEG_LEN);
  const playerSegment = findSegment(S.position + PLAYER_Z);
  const playerPercent = percentRemaining(S.position + PLAYER_Z, SEG_LEN);
  const playerY = interpolate(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
  let maxy = height;
  let x = 0, dx = -(baseSegment.curve * basePercent);
  const rendered = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const segment = segments[(baseSegment.index + n) % segments.length];
    segment.looped = segment.index < baseSegment.index;
    segment.fog = exponentialFog(n / DRAW_DIST, FOG_DENSITY);
    segment.clip = maxy;
    const camZ = S.position - (segment.looped ? world.trackLength : 0);
    project(segment.p1, S.playerX * ROAD_W - x, playerY + CAM_H, camZ);
    project(segment.p2, S.playerX * ROAD_W - x - dx, playerY + CAM_H, camZ);
    x += dx; dx += segment.curve;
    if (segment.p1.camera.z <= CAM_DEPTH || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxy) continue;
    renderSegment(segment.p1.screen.x, segment.p1.screen.y, segment.p1.screen.w,
                  segment.p2.screen.x, segment.p2.screen.y, segment.p2.screen.w,
                  segmentColors(segment, pal));
    if (segment.fog > 0.01) {
      ctx.globalAlpha = segment.fog;
      ctx.fillStyle = pal.fog;
      ctx.fillRect(0, segment.p2.screen.y, width, segment.p1.screen.y - segment.p2.screen.y);
      ctx.globalAlpha = 1;
    }
    maxy = segment.p1.screen.y;
    rendered.push(segment);
  }
  // sprites and opponent cars, far to near so nearer ones overlap correctly
  for (let n = rendered.length - 1; n >= 0; n--) {
    const segment = rendered[n];
    for (const spr of segment.sprites) {
      const sprite = spr.type === 'billboard' ? sprites.billboards[spr.bbIndex]
        : spr.type === 'gantry' ? sprites.gantry : sprites.roadside[spr.type];
      if (!sprite) continue;
      const spriteScale = segment.p1.screen.scale;
      const spriteX = segment.p1.screen.x + spriteScale * spr.offset * ROAD_W * width / 2;
      const offX = spr.type === 'gantry' ? -0.5 : (spr.offset < 0 ? -1 : 0);
      renderSprite(sprite, spriteScale, spriteX, segment.p1.screen.y, offX, -1, segment.clip);
    }
    for (const opp of segment.cars) {
      if (!opp.sprite) continue;
      const scale = interpolate(segment.p1.screen.scale, segment.p2.screen.scale, opp.percent);
      const spriteX = interpolate(segment.p1.screen.x, segment.p2.screen.x, opp.percent) + scale * opp.offset * ROAD_W * width / 2;
      const spriteY = interpolate(segment.p1.screen.y, segment.p2.screen.y, opp.percent);
      const box = renderSprite(opp.sprite, scale, spriteX, spriteY, -0.5, -1, segment.clip);
      if (box && n < 18 && box.w > 44) {
        const fs = clamp(box.w * 0.11, 9, 16);
        ctx.font = '900 ' + fs + 'px Arial';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(8,10,20,.55)';
        const tw = ctx.measureText(opp.name).width + 10;
        ctx.fillRect(box.x + box.w / 2 - tw / 2, box.y - fs - 7, tw, fs + 5);
        ctx.fillStyle = opp.isRival ? '#ff9a3d' : '#ffffff';
        ctx.fillText(opp.name, box.x + box.w / 2, box.y - 5);
      }
    }
  }
}

function renderPlayer() {
  const ctx = view.ctx, width = view.width, height = view.height;
  const playerSprite = sprites.player;
  if (!playerSprite) return;
  const speedPercent = S.speed / MAX_SPEED;
  const scale = CAM_DEPTH / PLAYER_Z;
  const destW = scale * width / 2 * playerSprite.worldW;
  const destH = destW * playerSprite.canvas.height / playerSprite.canvas.width;
  const offroad = Math.abs(S.playerX) > 1;
  const revving = S.mode === 'countdown' && keys.up;
  const bounce = Math.sin(S.time * 34) * speedPercent * height * 0.004
    + (offroad ? (rng() - 0.5) * speedPercent * height * 0.012 : 0)
    + (revving ? (rng() - 0.5) * height * 0.004 : 0);
  const shakeX = (rng() - 0.5) * S.shake * width * 0.016;
  const shakeY = (rng() - 0.5) * S.shake * height * 0.012;
  const destY = height - destH - height * 0.012 + bounce + shakeY;
  S.playerScreen = { x: width / 2 + shakeX, y: destY, w: destW, h: destH };
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  ctx.beginPath();
  ctx.ellipse(width / 2 + shakeX, destY + destH * 0.97, destW * 0.46, destH * 0.07, 0, 0, 7);
  ctx.fill();
  const lean = S.steerVel * 0.055 * Math.max(speedPercent, 0.2);
  ctx.save();
  ctx.translate(width / 2 + shakeX, destY + destH);
  ctx.rotate(lean);
  ctx.drawImage(playerSprite.canvas, -destW / 2, -destH, destW, destH);
  if (keys.down && S.speed > 0) {
    ctx.fillStyle = 'rgba(255,45,30,.5)';
    ctx.beginPath(); ctx.ellipse(-destW * 0.30, -destH * 0.60, destW * 0.11, destH * 0.05, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(destW * 0.30, -destH * 0.60, destW * 0.11, destH * 0.05, 0, 0, 7); ctx.fill();
  }
  if ((keys.up && S.speed > MAX_SPEED * 0.05) || revving) {
    const fl = destH * (0.10 + rng() * 0.09);
    for (const fx of [-0.14, 0.14]) {
      const grd = ctx.createLinearGradient(0, -destH * 0.09, 0, -destH * 0.09 + fl);
      grd.addColorStop(0, 'rgba(140,220,255,.95)');
      grd.addColorStop(0.5, 'rgba(255,170,40,.85)');
      grd.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(destW * fx - destW * 0.018, -destH * 0.09);
      ctx.lineTo(destW * fx + destW * 0.018, -destH * 0.09);
      ctx.lineTo(destW * fx, -destH * 0.09 + fl);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

function renderParticles() {
  const ctx = view.ctx;
  for (const p of particles) {
    const t = 1 - p.life / p.maxLife;
    if (p.kind === 'sparks') {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = t;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
    } else if (p.kind === 'dust') {
      ctx.fillStyle = p.color + (t * 0.4).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - t * 0.6), 0, 7); ctx.fill();
    } else if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

/** Right-edge strip showing every racer's progress around the current lap. */
function renderProgressStrip() {
  if (S.mode === 'menu') return;
  const ctx = view.ctx, width = view.width, height = view.height;
  const x = width - 30, top = height * 0.26, hgt = height * 0.46;
  ctx.fillStyle = 'rgba(10,12,24,.45)';
  ctx.beginPath();
  ctx.roundRect(x - 9, top - 12, 26, hgt + 24, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 4, top); ctx.lineTo(x + 4, top + hgt); ctx.stroke();
  const dot = (dist, color, r, ring) => {
    const p = ((dist % world.trackLength) + world.trackLength) % world.trackLength / world.trackLength;
    const y = top + hgt - p * hgt;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + 4, y, r, 0, 7); ctx.fill();
    if (ring) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 4, y, r + 2, 0, 7); ctx.stroke(); }
  };
  for (const opp of world.opponents) dot(opp.totalDist, opp.isRival ? '#ff9a3d' : (opp.sprite ? opp.sprite.color : '#ccc'), 3.2, false);
  dot(S.totalDist, '#ff2a4d', 4.6, true);
}

export function render() {
  if (!view.ctx) return;
  if (SHOT) reseed(31337); // screenshot frames must be pixel-identical on every redraw
  renderBackground();
  renderRoad();
  renderPlayer();
  renderParticles();
  renderProgressStrip();
}
