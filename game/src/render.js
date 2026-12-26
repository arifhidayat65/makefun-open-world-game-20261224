// Sunspire Wilds — all drawing: biome terrain, roads, lake, landmark
// buildings, villagers and monsters sorted by depth, day-night tint,
// rain and snow, plus the HUD — quest tracker, minimap with the dotted
// route to your task, inventory hotbar, dialogue and title/win cards.
import { WORLD, QUESTS, LANDMARKS, ENEMY_KINDS, PALETTE, FONT } from './config.js';
import { LAKE, ROADS, biomeAt } from './world.js';
import { daylight, clockLabel, questTarget, biomeName, clamp } from './state.js';

const BIOME_FILL = {
  meadow: '#79b657', forest: '#4e7d46', desert: '#e3c07e', snow: '#eef3f7',
  highland: '#8fae6b', shore: '#d9c48f', lake: '#3f8fb5',
};

function hash(x, y) { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = Math.imul(h ^ (h >> 13), 1274126177); return ((h ^ (h >> 16)) >>> 0) / 4294967296; }
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = PALETTE.panel; ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, color = PALETTE.paper, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,16,24,0.55)'; ctx.fillText(str, x + 1, y + 1.5);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

export function cameraFor(game, viewW, viewH) {
  return {
    x: clamp(game.player.x - viewW / 2, 0, Math.max(0, WORLD.width - viewW)),
    y: clamp(game.player.y - viewH / 2, 0, Math.max(0, WORLD.height - viewH)),
  };
}

function drawTerrain(ctx, game, cam, viewW, viewH) {
  ctx.fillStyle = BIOME_FILL.meadow; ctx.fillRect(0, 0, viewW, viewH);
  const zone = (x, y, w, h, color) => {
    ctx.fillStyle = color; roundRect(ctx, x - cam.x, y - cam.y, w, h, 180); ctx.fill();
  };
  zone(-200, -200, 1500, 1300, BIOME_FILL.forest);
  zone(900, -260, 1700, 920, BIOME_FILL.highland);
  zone(2320, -200, 1300, 1120, BIOME_FILL.snow);
  zone(2380, 860, 1240, 1600, BIOME_FILL.desert);
  // Lake shore then water, with slow moving sparkle.
  ctx.fillStyle = BIOME_FILL.shore;
  ctx.beginPath(); ctx.ellipse(LAKE.x - cam.x, LAKE.y - cam.y, LAKE.rx + 46, LAKE.ry + 40, 0, 0, 7); ctx.fill();
  const water = ctx.createRadialGradient(LAKE.x - cam.x, LAKE.y - cam.y, 60, LAKE.x - cam.x, LAKE.y - cam.y, LAKE.rx);
  water.addColorStop(0, '#5db4d6'); water.addColorStop(1, '#2f7396');
  ctx.fillStyle = water;
  ctx.beginPath(); ctx.ellipse(LAKE.x - cam.x, LAKE.y - cam.y, LAKE.rx, LAKE.ry, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const a = hash(i, 7) * 6.28, rr = 0.25 + hash(i, 11) * 0.65;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * rr - cam.x + Math.sin(game.time * 0.7 + i) * 9;
    const y = LAKE.y + Math.sin(a) * LAKE.ry * rr - cam.y;
    ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.quadraticCurveTo(x, y - 4, x + 16, y); ctx.stroke();
  }
  // Soft tile mottling so grass, sand and snow never look flat.
  const tile = 64, x0 = Math.floor(cam.x / tile), y0 = Math.floor(cam.y / tile);
  for (let ty = y0; ty < y0 + viewH / tile + 1; ty++) {
    for (let tx = x0; tx < x0 + viewW / tile + 1; tx++) {
      const v = hash(tx, ty);
      if (v < 0.42) continue;
      const biome = biomeAt(tx * tile + 32, ty * tile + 32);
      if (biome === 'lake') continue;
      ctx.fillStyle = v > 0.72 ? 'rgba(255,255,240,0.07)' : 'rgba(20,40,20,0.08)';
      ctx.beginPath();
      ctx.ellipse(tx * tile - cam.x + 32, ty * tile - cam.y + 32, 30 + v * 22, 18 + v * 14, v * 3, 0, 7);
      ctx.fill();
    }
  }
  // Roads: pale packed earth with a darker worn centre.
  for (const [width, color] of [[52, '#c9a86a'], [40, '#dcbd82']]) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const road of ROADS) {
      ctx.beginPath();
      road.forEach(([x, y], i) => i ? ctx.lineTo(x - cam.x, y - cam.y) : ctx.moveTo(x - cam.x, y - cam.y));
      ctx.stroke();
    }
  }
  for (const f of game.world.flowers) {
    const x = f.x - cam.x, y = f.y - cam.y;
    if (x < -10 || y < -10 || x > viewW + 10 || y > viewH + 10) continue;
    ctx.fillStyle = ['#ffd166', '#ef7aa0', '#ffffff', '#b388eb'][Math.floor(f.v * 4)];
    ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill();
  }
}

function shadow(ctx, x, y, rx) {
  ctx.fillStyle = 'rgba(15,30,20,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.36, 0, 0, 7); ctx.fill();
}

function drawTree(ctx, t, x, y, time) {
  shadow(ctx, x, y + 6, 26 * t.s);
  ctx.fillStyle = '#6b4630'; ctx.fillRect(x - 4 * t.s, y - 16 * t.s, 8 * t.s, 22 * t.s);
  const sway = Math.sin(time * 0.9 + t.x * 0.01) * 2;
  if (t.kind === 'palm') {
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 6 * t.s;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8, y - 34 * t.s, x + 16, y - 52 * t.s); ctx.stroke();
    ctx.strokeStyle = '#3f9e4d'; ctx.lineWidth = 5 * t.s; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28 + sway * 0.02;
      ctx.beginPath(); ctx.moveTo(x + 16, y - 52 * t.s);
      ctx.quadraticCurveTo(x + 16 + Math.cos(a) * 30 * t.s, y - 52 * t.s + Math.sin(a) * 12 * t.s - 12,
        x + 16 + Math.cos(a) * 46 * t.s, y - 52 * t.s + Math.sin(a) * 22 * t.s + 8); ctx.stroke();
    }
    return;
  }
  if (t.kind === 'pine' || t.kind === 'snowpine') {
    const greens = t.kind === 'snowpine' ? ['#2e5d4f', '#37705e', '#eef3f7'] : ['#2c5f3a', '#35734a', '#40875a'];
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 10) * t.s, top = y - (34 + i * 26) * t.s;
      ctx.fillStyle = greens[i];
      ctx.beginPath(); ctx.moveTo(x + sway * i * 0.4, top - 30 * t.s);
      ctx.lineTo(x - w / 2, top + 16 * t.s); ctx.lineTo(x + w / 2, top + 16 * t.s); ctx.closePath(); ctx.fill();
    }
    return;
  }
  const greens = ['#3d7a35', '#4c9440', '#63b354'];
  [[0, -46, 34], [-24, -30, 25], [24, -30, 25], [0, -24, 28]].forEach(([dx, dy, r], i) => {
    ctx.fillStyle = greens[i % 3];
    ctx.beginPath(); ctx.arc(x + dx * t.s + sway, y + dy * t.s, r * t.s, 0, 7); ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,209,102,0.8)';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + (hash(t.x, i) - 0.5) * 52 * t.s, y - 34 * t.s + hash(i, t.y) * 26 * t.s, 2.6, 0, 7); ctx.fill(); }
}

