// Sunspire Wilds — the land itself: biomes, roads, lake, landmarks,
// scattered trees and rocks, resource nodes, villagers and monsters.
// Everything is placed from one seed, so every visit (and every test and
// screenshot) walks the same world.
import { WORLD, LANDMARKS, ENEMY_KINDS } from './config.js';

/** Small deterministic PRNG (mulberry32) — same seed, same wilds. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LAKE = { x: 1750, y: 1650, rx: 430, ry: 270 };
// The road a hero walks: village → windmill → tower → summit, with
// branches to the harbour, oasis, shrine and cave.
export const ROADS = [
  [[620, 1780], [900, 1620], [1180, 1420], [1400, 1150], [1620, 880], [1830, 640], [2050, 420]],
  [[1180, 1420], [1500, 1420], [1900, 1500], [2380, 1780]],
  [[2050, 420], [2450, 460], [2820, 520]],
  [[2380, 1780], [2680, 1520], [2860, 1280]],
  [[620, 1780], [660, 1200], [760, 620]],
  [[1620, 880], [2200, 900], [2860, 1280]],
];

export function biomeAt(x, y) {
  const lakeD = ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2;
  if (lakeD < 1) return 'lake';
  if (x > 2350 && y < 900) return 'snow';
  if (x > 2400 && y >= 900) return 'desert';
  if (x < 1250 && y < 1050) return 'forest';
  if (y < 650) return 'highland';
  if (x > 1500 && y > 1250 && lakeD < 2.4) return 'shore';
  return 'meadow';
}

export function distToRoads(x, y) {
  let best = Infinity;
  for (const road of ROADS) {
    for (let i = 0; i + 1 < road.length; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      best = Math.min(best, Math.hypot(x - (ax + dx * t), y - (ay + dy * t)));
    }
  }
  return best;
}

const HOUSES = [
  { x: 470, y: 1680, w: 110, h: 84, roof: '#b5522f', name: 'Maren’s Cottage' },
  { x: 700, y: 1660, w: 120, h: 88, roof: '#7a4a8c', name: 'Smithy' },
  { x: 500, y: 1880, w: 104, h: 80, roof: '#2f6f8f', name: 'Fisher’s Hut' },
  { x: 730, y: 1890, w: 116, h: 84, roof: '#c28a2e', name: 'Merchant Stall' },
  { x: 2320, y: 1660, w: 110, h: 82, roof: '#2f6f8f', name: 'Harbour House' },
  { x: 2500, y: 1860, w: 104, h: 80, roof: '#b5522f', name: 'Dock Store' },
];

function scatter(rng, count, accept) {
  const out = [];
  for (let tries = 0; out.length < count && tries < count * 40; tries++) {
    const x = 70 + rng() * (WORLD.width - 140);
    const y = 70 + rng() * (WORLD.height - 140);
    if (accept(x, y)) out.push({ x, y, s: 0.8 + rng() * 0.55, v: rng() });
  }
  return out;
}

export function generateWorld(seed = 7) {
  const rng = mulberry32(seed);
  const clear = (x, y, roadGap = 78) =>
    biomeAt(x, y) !== 'lake' && distToRoads(x, y) > roadGap &&
    !HOUSES.some((h) => Math.abs(x - h.x) < 120 && Math.abs(y - h.y) < 110) &&
    !LANDMARKS.some((l) => Math.hypot(x - l.x, y - l.y) < 95);

  const trees = scatter(rng, 340, (x, y) => clear(x, y) && ['forest', 'meadow', 'highland', 'shore'].includes(biomeAt(x, y)))
    .map((t) => ({ ...t, kind: biomeAt(t.x, t.y) === 'forest' ? 'pine' : 'oak', r: 15 * t.s }));
  const pinesSnow = scatter(rng, 90, (x, y) => clear(x, y) && biomeAt(x, y) === 'snow')
    .map((t) => ({ ...t, kind: 'snowpine', r: 15 * t.s }));
  const palms = scatter(rng, 46, (x, y) => clear(x, y, 60) && biomeAt(x, y) === 'desert')
    .map((t) => ({ ...t, kind: 'palm', r: 12 * t.s }));
  const rocks = scatter(rng, 150, (x, y) => clear(x, y, 56))
    .map((t) => ({ ...t, r: 16 * t.s, crystal: biomeAt(t.x, t.y) === 'highland' || Math.hypot(t.x - 760, t.y - 620) < 320 }));
  const flowers = scatter(rng, 420, (x, y) => biomeAt(x, y) !== 'lake' && distToRoads(x, y) > 34);

  // Resource nodes the player gathers with E; they regrow after a while.
  const nodeKinds = [
    ['herb', 26, (x, y) => ['meadow', 'shore', 'forest'].includes(biomeAt(x, y))],
    ['berry', 20, (x, y) => ['meadow', 'forest'].includes(biomeAt(x, y))],
    ['wood', 16, (x, y) => ['forest', 'meadow'].includes(biomeAt(x, y))],
    ['stone', 14, (x, y) => ['highland', 'desert', 'snow'].includes(biomeAt(x, y))],
    ['crystal', 10, (x, y) => ['highland', 'snow'].includes(biomeAt(x, y))],
  ];
  const nodes = [];
  for (const [kind, count, where] of nodeKinds) {
    for (const p of scatter(rng, count, (x, y) => clear(x, y, 46) && where(x, y))) {
      nodes.push({ kind, x: p.x, y: p.y, s: p.s, ready: true, regrow: 0 });
    }
  }
  // A few guaranteed herbs near the village so quest one never stalls.
  for (const [x, y] of [[860, 1700], [950, 1560], [820, 1460], [1040, 1660], [900, 1330], [1120, 1520]]) {
    nodes.push({ kind: 'herb', x, y, s: 1, ready: true, regrow: 0 });
  }

  const npcs = [
    { name: 'Elder Maren', x: 620, y: 1740, homeX: 620, homeY: 1740, color: '#7a4a8c', elder: true },
    { name: 'Bram the Smith', x: 700, y: 1780, homeX: 700, homeY: 1780, color: '#8c5a2e' },
    { name: 'Fisher Lina', x: 540, y: 1820, homeX: 540, homeY: 1820, color: '#2f6f8f' },
    { name: 'Pip', x: 660, y: 1900, homeX: 660, homeY: 1900, color: '#57b96a' },
    { name: 'Merchant Sef', x: 760, y: 1840, homeX: 760, homeY: 1840, color: '#c28a2e' },
    { name: 'Fisher Lina', x: 2400, y: 1740, homeX: 2400, homeY: 1740, color: '#2f6f8f' },
  ].map((n) => ({ ...n, tx: n.x, ty: n.y, wait: rng() * 3, line: 0, face: 1, walk: 0 }));

  const spawns = [
    ['slime', 1050, 1500], ['slime', 1250, 1330], ['slime', 980, 1280], ['slime', 1400, 1520], ['slime', 1150, 1180],
    ['wolf', 700, 800], ['wolf', 950, 650], ['wolf', 520, 950], ['wolf', 1050, 900],
    ['skeleton', 2700, 1450], ['skeleton', 2950, 1050], ['skeleton', 2600, 700], ['skeleton', 3050, 1600],
    ['wolf', 1750, 700], ['skeleton', 1500, 500],
    ['warden', 2050, 470],
  ];
  const enemies = spawns.map(([kind, x, y], i) => ({
    id: i, kind, x, y, homeX: x, homeY: y,
    hp: ENEMY_KINDS[kind].hp, maxHp: ENEMY_KINDS[kind].hp,
    state: 'wander', tx: x, ty: y, wait: rng() * 2, attackCd: 0, flash: 0, walk: rng() * 9, alive: true,
  }));

  const shards = [
    { id: 'windmill', x: 1180, y: 1330, taken: false },
    { id: 'harbour', x: 2380, y: 1690, taken: false },
    { id: 'shrine', x: 2820, y: 450, taken: false },
  ];

  return {
    seed, trees: [...trees, ...pinesSnow, ...palms], rocks, flowers,
    houses: HOUSES.map((h) => ({ ...h })), nodes, npcs, enemies, shards,
    landmarks: LANDMARKS, brazierLit: false,
  };
}

/** Solid things a walking hero cannot pass: houses, tree trunks, rocks, lake. */
export function isBlocked(world, x, y, radius) {
  if (x < 40 + radius || y < 40 + radius || x > WORLD.width - 40 - radius || y > WORLD.height - 40 - radius) return true;
  const lakeD = ((x - LAKE.x) / (LAKE.rx - 6)) ** 2 + ((y - LAKE.y) / (LAKE.ry - 6)) ** 2;
  if (lakeD < 1) return true;
  for (const h of world.houses) {
    if (Math.abs(x - h.x) < h.w / 2 + radius - 4 && Math.abs(y - h.y) < h.h / 2 + radius - 4) return true;
  }
  for (const t of world.trees) if (Math.hypot(x - t.x, y - t.y) < t.r * 0.55 + radius) return true;
  for (const r of world.rocks) if (Math.hypot(x - r.x, y - r.y) < r.r * 0.8 + radius) return true;
  return false;
}
