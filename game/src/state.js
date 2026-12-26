// Sunspire Wilds — the living simulation, with no DOM in it: the hero,
// quest chain, NPC and monster AI, bow combat, day-night and weather,
// inventory and saving. The browser shell feeds it input; the tests feed
// it the same input and check the same rules.
import { PLAYER, QUESTS, LANDMARKS, ENEMY_KINDS, NPC_LINES, DAY_SECONDS } from './config.js';
import { generateWorld, isBlocked, biomeAt, mulberry32 } from './world.js';

export function newGame(seed = 7) {
  return {
    seed, world: generateWorld(seed), rng: mulberry32(seed * 977 + 13),
    phase: 'title', // title | play | dead | won
    time: 0, timeOfDay: 0.34, weather: 'clear', weatherT: 55,
    player: {
      x: 620, y: 1860, vx: 0, vy: 0, face: 1, walk: 0, aim: -Math.PI / 2,
      hp: PLAYER.maxHp, stamina: PLAYER.maxStamina, level: 1, xp: 0,
      arrowCd: 0, dashCd: 0, dashT: 0, hurtT: 0, dead: false,
    },
    inventory: { herb: 0, berry: 2, wood: 0, stone: 0, crystal: 0, potion: 1, coins: 0 },
    quest: 0, questCount: 0, kills: 0, slimeKills: 0, shards: 0,
    arrows: [], particles: [], floaters: [], dialogue: null, message: '', messageT: 0,
    mapOpen: false, discovered: new Set(['village']),
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** 0 = deep night, 1 = bright noon. Drives the renderer's sky tint. */
export function daylight(timeOfDay) {
  const sun = Math.sin((timeOfDay - 0.25) * Math.PI * 2);
  return clamp(0.5 + sun * 0.85, 0, 1);
}
export function clockLabel(timeOfDay) {
  const h = Math.floor(timeOfDay * 24), m = Math.floor((timeOfDay * 24 - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function questTarget(game) {
  if (game.quest === 1) {
    const herb = game.world.nodes.filter((n) => n.kind === 'herb' && n.ready)
      .sort((a, b) => dist(game.player, a) - dist(game.player, b))[0];
    if (herb) return { x: herb.x, y: herb.y, label: 'Ember herb' };
  }
  if (game.quest === 2) {
    const slime = game.world.enemies.filter((e) => e.kind === 'slime' && e.alive)
      .sort((a, b) => dist(game.player, a) - dist(game.player, b))[0];
    if (slime) return { x: slime.x, y: slime.y, label: 'Meadow slime' };
  }
  if (game.quest === 4) {
    const shard = game.world.shards.filter((s) => !s.taken)
      .sort((a, b) => dist(game.player, a) - dist(game.player, b))[0];
    if (shard) return { x: shard.x, y: shard.y, label: 'Sun shard' };
  }
  const id = QUESTS[game.quest].target;
  const mark = LANDMARKS.find((l) => l.id === id) || LANDMARKS[0];
  return { x: mark.x, y: mark.y, label: mark.name };
}

function say(game, text, seconds = 3.2) { game.message = text; game.messageT = seconds; }
function floater(game, x, y, text, color = '#fff7e6') {
  game.floaters.push({ x, y, text, color, t: 0 });
}
function burst(game, x, y, color, n = 12, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = game.rng() * Math.PI * 2, s = speed * (0.35 + game.rng());
    game.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, t: 0, life: 0.55 + game.rng() * 0.5, color, r: 2 + game.rng() * 3 });
  }
}

function advanceQuest(game, events) {
  game.quest += 1; game.questCount = 0;
  const q = QUESTS[game.quest];
  say(game, `Quest complete! Next: ${q.title}`, 4.5);
  events.push('quest');
  burst(game, game.player.x, game.player.y - 20, '#f2b33d', 26, 170);
  if (game.quest >= QUESTS.length - 1) { game.phase = 'won'; events.push('won'); }
}

function gainXp(game, amount, events) {
  const p = game.player;
  p.xp += amount;
  const need = 60 + (p.level - 1) * 45;
  if (p.xp >= need) {
    p.xp -= need; p.level += 1; p.hp = PLAYER.maxHp;
    floater(game, p.x, p.y - 44, `LEVEL ${p.level}!`, '#4f9dd8');
    burst(game, p.x, p.y, '#4f9dd8', 24, 160); events.push('level');
  }
}

/** E key: talk, gather, light the brazier — whatever is nearest. */
export function interact(game) {
  const events = [], p = game.player;
  const elder = game.world.npcs.find((n) => n.elder);
  const npc = game.world.npcs.filter((n) => dist(p, n) < PLAYER.interactRange)
    .sort((a, b) => dist(p, a) - dist(p, b))[0];
  if (npc) {
    const lines = NPC_LINES[npc.name] || ['Safe travels.'];
    game.dialogue = { name: npc.name, text: lines[npc.line % lines.length] };
    npc.line += 1; events.push('talk');
    if (npc === elder && game.quest === 0) advanceQuest(game, events);
    return events;
  }
  const tower = LANDMARKS.find((l) => l.id === 'tower');
  if (!game.world.brazierLit && Math.hypot(p.x - tower.x, p.y - tower.y) < 110) {
    game.world.brazierLit = true;
    burst(game, tower.x, tower.y - 90, '#f2b33d', 40, 200);
    say(game, 'The watchtower blazes — the whole valley can see it!', 4);
    events.push('brazier');
    if (game.quest === 3) advanceQuest(game, events);
    return events;
  }
  const node = game.world.nodes.filter((n) => n.ready && dist(p, n) < PLAYER.interactRange)
    .sort((a, b) => dist(p, a) - dist(p, b))[0];
  if (node) {
    node.ready = false; node.regrow = game.weather === 'rain' ? 22 : 40;
    game.inventory[node.kind] += 1;
    floater(game, node.x, node.y - 26, `+1 ${node.kind}`, '#a7e08a');
    burst(game, node.x, node.y, '#a7e08a', 8, 80); events.push('gather');
    if (node.kind === 'herb' && game.quest === 1) {
      game.questCount += 1;
      say(game, `Ember herbs ${game.questCount} / 5`);
      if (game.questCount >= 5) advanceQuest(game, events);
    }
  }
  return events;
}

export function craftPotion(game) {
  const inv = game.inventory;
  if (inv.herb >= 2 && inv.berry >= 1) {
    inv.herb -= 2; inv.berry -= 1; inv.potion += 1;
    say(game, 'Brewed a healing potion (Q to drink)');
    return ['craft'];
  }
  say(game, 'Potion needs 2 herbs + 1 berry');
  return [];
}

export function drinkPotion(game) {
  const p = game.player;
  if (game.inventory.potion > 0 && p.hp < PLAYER.maxHp) {
    game.inventory.potion -= 1;
    p.hp = clamp(p.hp + 45, 0, PLAYER.maxHp);
    floater(game, p.x, p.y - 40, '+45 HP', '#57b96a');
    burst(game, p.x, p.y, '#57b96a', 14, 90);
    return ['potion'];
  }
  return [];
}

function damageEnemy(game, enemy, amount, angle, events) {
  enemy.hp -= amount; enemy.flash = 0.14; enemy.state = 'chase';
  enemy.x += Math.cos(angle) * 14; enemy.y += Math.sin(angle) * 14;
  floater(game, enemy.x, enemy.y - 34, `-${amount}`, '#ffd166');
  burst(game, enemy.x, enemy.y, ENEMY_KINDS[enemy.kind].color, 8, 110);
  events.push('hit');
  if (enemy.hp <= 0 && enemy.alive) {
    enemy.alive = false; game.kills += 1;
    const spec = ENEMY_KINDS[enemy.kind];
    game.inventory.coins += spec.coins;
    floater(game, enemy.x, enemy.y - 52, `+${spec.coins} coins`, '#f2b33d');
    burst(game, enemy.x, enemy.y, '#f2b33d', 22, 170);
    gainXp(game, spec.xp, events); events.push('kill');
    if (enemy.kind === 'slime' && game.quest === 2) {
      game.slimeKills += 1; game.questCount = game.slimeKills;
      say(game, `Slimes defeated ${game.slimeKills} / 3`);
      if (game.slimeKills >= 3) advanceQuest(game, events);
    }
    if (enemy.kind === 'warden' && game.quest === 5) advanceQuest(game, events);
    else if (enemy.kind === 'warden') { game.phase = 'won'; events.push('won'); }
  }
}

function moveActor(game, actor, dx, dy, radius) {
  // Axis-separated movement, so sliding along a house wall feels natural.
  if (!isBlocked(game.world, actor.x + dx, actor.y, radius)) actor.x += dx;
  if (!isBlocked(game.world, actor.x, actor.y + dy, radius)) actor.y += dy;
}

function stepEnemy(game, enemy, dt, events) {
  if (!enemy.alive) return;
  const spec = ENEMY_KINDS[enemy.kind], p = game.player;
  enemy.flash = Math.max(0, enemy.flash - dt);
  enemy.attackCd = Math.max(0, enemy.attackCd - dt);
  const d = dist(p, enemy);
  const nightBoost = daylight(game.timeOfDay) < 0.35 ? 1.25 : 1;
  if (d < spec.aggro * nightBoost && game.phase === 'play') enemy.state = 'chase';
  else if (d > spec.aggro * 1.7) enemy.state = 'wander';

  let mx = 0, my = 0, speed = spec.speed * 0.35;
  if (enemy.state === 'chase') {
    speed = spec.speed * nightBoost;
    const a = Math.atan2(p.y - enemy.y, p.x - enemy.x);
    if (d > spec.radius + PLAYER.radius + 4) { mx = Math.cos(a); my = Math.sin(a); }
    else if (enemy.attackCd <= 0 && p.dashT <= 0) {
      enemy.attackCd = enemy.kind === 'warden' ? 0.9 : 1.15;
      p.hp -= spec.damage; p.hurtT = 0.35;
      floater(game, p.x, p.y - 42, `-${spec.damage}`, '#e5484d');
      burst(game, p.x, p.y, '#e5484d', 10, 120); events.push('hurt');
      if (p.hp <= 0) { p.hp = 0; p.dead = true; game.phase = 'dead'; events.push('dead'); }
    }
  } else {
    enemy.wait -= dt;
    if (enemy.wait <= 0) {
      enemy.tx = enemy.homeX + (game.rng() - 0.5) * 320;
      enemy.ty = enemy.homeY + (game.rng() - 0.5) * 320;
      enemy.wait = 2 + game.rng() * 3;
    }
    const a = Math.atan2(enemy.ty - enemy.y, enemy.tx - enemy.x);
    if (Math.hypot(enemy.tx - enemy.x, enemy.ty - enemy.y) > 18) { mx = Math.cos(a); my = Math.sin(a); }
  }
  if (mx || my) {
    enemy.walk += dt * speed * 0.055;
    moveActor(game, enemy, mx * speed * dt, my * speed * dt, spec.radius * 0.8);
  }
}

function stepNpc(game, npc, dt) {
  npc.wait -= dt;
  if (npc.wait <= 0) {
    npc.tx = npc.homeX + (game.rng() - 0.5) * 220;
    npc.ty = npc.homeY + (game.rng() - 0.5) * 180;
    npc.wait = 2.5 + game.rng() * 3.5;
  }
  const dx = npc.tx - npc.x, dy = npc.ty - npc.y, d = Math.hypot(dx, dy);
  if (d > 14 && dist(game.player, npc) > 56) {
    npc.face = dx >= 0 ? 1 : -1; npc.walk += dt * 7;
    moveActor(game, npc, (dx / d) * 52 * dt, (dy / d) * 52 * dt, 13);
  }
}

/**
 * One fixed step. input: {mx,my,sprint,dash,aim,shoot,interact,potion,craft}
 * Returns event names for sound: shoot, hit, kill, gather, talk, quest…
 */
export function step(game, input, dt) {
  const events = [], p = game.player;
  game.time += dt;
  game.timeOfDay = (game.timeOfDay + dt / DAY_SECONDS) % 1;
  game.messageT = Math.max(0, game.messageT - dt);

  // Weather turns slowly; snow is the desert-and-summit sky's own mood.
  game.weatherT -= dt;
  if (game.weatherT <= 0) {
    game.weatherT = 45 + game.rng() * 50;
    game.weather = game.rng() < 0.34 ? 'rain' : 'clear';
    if (game.weather === 'rain') say(game, 'Rain sweeps over the wilds…');
  }

  for (const node of game.world.nodes) {
    if (!node.ready) { node.regrow -= dt; if (node.regrow <= 0) node.ready = true; }
  }
  for (const mark of LANDMARKS) {
    if (Math.hypot(p.x - mark.x, p.y - mark.y) < 240 && !game.discovered.has(mark.id)) {
      game.discovered.add(mark.id);
      say(game, `Discovered: ${mark.name}`, 4); events.push('discover');
      gainXp(game, 15, events);
    }
  }

  if (game.phase === 'play' && !p.dead) {
    p.aim = input.aim ?? p.aim;
    p.arrowCd = Math.max(0, p.arrowCd - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.dashT = Math.max(0, p.dashT - dt);
    p.hurtT = Math.max(0, p.hurtT - dt);

    const len = Math.hypot(input.mx || 0, input.my || 0) || 1;
    const mx = (input.mx || 0) / len, my = (input.my || 0) / len;
    const moving = (input.mx || input.my);
    if (input.dash && p.dashCd <= 0 && p.stamina >= 25 && moving) {
      p.dashT = 0.18; p.dashCd = 0.85; p.stamina -= 25; events.push('dash');
      burst(game, p.x, p.y, '#fff7e6', 8, 70);
    }
    const sprinting = input.sprint && moving && p.stamina > 1;
    if (sprinting) p.stamina = Math.max(0, p.stamina - 26 * dt);
    else p.stamina = clamp(p.stamina + 20 * dt, 0, PLAYER.maxStamina);
    const speed = p.dashT > 0 ? PLAYER.dashSpeed : sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    if (moving) {
      p.face = mx !== 0 ? Math.sign(mx) : p.face;
      p.walk += dt * speed * 0.045;
      moveActor(game, p, mx * speed * dt, my * speed * dt, PLAYER.radius);
    }
    if (input.shoot && p.arrowCd <= 0) {
      p.arrowCd = PLAYER.arrowCooldown;
      game.arrows.push({
        x: p.x + Math.cos(p.aim) * 22, y: p.y - 8 + Math.sin(p.aim) * 22,
        vx: Math.cos(p.aim) * PLAYER.arrowSpeed, vy: Math.sin(p.aim) * PLAYER.arrowSpeed, t: 0,
      });
      events.push('shoot');
    }
    if (input.interact) events.push(...interact(game));
    if (input.potion) events.push(...drinkPotion(game));
    if (input.craft) events.push(...craftPotion(game));

    // Sun shards are picked up by walking into their light.
    for (const shard of game.world.shards) {
      if (!shard.taken && Math.hypot(p.x - shard.x, p.y - shard.y) < 52) {
        shard.taken = true; game.shards += 1;
        floater(game, shard.x, shard.y - 46, 'SUN SHARD!', '#f2b33d');
        burst(game, shard.x, shard.y, '#f2b33d', 34, 200); events.push('shard');
        if (game.quest === 4) {
          game.questCount = game.shards;
          say(game, `Sun shards ${game.shards} / 3`);
          if (game.shards >= 3) advanceQuest(game, events);
        }
      }
    }
  }

  // Arrows fly, then bite.
  game.arrows = game.arrows.filter((arrow) => {
    arrow.x += arrow.vx * dt; arrow.y += arrow.vy * dt; arrow.t += dt;
    if (arrow.t > 0.85 || isBlocked(game.world, arrow.x, arrow.y, 2)) return false;
    for (const enemy of game.world.enemies) {
      if (enemy.alive && Math.hypot(arrow.x - enemy.x, arrow.y - enemy.y) < ENEMY_KINDS[enemy.kind].radius + 6) {
        damageEnemy(game, enemy, PLAYER.arrowDamage + (p.level - 1) * 3, Math.atan2(arrow.vy, arrow.vx), events);
        return false;
      }
    }
    return true;
  });

  for (const npc of game.world.npcs) stepNpc(game, npc, dt);
  for (const enemy of game.world.enemies) stepEnemy(game, enemy, dt, events);

  game.particles = game.particles.filter((pt) => {
    pt.t += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 190 * dt;
    return pt.t < pt.life;
  });
  game.floaters = game.floaters.filter((f) => { f.t += dt; f.y -= 34 * dt; return f.t < 1.5; });
  return events;
}

export function biomeName(game) {
  return { meadow: 'Ember Meadows', forest: 'Pine Forest', desert: 'Amber Dunes', snow: 'Snowfields', highland: 'Sunspire Highlands', shore: 'Lake Shore', lake: 'Mirror Lake' }[biomeAt(game.player.x, game.player.y)];
}

/** Save / load: plain JSON, validated field by field on the way back in. */
export function serialize(game) {
  return JSON.stringify({
    v: 1, seed: game.seed, quest: game.quest, questCount: game.questCount,
    slimeKills: game.slimeKills, shards: game.shards, kills: game.kills,
    timeOfDay: game.timeOfDay, inventory: game.inventory,
    player: { x: game.player.x, y: game.player.y, hp: game.player.hp, level: game.player.level, xp: game.player.xp },
    takenShards: game.world.shards.filter((s) => s.taken).map((s) => s.id),
    deadEnemies: game.world.enemies.filter((e) => !e.alive).map((e) => e.id),
    brazierLit: game.world.brazierLit, discovered: [...game.discovered],
  });
}

export function deserialize(json) {
  try {
    const data = JSON.parse(json);
    if (!data || data.v !== 1 || typeof data.quest !== 'number') return null;
    const game = newGame(data.seed || 7);
    game.quest = clamp(Math.floor(data.quest), 0, QUESTS.length - 1);
    game.questCount = data.questCount | 0;
    game.slimeKills = data.slimeKills | 0;
    game.shards = data.shards | 0;
    game.kills = data.kills | 0;
    game.timeOfDay = typeof data.timeOfDay === 'number' ? data.timeOfDay % 1 : 0.34;
    Object.assign(game.inventory, data.inventory || {});
    if (data.player) {
      game.player.x = clamp(data.player.x || 620, 60, 3340);
      game.player.y = clamp(data.player.y || 1860, 60, 2340);
      game.player.hp = clamp(data.player.hp || PLAYER.maxHp, 1, PLAYER.maxHp);
      game.player.level = clamp(data.player.level | 0 || 1, 1, 99);
      game.player.xp = data.player.xp | 0;
    }
    for (const shard of game.world.shards) shard.taken = (data.takenShards || []).includes(shard.id);
    for (const enemy of game.world.enemies) if ((data.deadEnemies || []).includes(enemy.id)) enemy.alive = false;
    game.world.brazierLit = !!data.brazierLit;
    game.discovered = new Set(data.discovered || ['village']);
    game.phase = game.quest >= QUESTS.length - 1 ? 'won' : 'play';
    return game;
  } catch { return null; }
}