function drawHouse(ctx, h, x, y) {
  shadow(ctx, x, y + h.h / 2, h.w * 0.58);
  ctx.fillStyle = '#f3e3c2'; roundRect(ctx, x - h.w / 2, y - h.h / 2, h.w, h.h, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = h.roof;
  ctx.beginPath(); ctx.moveTo(x - h.w / 2 - 12, y - h.h / 2 + 8); ctx.lineTo(x, y - h.h / 2 - 44);
  ctx.lineTo(x + h.w / 2 + 12, y - h.h / 2 + 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.moveTo(x, y - h.h / 2 - 44); ctx.lineTo(x + h.w / 2 + 12, y - h.h / 2 + 8); ctx.lineTo(x, y - h.h / 2 + 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4630'; roundRect(ctx, x - 13, y + h.h / 2 - 42, 26, 42, 10); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, x - h.w / 2 + 14, y - 12, 20, 20, 3); ctx.fill();
  roundRect(ctx, x + h.w / 2 - 34, y - 12, 20, 20, 3); ctx.fill();
}

function drawLandmark(ctx, game, mark, x, y) {
  const t = game.time;
  if (mark.id === 'windmill') {
    shadow(ctx, x, y + 52, 54);
    ctx.fillStyle = '#e8dcc0'; ctx.beginPath();
    ctx.moveTo(x - 34, y + 56); ctx.lineTo(x - 20, y - 74); ctx.lineTo(x + 20, y - 74); ctx.lineTo(x + 34, y + 56); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b5522f'; ctx.beginPath(); ctx.moveTo(x - 28, y - 70); ctx.lineTo(x, y - 112); ctx.lineTo(x + 28, y - 70); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6b4630'; roundRect(ctx, x - 11, y + 16, 22, 40, 9); ctx.fill();
    ctx.save(); ctx.translate(x, y - 78); ctx.rotate(t * 0.45);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#fff7e6'; roundRect(ctx, 4, -9, 76, 18, 6); ctx.fill();
      ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#6b4630'; ctx.beginPath(); ctx.arc(x, y - 78, 8, 0, 7); ctx.fill();
  } else if (mark.id === 'tower') {
    shadow(ctx, x, y + 58, 50);
    ctx.fillStyle = '#9aa3ad'; roundRect(ctx, x - 30, y - 96, 60, 152, 8); ctx.fill();
    ctx.fillStyle = '#7d8791';
    for (let i = 0; i < 5; i++) ctx.fillRect(x - 32 + i * 15, y - 112, 10, 18);
    ctx.fillStyle = '#5d6873'; roundRect(ctx, x - 36, y - 98, 72, 14, 4); ctx.fill();
    ctx.fillStyle = '#3c4652'; roundRect(ctx, x - 10, y - 66, 20, 30, 8); ctx.fill();
    roundRect(ctx, x - 12, y + 14, 24, 42, 10); ctx.fill();
    if (game.world.brazierLit) {
      const fl = 1 + Math.sin(t * 11) * 0.16;
      const glow = ctx.createRadialGradient(x, y - 128, 4, x, y - 128, 90);
      glow.addColorStop(0, 'rgba(255,180,60,0.75)'); glow.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 128, 90, 0, 7); ctx.fill();
      ctx.fillStyle = '#f28c28'; ctx.beginPath(); ctx.ellipse(x, y - 126, 15 * fl, 24 * fl, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.ellipse(x, y - 120, 8 * fl, 14 * fl, 0, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = '#4a4a4a'; ctx.beginPath(); ctx.ellipse(x, y - 118, 16, 7, 0, 0, 7); ctx.fill();
    }
  } else if (mark.id === 'harbour') {
    ctx.fillStyle = '#8a6a42'; ctx.fillRect(x - 130, y + 66, 260, 20);
    for (let i = 0; i < 7; i++) ctx.fillRect(x - 120 + i * 40, y + 66, 8, 34);
    for (const [bx, sail] of [[-86, '#fff7e6'], [70, '#ef7aa0']]) {
      const bob = Math.sin(t * 1.6 + bx) * 3;
      ctx.fillStyle = '#7a4a2e'; ctx.beginPath();
      ctx.moveTo(x + bx - 38, y + 104 + bob); ctx.lineTo(x + bx + 38, y + 104 + bob);
      ctx.lineTo(x + bx + 24, y + 124 + bob); ctx.lineTo(x + bx - 24, y + 124 + bob); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5d3a22'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x + bx, y + 104 + bob); ctx.lineTo(x + bx, y + 34 + bob); ctx.stroke();
      ctx.fillStyle = sail; ctx.beginPath();
      ctx.moveTo(x + bx + 3, y + 38 + bob); ctx.lineTo(x + bx + 34, y + 96 + bob); ctx.lineTo(x + bx + 3, y + 96 + bob); ctx.closePath(); ctx.fill();
    }
    for (const lx of [-130, 0, 130]) {
      ctx.fillStyle = '#4a3a28'; ctx.fillRect(x + lx - 3, y + 20, 6, 48);
      const glow = ctx.createRadialGradient(x + lx, y + 14, 2, x + lx, y + 14, 34);
      glow.addColorStop(0, 'rgba(255,209,102,0.9)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + lx, y + 14, 34, 0, 7); ctx.fill();
    }
  } else if (mark.id === 'shrine') {
    shadow(ctx, x, y + 40, 70);
    ctx.fillStyle = '#c94f42';
    ctx.fillRect(x - 62, y - 66, 14, 106); ctx.fillRect(x + 48, y - 66, 14, 106);
    roundRect(ctx, x - 84, y - 92, 168, 18, 8); ctx.fill();
    roundRect(ctx, x - 66, y - 58, 132, 12, 6); ctx.fill();
    ctx.fillStyle = '#fff'; roundRect(ctx, x - 84, y - 100, 168, 10, 5); ctx.fill();
    ctx.fillStyle = '#8fa3b5'; roundRect(ctx, x - 26, y - 6, 52, 46, 6); ctx.fill();
    text(ctx, '❄', x, y + 16, 26, '#eaf6ff', 'center');
  } else if (mark.id === 'summit') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.28, sx = x + Math.cos(a) * 118, sy = y + Math.sin(a) * 74;
      shadow(ctx, sx, sy + 8, 22);
      ctx.fillStyle = i % 2 ? '#8d99a6' : '#a7b3bf';
      roundRect(ctx, sx - 13, sy - 52 - (i % 3) * 10, 26, 60 + (i % 3) * 10, 7); ctx.fill();
      ctx.fillStyle = '#f2b33d'; ctx.beginPath(); ctx.arc(sx, sy - 34, 4, 0, 7); ctx.fill();
    }
    const pulse = 0.6 + Math.sin(t * 2.4) * 0.25;
    const glow = ctx.createRadialGradient(x, y - 30, 4, x, y - 30, 120);
    glow.addColorStop(0, `rgba(255,190,70,${0.55 * pulse})`); glow.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 30, 120, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, y - 34, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = '#f28c28'; ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.28 + t * 0.25;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 24, y - 34 + Math.sin(a) * 24);
      ctx.lineTo(x + Math.cos(a) * 36, y - 34 + Math.sin(a) * 36); ctx.stroke();
    }
  } else if (mark.id === 'cave') {
    shadow(ctx, x, y + 44, 92);
    ctx.fillStyle = '#6e7a86'; ctx.beginPath(); ctx.ellipse(x, y, 104, 72, 0, Math.PI, 7); ctx.fill();
    ctx.fillStyle = '#59656f'; ctx.beginPath(); ctx.ellipse(x - 30, y - 18, 62, 48, 0, Math.PI, 7); ctx.fill();
    ctx.fillStyle = '#141c26'; ctx.beginPath(); ctx.ellipse(x, y + 6, 38, 46, 0, 0, 7); ctx.fill();
    for (const [dx, dy, s] of [[-66, 18, 1], [62, 22, 0.8], [-44, -34, 0.7], [48, -28, 0.9]]) {
      ctx.fillStyle = '#9be7ff'; ctx.beginPath();
      ctx.moveTo(x + dx, y + dy - 26 * s); ctx.lineTo(x + dx + 10 * s, y + dy + 8 * s); ctx.lineTo(x + dx - 10 * s, y + dy + 8 * s); ctx.closePath(); ctx.fill();
    }
  } else if (mark.id === 'oasis') {
    ctx.fillStyle = '#4fa8c9'; ctx.beginPath(); ctx.ellipse(x, y + 26, 92, 42, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y + 26, 58 + Math.sin(t * 1.4) * 5, 24, 0, 0, 7); ctx.stroke();
  }
  // Name plate, readable at a glance.
  ctx.font = `700 15px ${FONT}`;
  const w = ctx.measureText(mark.name).width + 22;
  panel(ctx, x - w / 2, y - 158, w, 26);
  text(ctx, `${mark.icon} ${mark.name}`, x, y - 144, 15, PALETTE.paper, 'center', 700);
}

function drawNode(ctx, node, x, y, time) {
  if (!node.ready) { ctx.fillStyle = 'rgba(60,80,50,0.5)'; ctx.beginPath(); ctx.ellipse(x, y, 12, 5, 0, 0, 7); ctx.fill(); return; }
  const bob = Math.sin(time * 2.6 + node.x * 0.05) * 2;
  if (node.kind === 'herb') {
    ctx.strokeStyle = '#3d7a35'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + i * 7, y - 16, x + i * 10, y - 26 - Math.abs(i) * -3); ctx.stroke(); }
    ctx.fillStyle = '#ff8c42';
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(x + i * 11, y - 28 + bob, 5.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,160,60,0.35)'; ctx.beginPath(); ctx.arc(x, y - 24, 19 + bob, 0, 7); ctx.fill();
  } else if (node.kind === 'berry') {
    ctx.fillStyle = '#35734a'; ctx.beginPath(); ctx.arc(x, y - 12, 19, 0, 7); ctx.arc(x - 15, y - 4, 13, 0, 7); ctx.arc(x + 15, y - 4, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#d64570';
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(x + (hash(node.x, i) - 0.5) * 32, y - 16 + hash(i, node.y) * 18, 3.6, 0, 7); ctx.fill(); }
  } else if (node.kind === 'wood') {
    ctx.fillStyle = '#8a5a34'; roundRect(ctx, x - 22, y - 10, 44, 13, 6); ctx.fill();
    ctx.fillStyle = '#a06a3c'; roundRect(ctx, x - 18, y - 22, 40, 13, 6); ctx.fill();
    ctx.fillStyle = '#e8c898'; ctx.beginPath(); ctx.ellipse(x + 22, y - 4, 6, 6, 0, 0, 7); ctx.fill();
  } else if (node.kind === 'stone') {
    ctx.fillStyle = '#8d99a6'; ctx.beginPath(); ctx.moveTo(x - 20, y + 6); ctx.lineTo(x - 8, y - 18); ctx.lineTo(x + 12, y - 22); ctx.lineTo(x + 22, y + 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a7b3bf'; ctx.beginPath(); ctx.moveTo(x - 8, y - 18); ctx.lineTo(x + 12, y - 22); ctx.lineTo(x + 6, y + 6); ctx.lineTo(x - 10, y + 6); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(120,220,255,0.35)'; ctx.beginPath(); ctx.arc(x, y - 14, 24 + bob, 0, 7); ctx.fill();
    ctx.fillStyle = '#9be7ff';
    for (const [dx, s] of [[-9, 0.75], [4, 1], [14, 0.6]]) {
      ctx.beginPath(); ctx.moveTo(x + dx, y - 34 * s + bob); ctx.lineTo(x + dx + 8 * s, y + 4); ctx.lineTo(x + dx - 8 * s, y + 4); ctx.closePath(); ctx.fill();
    }
  }
}

function drawPerson(ctx, x, y, opts) {
  const { color, face = 1, walk = 0, scale = 1, hood = null, name = null, elder = false } = opts;
  shadow(ctx, x, y + 4, 19 * scale);
  const stepSwing = Math.sin(walk) * 7 * scale;
  ctx.strokeStyle = '#3a2e28'; ctx.lineWidth = 6 * scale; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 5 * scale, y - 14 * scale); ctx.lineTo(x - 5 * scale + stepSwing, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 5 * scale, y - 14 * scale); ctx.lineTo(x + 5 * scale - stepSwing, y); ctx.stroke();
  // Cloak body.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 14 * scale, y - 8 * scale);
  ctx.quadraticCurveTo(x - 16 * scale, y - 38 * scale, x, y - 42 * scale);
  ctx.quadraticCurveTo(x + 16 * scale, y - 38 * scale, x + 14 * scale, y - 8 * scale);
  ctx.quadraticCurveTo(x, y - 2 * scale, x - 14 * scale, y - 8 * scale);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,247,230,0.85)'; ctx.fillRect(x - 12 * scale, y - 22 * scale, 24 * scale, 4 * scale);
  // Head + hood / hair.
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(x, y - 50 * scale, 11 * scale, 0, 7); ctx.fill();
  ctx.fillStyle = hood || '#5d3a22';
  ctx.beginPath(); ctx.arc(x, y - 54 * scale, 11.5 * scale, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  if (elder) { ctx.fillStyle = '#eef3f7'; ctx.beginPath(); ctx.ellipse(x, y - 40 * scale, 7 * scale, 10 * scale, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#26303c';
  ctx.beginPath(); ctx.arc(x + face * 4 * scale, y - 50 * scale, 1.7 * scale, 0, 7); ctx.fill();
  if (name) {
    ctx.font = `700 13px ${FONT}`;
    const w = ctx.measureText(name).width + 16;
    panel(ctx, x - w / 2, y - 92 * scale, w, 21);
    text(ctx, name, x, y - 81 * scale, 13, PALETTE.paper, 'center', 700);
  }
}

function drawEnemy(ctx, game, enemy, x, y) {
  const spec = ENEMY_KINDS[enemy.kind];
  const flash = enemy.flash > 0;
  shadow(ctx, x, y + 4, spec.radius * 1.05);
  const hop = Math.abs(Math.sin(enemy.walk)) * (enemy.kind === 'slime' ? 9 : 3);
  if (enemy.kind === 'slime') {
    ctx.fillStyle = flash ? '#ffffff' : spec.color;
    ctx.beginPath(); ctx.ellipse(x, y - 14 - hop, 23, 19 - hop * 0.4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(x - 8, y - 26 - hop, 8, 5, -0.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#1d3320';
    ctx.beginPath(); ctx.arc(x - 7, y - 16 - hop, 3, 0, 7); ctx.arc(x + 7, y - 16 - hop, 3, 0, 7); ctx.fill();
    ctx.strokeStyle = '#1d3320'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x, y - 8 - hop, 6, 0.25, Math.PI - 0.25); ctx.stroke();
  } else if (enemy.kind === 'wolf') {
    const dir = game.player.x >= enemy.x ? 1 : -1;
    ctx.fillStyle = flash ? '#ffffff' : spec.color;
    ctx.beginPath(); ctx.ellipse(x, y - 20 - hop, 27, 15, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x + dir * 27, y - 30 - hop, 13, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + dir * 20, y - 40 - hop); ctx.lineTo(x + dir * 25, y - 54 - hop); ctx.lineTo(x + dir * 31, y - 40 - hop); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = flash ? '#fff' : spec.color; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - dir * 26, y - 26 - hop); ctx.quadraticCurveTo(x - dir * 42, y - 38 - hop, x - dir * 46, y - 20 - hop); ctx.stroke();
    ctx.lineWidth = 6;
    for (const lx of [-16, 14]) { ctx.beginPath(); ctx.moveTo(x + lx, y - 12); ctx.lineTo(x + lx + Math.sin(enemy.walk + lx) * 6, y); ctx.stroke(); }
    ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.arc(x + dir * 31, y - 32 - hop, 2.6, 0, 7); ctx.fill();
  } else if (enemy.kind === 'skeleton') {
    ctx.strokeStyle = flash ? '#ffffff' : spec.color; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(x + s * 5, y - 22); ctx.lineTo(x + s * 8 + Math.sin(enemy.walk + s) * 5, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + s * 12, y - 44); ctx.lineTo(x + s * 22, y - 24 + Math.cos(enemy.walk + s) * 4); ctx.stroke();
    }
    ctx.fillStyle = flash ? '#ffffff' : spec.color;
    roundRect(ctx, x - 13, y - 52, 26, 32, 9); ctx.fill();
    ctx.strokeStyle = '#8d8570'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x - 10, y - 42 + i * 8); ctx.lineTo(x + 10, y - 42 + i * 8); ctx.stroke(); }
    ctx.fillStyle = flash ? '#ffffff' : '#f4eedd'; ctx.beginPath(); ctx.arc(x, y - 64, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#26303c';
    ctx.beginPath(); ctx.arc(x - 5, y - 65, 3.4, 0, 7); ctx.arc(x + 5, y - 65, 3.4, 0, 7); ctx.fill();
  } else { // Ember Warden — the boss
    const pulse = 1 + Math.sin(game.time * 3.2) * 0.04;
    const glow = ctx.createRadialGradient(x, y - 44, 8, x, y - 44, 110);
    glow.addColorStop(0, 'rgba(255,110,40,0.5)'); glow.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 44, 110, 0, 7); ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : '#3a2320';
    ctx.beginPath();
    ctx.moveTo(x - 36 * pulse, y); ctx.quadraticCurveTo(x - 44 * pulse, y - 84, x, y - 96);
    ctx.quadraticCurveTo(x + 44 * pulse, y - 84, x + 36 * pulse, y);
    ctx.quadraticCurveTo(x, y + 10, x - 36 * pulse, y); ctx.fill();
    ctx.strokeStyle = '#f28c28'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(x + s * 16, y - 92);
      ctx.quadraticCurveTo(x + s * 44, y - 112, x + s * 40, y - 138); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + s * 34, y - 56); ctx.lineTo(x + s * 56, y - 18 + Math.sin(enemy.walk + s) * 6); ctx.stroke();
    }
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(x - 10, y - 76, 4.4, 0, 7); ctx.arc(x + 10, y - 76, 4.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff8c42'; ctx.beginPath(); ctx.ellipse(x, y - 44, 13, 18 * pulse, 0, 0, 7); ctx.fill();
    text(ctx, '☠ EMBER WARDEN', x, y - 156, 17, '#ffb37a', 'center', 800);
  }
  // Health bar when hurt.
  if (enemy.hp < enemy.maxHp) {
    const w = enemy.kind === 'warden' ? 92 : 52, top = enemy.kind === 'warden' ? y - 142 : y - 84;
    ctx.fillStyle = 'rgba(10,16,24,0.7)'; roundRect(ctx, x - w / 2, top, w, 8, 4); ctx.fill();
    ctx.fillStyle = '#e5484d'; roundRect(ctx, x - w / 2 + 1, top + 1, (w - 2) * clamp(enemy.hp / enemy.maxHp, 0, 1), 6, 3); ctx.fill();
  }
}

function drawPlayer(ctx, game, x, y) {
  const p = game.player;
  if (p.hurtT > 0 && Math.floor(game.time * 18) % 2 === 0) ctx.globalAlpha = 0.45;
  drawPerson(ctx, x, y, { color: '#2f7d6b', face: p.face, walk: p.walk, hood: '#1f5c4e', scale: 1.12 });
  ctx.globalAlpha = 1;
  // Bow toward the mouse aim, quiver on the back.
  const bx = x + Math.cos(p.aim) * 24, by = y - 34 + Math.sin(p.aim) * 24;
  ctx.save(); ctx.translate(bx, by); ctx.rotate(p.aim);
  ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, 19, -1.15, 1.15); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,247,230,0.85)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(Math.cos(-1.15) * 19, Math.sin(-1.15) * 19);
  ctx.lineTo(Math.cos(1.15) * 19, Math.sin(1.15) * 19); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#b5522f'; roundRect(ctx, x - p.face * 17 - 5, y - 52, 10, 24, 4); ctx.fill();
  // Golden hero marker so the eye finds the character instantly.
  const bob = Math.sin(game.time * 3.4) * 3;
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.moveTo(x, y - 86 + bob); ctx.lineTo(x - 8, y - 100 + bob); ctx.lineTo(x + 8, y - 100 + bob); ctx.closePath(); ctx.fill();
}

function drawWorld(ctx, game, cam, viewW, viewH) {
  drawTerrain(ctx, game, cam, viewW, viewH);
  const inView = (x, y, pad = 160) => x - cam.x > -pad && y - cam.y > -pad && x - cam.x < viewW + pad && y - cam.y < viewH + pad;
  const drawables = [];
  for (const h of game.world.houses) if (inView(h.x, h.y)) drawables.push({ y: h.y + 40, draw: () => drawHouse(ctx, h, h.x - cam.x, h.y - cam.y) });
  for (const mark of LANDMARKS) {
    if (mark.id === 'village') continue;
    if (inView(mark.x, mark.y, 260)) drawables.push({ y: mark.y + 30, draw: () => drawLandmark(ctx, game, mark, mark.x - cam.x, mark.y - cam.y) });
  }
  const village = LANDMARKS[0];
  if (inView(village.x, village.y, 300)) {
    drawables.push({ y: village.y - 220, draw: () => {
      ctx.font = `700 15px ${FONT}`;
      const w = ctx.measureText(village.name).width + 22;
      panel(ctx, village.x - cam.x - w / 2, village.y - cam.y - 252, w, 26);
      text(ctx, `⌂ ${village.name}`, village.x - cam.x, village.y - cam.y - 238, 15, PALETTE.paper, 'center', 700);
      // Well + market bunting at the village heart.
      const x = village.x - cam.x, y = village.y - cam.y;
      shadow(ctx, x, y + 22, 34);
      ctx.fillStyle = '#8d99a6'; ctx.beginPath(); ctx.ellipse(x, y + 8, 30, 18, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#2f7396'; ctx.beginPath(); ctx.ellipse(x, y + 4, 22, 12, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#6b4630'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x - 26, y + 8); ctx.lineTo(x - 26, y - 42); ctx.moveTo(x + 26, y + 8); ctx.lineTo(x + 26, y - 42); ctx.stroke();
      ctx.fillStyle = '#b5522f'; ctx.beginPath(); ctx.moveTo(x - 36, y - 40); ctx.lineTo(x, y - 66); ctx.lineTo(x + 36, y - 40); ctx.closePath(); ctx.fill();
    } });
  }
  for (const t of game.world.trees) if (inView(t.x, t.y, 110)) drawables.push({ y: t.y, draw: () => drawTree(ctx, t, t.x - cam.x, t.y - cam.y, game.time) });
  for (const r of game.world.rocks) if (inView(r.x, r.y, 90)) drawables.push({ y: r.y, draw: () => {
    const x = r.x - cam.x, y = r.y - cam.y;
    shadow(ctx, x, y + 6, r.r * 1.15);
    ctx.fillStyle = '#8d99a6'; ctx.beginPath();
    ctx.moveTo(x - r.r, y + 6); ctx.lineTo(x - r.r * 0.4, y - r.r); ctx.lineTo(x + r.r * 0.6, y - r.r * 0.8); ctx.lineTo(x + r.r, y + 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a7b3bf'; ctx.beginPath();
    ctx.moveTo(x - r.r * 0.4, y - r.r); ctx.lineTo(x + r.r * 0.6, y - r.r * 0.8); ctx.lineTo(x + r.r * 0.2, y + 6); ctx.lineTo(x - r.r * 0.3, y + 6); ctx.closePath(); ctx.fill();
    if (r.crystal) { ctx.fillStyle = '#9be7ff'; ctx.beginPath(); ctx.moveTo(x, y - r.r - 16); ctx.lineTo(x + 7, y - r.r + 4); ctx.lineTo(x - 7, y - r.r + 4); ctx.closePath(); ctx.fill(); }
  } });
  for (const node of game.world.nodes) if (inView(node.x, node.y, 80)) drawables.push({ y: node.y, draw: () => drawNode(ctx, node, node.x - cam.x, node.y - cam.y, game.time) });
  for (const shard of game.world.shards) if (!shard.taken && inView(shard.x, shard.y, 120)) drawables.push({ y: shard.y, draw: () => {
    const x = shard.x - cam.x, y = shard.y - cam.y + Math.sin(game.time * 2.2) * 5;
    const glow = ctx.createRadialGradient(x, y - 26, 3, x, y - 26, 64);
    glow.addColorStop(0, 'rgba(255,209,102,0.85)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 26, 64, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath();
    ctx.moveTo(x, y - 58); ctx.lineTo(x + 15, y - 26); ctx.lineTo(x, y + 2); ctx.lineTo(x - 15, y - 26); ctx.closePath(); ctx.fill();
    text(ctx, '☀ SUN SHARD', x, y - 76, 14, '#ffe9a8', 'center', 800);
  } });
  for (const npc of game.world.npcs) if (inView(npc.x, npc.y, 110)) drawables.push({ y: npc.y, draw: () =>
    drawPerson(ctx, npc.x - cam.x, npc.y - cam.y, { color: npc.color, face: npc.face, walk: npc.walk, name: npc.name, elder: npc.elder }) });
  for (const enemy of game.world.enemies) if (enemy.alive && inView(enemy.x, enemy.y, 180)) drawables.push({ y: enemy.y, draw: () => drawEnemy(ctx, game, enemy, enemy.x - cam.x, enemy.y - cam.y) });
  drawables.push({ y: game.player.y, draw: () => drawPlayer(ctx, game, game.player.x - cam.x, game.player.y - cam.y) });
  drawables.sort((a, b) => a.y - b.y).forEach((d) => d.draw());

  // Arrows, particles, floating text.
  ctx.strokeStyle = '#fff7e6'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const a of game.arrows) {
    const ang = Math.atan2(a.vy, a.vx);
    ctx.beginPath(); ctx.moveTo(a.x - cam.x - Math.cos(ang) * 16, a.y - cam.y - Math.sin(ang) * 16);
    ctx.lineTo(a.x - cam.x, a.y - cam.y); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(a.x - cam.x, a.y - cam.y, 3.4, 0, 7); ctx.fill();
  }
  for (const pt of game.particles) {
    ctx.globalAlpha = 1 - pt.t / pt.life; ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of game.floaters) text(ctx, f.text, f.x - cam.x, f.y - cam.y, 17, f.color, 'center', 800);

  // Objective beacon: a column of light on the current task, visible far off.
  const target = questTarget(game);
  const tx = target.x - cam.x, ty = target.y - cam.y;
  if (game.phase === 'play' && tx > -80 && ty > -80 && tx < viewW + 80 && ty < viewH + 80) {
    const beam = ctx.createLinearGradient(0, ty - 190, 0, ty);
    beam.addColorStop(0, 'rgba(255,209,102,0)'); beam.addColorStop(1, 'rgba(255,209,102,0.5)');
    ctx.fillStyle = beam; ctx.fillRect(tx - 13, ty - 190, 26, 190);
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(tx, ty, 30 + Math.sin(game.time * 3.4) * 6, 13, 0, 0, 7); ctx.stroke();
    text(ctx, '◆', tx, ty - 196 + Math.sin(game.time * 3.4) * 5, 24, PALETTE.gold, 'center', 800);
  }
}

function drawSky(ctx, game, viewW, viewH) {
  const light = daylight(game.timeOfDay);
  if (light < 0.98) {
    ctx.fillStyle = `rgba(12,18,52,${(1 - light) * 0.52})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }
  // Dawn / dusk warmth.
  const warm = Math.max(0, 1 - Math.abs(light - 0.45) * 3.2);
  if (warm > 0.05) { ctx.fillStyle = `rgba(255,130,60,${warm * 0.13})`; ctx.fillRect(0, 0, viewW, viewH); }
  // Fireflies at night, rain streaks, snow in the snowfields.
  if (light < 0.4) {
    ctx.fillStyle = 'rgba(255,240,160,0.85)';
    for (let i = 0; i < 36; i++) {
      const x = (hash(i, 3) * viewW + Math.sin(game.time * 0.7 + i * 2.1) * 26 + viewW) % viewW;
      const y = (hash(i, 5) * viewH + Math.cos(game.time * 0.9 + i) * 18 + viewH) % viewH;
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(game.time * 1.7 + i));
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const snowing = biomeAt(game.player.x, game.player.y) === 'snow';
  if (game.weather === 'rain' || snowing) {
    ctx.strokeStyle = snowing ? 'rgba(255,255,255,0.85)' : 'rgba(170,210,255,0.55)';
    ctx.lineWidth = snowing ? 2.6 : 1.6; ctx.lineCap = 'round';
    for (let i = 0; i < 110; i++) {
      const speed = snowing ? 55 : 620;
      const x = (hash(i, 9) * (viewW + 200) + game.time * (snowing ? 26 : 130)) % (viewW + 200) - 100;
      const y = (hash(i, 13) * viewH + game.time * speed) % (viewH + 40) - 20;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (snowing ? 2 : 5), y + (snowing ? 3 : 17)); ctx.stroke();
    }
  }
  const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.42, viewW / 2, viewH / 2, viewH * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(8,12,20,0.34)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, viewW, viewH);
}

function drawMinimap(ctx, game, x, y, w, h, big = false) {
  const sx = (wx) => x + (wx / WORLD.width) * w, sy = (wy) => y + (wy / WORLD.height) * h;
  panel(ctx, x - 8, y - 8, w + 16, h + 16);
  ctx.save(); roundRect(ctx, x, y, w, h, 8); ctx.clip();
  ctx.fillStyle = BIOME_FILL.meadow; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = BIOME_FILL.forest; ctx.fillRect(x, y, w * 0.37, h * 0.44);
  ctx.fillStyle = BIOME_FILL.highland; ctx.fillRect(x + w * 0.3, y, w * 0.45, h * 0.27);
  ctx.fillStyle = BIOME_FILL.snow; ctx.fillRect(x + w * 0.69, y, w * 0.31, h * 0.37);
  ctx.fillStyle = BIOME_FILL.desert; ctx.fillRect(x + w * 0.7, y + h * 0.36, w * 0.3, h * 0.64);
  ctx.fillStyle = BIOME_FILL.lake;
  ctx.beginPath(); ctx.ellipse(sx(LAKE.x), sy(LAKE.y), (LAKE.rx / WORLD.width) * w, (LAKE.ry / WORLD.height) * h, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e8d3a0'; ctx.lineWidth = big ? 5 : 3; ctx.lineJoin = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([rx, ry], i) => i ? ctx.lineTo(sx(rx), sy(ry)) : ctx.moveTo(sx(rx), sy(ry)));
    ctx.stroke();
  }
  // Dotted route from hero to the current task.
  const target = questTarget(game);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = big ? 4 : 3; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx(game.player.x), sy(game.player.y)); ctx.lineTo(sx(target.x), sy(target.y)); ctx.stroke();
  ctx.setLineDash([]);
  for (const mark of LANDMARKS) {
    const seen = game.discovered.has(mark.id) || big;
    ctx.fillStyle = seen ? '#fff7e6' : 'rgba(255,247,230,0.45)';
    ctx.beginPath(); ctx.arc(sx(mark.x), sy(mark.y), big ? 6 : 4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#17202b'; ctx.lineWidth = 1.6; ctx.stroke();
    if (big) text(ctx, `${mark.icon} ${mark.name}`, sx(mark.x), sy(mark.y) - 16, 15, PALETTE.paper, 'center', 700);
  }
  // Objective diamond + hero arrow.
  ctx.fillStyle = PALETTE.gold;
  ctx.save(); ctx.translate(sx(target.x), sy(target.y)); ctx.rotate(Math.PI / 4);
  const s = big ? 9 : 7; ctx.fillRect(-s / 2, -s / 2, s, s); ctx.restore();
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#17202b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx(game.player.x), sy(game.player.y), big ? 8 : 6, 0, 7); ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, big ? 'MAP OF THE WILDS — Tab to close' : 'WILDS MAP', x + w / 2, y - 22, big ? 17 : 13, PALETTE.paper, 'center', 800);
}

function bar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = 'rgba(10,16,24,0.72)'; roundRect(ctx, x, y, w, 17, 8); ctx.fill();
  ctx.fillStyle = color; roundRect(ctx, x + 2, y + 2, Math.max(0, (w - 4) * clamp(frac, 0, 1)), 13, 6); ctx.fill();
  text(ctx, label, x + w / 2, y + 9, 12.5, '#ffffff', 'center', 800);
}

function drawHud(ctx, game, viewW, viewH) {
  const p = game.player, quest = QUESTS[game.quest];
  // Quest tracker, top-left.
  panel(ctx, 16, 16, 392, 92);
  text(ctx, `◆ QUEST ${Math.min(game.quest + 1, 6)}/6 — ${quest.title}`, 32, 40, 19, PALETTE.gold, 'left', 800);
  text(ctx, quest.text, 32, 68, 15.5, PALETTE.paper);
  const target = questTarget(game);
  const metres = Math.round(Math.hypot(p.x - target.x, p.y - target.y) / 10);
  const progress = quest.need ? ` · ${game.questCount}/${quest.need}` : '';
  text(ctx, `Route → ${target.label} · ${metres} m${progress}`, 32, 92, 14.5, '#a7e08a', 'left', 700);

  // Clock, weather, biome — under the minimap.
  drawMinimap(ctx, game, viewW - 232, 44, 200, 141);
  const light = daylight(game.timeOfDay);
  const skyIcon = light > 0.6 ? '☀' : light > 0.3 ? '🌇' : '☾';
  panel(ctx, viewW - 288, 198, 264, 40);
  text(ctx, `${skyIcon} ${clockLabel(game.timeOfDay)} · ${game.weather === 'rain' ? '🌧 Rain' : 'Clear'} · ${biomeName(game)}`,
    viewW - 156, 218, 13.5, PALETTE.paper, 'center', 700);

  // Compass strip, top-centre.
  const cx = viewW / 2;
  panel(ctx, cx - 170, 16, 340, 36);
  text(ctx, 'N', cx, 34, 16, PALETTE.paper, 'center', 800);
  for (const mark of LANDMARKS) {
    const ang = Math.atan2(mark.x - p.x, -(mark.y - p.y));
    const offset = clamp(ang / Math.PI, -1, 1) * 150;
    if (Math.abs(ang) < 1.9) text(ctx, mark.icon, cx + offset, 34, 15, PALETTE.gold, 'center', 700);
  }
  const tAng = Math.atan2(target.x - p.x, -(target.y - p.y));
  text(ctx, '◆', cx + clamp(tAng / Math.PI, -1, 1) * 150, 34, 17, '#a7e08a', 'center', 800);

  // Vitals, bottom-left.
  panel(ctx, 16, viewH - 126, 300, 112);
  text(ctx, `⚔ Hero · Level ${p.level}`, 32, viewH - 94, 17, PALETTE.paper, 'left', 800);
  text(ctx, `🪙 ${game.inventory.coins}`, 300, viewH - 94, 16, PALETTE.gold, 'right', 800);
  bar(ctx, 32, viewH - 76, 268, p.hp / 100, PALETTE.hp, `HP ${Math.ceil(p.hp)} / 100`);
  bar(ctx, 32, viewH - 52, 268, p.stamina / 100, PALETTE.stamina, 'Stamina — Shift sprint · Space dash');
  bar(ctx, 32, viewH - 28, 268, p.xp / (60 + (p.level - 1) * 45), PALETTE.xp, `XP ${p.xp}`);

  // Inventory hotbar, bottom-centre.
  const items = [
    ['🌿', 'Herb', game.inventory.herb], ['🫐', 'Berry', game.inventory.berry],
    ['🪵', 'Wood', game.inventory.wood], ['🪨', 'Stone', game.inventory.stone],
    ['💎', 'Crystal', game.inventory.crystal], ['🧪', 'Potion', game.inventory.potion],
    ['☀', 'Shards', `${game.shards}/3`],
  ];
  const slot = 66, totalW = items.length * slot + 16, hx = viewW / 2 - totalW / 2, hy = viewH - 92;
  panel(ctx, hx, hy, totalW, 76);
  items.forEach(([icon, label, count], i) => {
    const x = hx + 8 + i * slot;
    ctx.fillStyle = 'rgba(255,247,230,0.1)'; roundRect(ctx, x, hy + 8, slot - 8, 60, 9); ctx.fill();
    text(ctx, icon, x + (slot - 8) / 2, hy + 28, 24, PALETTE.paper, 'center');
    text(ctx, `${label} ${count}`, x + (slot - 8) / 2, hy + 56, 11.5, PALETTE.paper, 'center', 700);
  });

  panel(ctx, viewW - 292, viewH - 92, 276, 76);
  text(ctx, 'WASD move · Mouse aim · Click shoot', viewW - 154, viewH - 68, 13.5, PALETTE.paper, 'center', 700);
  text(ctx, 'E talk/gather · C brew · Q potion', viewW - 154, viewH - 44, 13.5, PALETTE.paper, 'center', 700);
  text(ctx, 'Tab big map · M mute · saves itself', viewW - 154, viewH - 24, 13, 'rgba(255,247,230,0.85)', 'center', 600);

  // Boss bar.
  const warden = game.world.enemies.find((e) => e.kind === 'warden');
  if (warden && warden.alive && Math.hypot(p.x - warden.x, p.y - warden.y) < 620) {
    panel(ctx, cx - 260, 64, 520, 52);
    text(ctx, '☠ THE EMBER WARDEN', cx, 82, 17, '#ffb37a', 'center', 800);
    bar(ctx, cx - 240, 94, 480, warden.hp / warden.maxHp, '#e25822', `${Math.ceil(warden.hp)} HP`);
  }

  if (game.messageT > 0 && game.message) {
    ctx.font = `700 19px ${FONT}`;
    const w = ctx.measureText(game.message).width + 44;
    panel(ctx, cx - w / 2, viewH - 168, w, 42);
    text(ctx, game.message, cx, viewH - 146, 19, PALETTE.paper, 'center', 700);
  }
  if (game.dialogue) {
    panel(ctx, cx - 380, viewH - 268, 760, 86);
    text(ctx, game.dialogue.name, cx - 356, viewH - 242, 18, PALETTE.gold, 'left', 800);
    text(ctx, `“${game.dialogue.text}”`, cx - 356, viewH - 212, 16.5, PALETTE.paper);
    text(ctx, 'E — talk again · walk away to close', cx + 356, viewH - 242, 13, 'rgba(255,247,230,0.75)', 'right');
  }
  if (game.mapOpen) {
    ctx.fillStyle = 'rgba(10,16,24,0.72)'; ctx.fillRect(0, 0, viewW, viewH);
    const mw = Math.min(viewW - 160, 980), mh = mw * (WORLD.height / WORLD.width);
    drawMinimap(ctx, game, viewW / 2 - mw / 2, viewH / 2 - mh / 2 + 16, mw, mh, true);
  }
}

function drawTitle(ctx, game, viewW, viewH) {
  const grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, 'rgba(16,28,48,0.62)'); grad.addColorStop(0.55, 'rgba(16,28,48,0.18)');
  grad.addColorStop(1, 'rgba(10,18,30,0.72)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, viewW, viewH);
  const cx = viewW / 2;
  text(ctx, '☀', cx, 108, 54, PALETTE.gold, 'center', 800);
  text(ctx, 'SUNSPIRE WILDS', cx, 176, 76, '#fff7e6', 'center', 900);
  text(ctx, 'An open-world adventure — cross meadows, pine forest, dunes and snowfields,', cx, 228, 20, '#ffe9c4', 'center', 600);
  text(ctx, 'help Emberbrook Village, gather the three sun shards, and face the Ember Warden.', cx, 256, 20, '#ffe9c4', 'center', 600);
  const features = ['🗺 8 landmarks · route', '⚔ Bow combat · AI foes', '☀ Day-night · weather', '🌿 Gather · brew · level'];
  features.forEach((f, i) => {
    const x = cx - 470 + i * 240;
    panel(ctx, x, 292, 224, 44);
    text(ctx, f, x + 112, 314, 15.5, PALETTE.paper, 'center', 700);
  });
  panel(ctx, cx - 330, 364, 660, 118);
  text(ctx, 'WASD / arrows — move        Mouse — aim        Click — shoot arrow', cx, 394, 17, PALETTE.paper, 'center', 700);
  text(ctx, 'E — talk & gather     Shift — sprint     Space — dash     Tab — big map', cx, 424, 17, PALETTE.paper, 'center', 700);
  text(ctx, 'C — brew potion     Q — drink potion     M — mute     Progress saves itself', cx, 454, 17, PALETTE.paper, 'center', 700);
  const pulse = 1 + Math.sin(game.time * 3) * 0.03;
  ctx.save(); ctx.translate(cx, 548); ctx.scale(pulse, pulse);
  roundRect(ctx, -190, -34, 380, 68, 16);
  ctx.fillStyle = '#e25822'; ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '▶  ENTER THE WILDS', 0, 1, 26, '#ffffff', 'center', 900);
  ctx.restore();
  text(ctx, 'or press Enter — a saved journey continues where you left it', cx, 606, 15, 'rgba(255,247,230,0.9)', 'center', 600);
}

function drawEndCard(ctx, game, viewW, viewH) {
  ctx.fillStyle = 'rgba(10,16,28,0.58)'; ctx.fillRect(0, 0, viewW, viewH);
  const cx = viewW / 2, cy = viewH / 2, won = game.phase === 'won';
  panel(ctx, cx - 360, cy - 230, 720, 460);
  text(ctx, won ? '☀' : '☾', cx, cy - 168, 58, won ? PALETTE.gold : '#9be7ff', 'center', 800);
  text(ctx, won ? 'DAWN RESTORED!' : 'THE WILDS CLAIM YOU', cx, cy - 104, 46, PALETTE.paper, 'center', 900);
  text(ctx, won
    ? 'The Ember Warden falls, and sunlight pours over Sunspire once more.'
    : 'You wake at Emberbrook Village, pockets lighter but wiser.', cx, cy - 58, 18, '#ffe9c4', 'center', 600);
  const stats = [
    ['Quests complete', `${Math.min(game.quest, 6)} / 6`],
    ['Sun shards', `${game.shards} / 3`],
    ['Monsters defeated', `${game.kills}`],
    ['Hero level', `${game.player.level}`],
    ['Coins', `${game.inventory.coins}`],
    ['Landmarks found', `${game.discovered.size} / ${LANDMARKS.length}`],
  ];
  stats.forEach(([label, value], i) => {
    const x = cx - 300 + (i % 3) * 210, y = cy + 6 + Math.floor(i / 3) * 86;
    ctx.fillStyle = 'rgba(255,247,230,0.1)'; roundRect(ctx, x, y, 190, 72, 12); ctx.fill();
    text(ctx, value, x + 95, y + 26, 28, PALETTE.gold, 'center', 900);
    text(ctx, label, x + 95, y + 54, 14, PALETTE.paper, 'center', 700);
  });
  roundRect(ctx, cx - 210, cy + 150, 420, 58, 14);
  ctx.fillStyle = '#e25822'; ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, won ? '▶  KEEP ROAMING (Enter)' : '▶  RISE AGAIN (Enter)', cx, cy + 180, 22, '#ffffff', 'center', 900);
}

export function render(ctx, game, viewW, viewH) {
  const cam = cameraFor(game, viewW, viewH);
  drawWorld(ctx, game, cam, viewW, viewH);
  drawSky(ctx, game, viewW, viewH);
  if (game.phase === 'title') { drawTitle(ctx, game, viewW, viewH); return; }
  drawHud(ctx, game, viewW, viewH);
  if (game.phase === 'won' || game.phase === 'dead') drawEndCard(ctx, game, viewW, viewH);
}
