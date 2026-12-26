// Sunspire Wilds — unit tests for the pure simulation: world generation,
// quest progression, bow combat, day cycle, weather, collision, saving.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, interact, craftPotion, drinkPotion, daylight, clockLabel, questTarget, serialize, deserialize } from '../game/src/state.js';
import { generateWorld, biomeAt, isBlocked, distToRoads } from '../game/src/world.js';
import { QUESTS, LANDMARKS } from '../game/src/config.js';

const idle = { mx: 0, my: 0, aim: 0 };
function run(game, seconds, input = idle) {
  const events = [];
  for (let t = 0; t < seconds; t += 1 / 60) events.push(...step(game, input, 1 / 60));
  return events;
}
function playing(seed = 7) { const g = newGame(seed); g.phase = 'play'; return g; }

test('world generation is deterministic and rich', () => {
  const a = generateWorld(7), b = generateWorld(7);
  assert.equal(a.trees.length, b.trees.length);
  assert.equal(a.trees[0].x, b.trees[0].x);
  assert.ok(a.trees.length > 400, 'forest of trees');
  assert.ok(a.nodes.filter((n) => n.kind === 'herb').length >= 20);
  assert.equal(a.npcs.length, 6);
  assert.ok(a.enemies.some((e) => e.kind === 'warden'));
  assert.equal(a.shards.length, 3);
});

test('biomes cover meadow, forest, desert, snow, lake and highland', () => {
  assert.equal(biomeAt(620, 1780), 'meadow');
  assert.equal(biomeAt(600, 600), 'forest');
  assert.equal(biomeAt(3000, 1500), 'desert');
  assert.equal(biomeAt(3000, 400), 'snow');
  assert.equal(biomeAt(1750, 1650), 'lake');
  assert.equal(biomeAt(2050, 420), 'highland');
});

test('roads connect the landmarks and stay clear of trees', () => {
  for (const mark of LANDMARKS) {
    if (mark.id === 'cave' || mark.id === 'shrine') continue;
    assert.ok(distToRoads(mark.x, mark.y) < 130, `${mark.name} near a road`);
  }
  const world = generateWorld(7);
  for (const tree of world.trees) assert.ok(distToRoads(tree.x, tree.y) > 60);
});

test('collision: lake, houses and world edge block, road is walkable', () => {
  const world = generateWorld(7);
  assert.ok(isBlocked(world, 1750, 1650, 16), 'lake centre blocked');
  assert.ok(isBlocked(world, 470, 1680, 16), 'house blocked');
  assert.ok(isBlocked(world, 20, 1200, 16), 'edge blocked');
  assert.ok(!isBlocked(world, 620, 1860, 16), 'village spawn free');
});

test('player walks, sprints faster, and dash spends stamina', () => {
  const g = playing();
  g.player.x = 1100; g.player.y = 1500; // open road east of the village
  const x0 = g.player.x;
  run(g, 1, { mx: 1, my: 0, aim: 0 });
  const walked = g.player.x - x0;
  assert.ok(walked > 150 && walked < 260, `walked ${walked}`);
  const g2 = playing(); g2.player.x = 1100; g2.player.y = 1500;
  run(g2, 0.5, { mx: 1, my: 0, aim: 0, sprint: true });
  assert.ok((g2.player.x - x0) * 2 > walked + 40, 'sprint is faster');
  assert.ok(g2.player.stamina < 100);
  const g3 = playing(); g3.player.x = 1100; g3.player.y = 1500;
  step(g3, { mx: 1, my: 0, aim: 0, dash: true }, 1 / 60);
  assert.ok(g3.player.dashT > 0 && g3.player.stamina < 76);
});

test('quest chain: elder, herbs, slimes, brazier, shards, warden, dawn', () => {
  const g = playing();
  assert.equal(g.quest, 0);
  const elder = g.world.npcs.find((n) => n.elder);
  g.player.x = elder.x + 30; g.player.y = elder.y;
  interact(g);
  assert.equal(g.quest, 1, 'talking to elder advances');
  assert.ok(g.dialogue && g.dialogue.name === 'Elder Maren');

  const herbs = g.world.nodes.filter((n) => n.kind === 'herb');
  for (let i = 0; i < 5; i++) {
    g.player.x = herbs[i].x; g.player.y = herbs[i].y;
    interact(g);
  }
  assert.equal(g.inventory.herb, 5);
  assert.equal(g.quest, 2, 'five herbs advance');

  g.quest = 2;
  const slimes = g.world.enemies.filter((e) => e.kind === 'slime');
  for (let i = 0; i < 3; i++) {
    slimes[i].hp = 1; slimes[i].x = g.player.x + 90; slimes[i].y = g.player.y;
    run(g, 0.6, { mx: 0, my: 0, aim: 0, shoot: true });
  }
  assert.equal(g.slimeKills, 3);
  assert.equal(g.quest, 3, 'three slimes advance');

  const tower = LANDMARKS.find((l) => l.id === 'tower');
  g.player.x = tower.x + 60; g.player.y = tower.y + 60;
  interact(g);
  assert.ok(g.world.brazierLit);
  assert.equal(g.quest, 4, 'brazier advances');

  for (const shard of g.world.shards) {
    g.player.x = shard.x; g.player.y = shard.y;
    run(g, 0.1);
  }
  assert.equal(g.shards, 3);
  assert.equal(g.quest, 5, 'three shards advance');

  const warden = g.world.enemies.find((e) => e.kind === 'warden');
  warden.hp = 1; warden.x = g.player.x + 100; warden.y = g.player.y;
  run(g, 0.6, { mx: 0, my: 0, aim: 0, shoot: true });
  assert.equal(g.quest, QUESTS.length - 1);
  assert.equal(g.phase, 'won');
});

test('bow combat: arrows damage, kill, pay coins and XP', () => {
  const g = playing();
  g.player.x = 1100; g.player.y = 1500;
  const slime = g.world.enemies.find((e) => e.kind === 'slime');
  slime.x = g.player.x + 110; slime.y = g.player.y;
  const coins0 = g.inventory.coins;
  const events = run(g, 2.2, { mx: 0, my: 0, aim: 0, shoot: true });
  assert.ok(events.includes('shoot') && events.includes('hit'));
  assert.equal(slime.alive, false);
  assert.ok(g.inventory.coins > coins0);
  assert.ok(g.player.xp > 0 || g.player.level > 1);
});

test('enemy AI chases and hurts the hero; death ends the run', () => {
  const g = playing();
  g.player.x = 1100; g.player.y = 1500;
  const wolf = g.world.enemies.find((e) => e.kind === 'wolf');
  wolf.x = g.player.x + 160; wolf.y = g.player.y;
  const d0 = Math.hypot(wolf.x - g.player.x, wolf.y - g.player.y);
  run(g, 1.2);
  const d1 = Math.hypot(wolf.x - g.player.x, wolf.y - g.player.y);
  assert.ok(d1 < d0 - 40, `wolf closed in ${d0} -> ${d1}`);
  g.player.hp = 5;
  wolf.x = g.player.x + 30; wolf.y = g.player.y; wolf.attackCd = 0; wolf.state = 'chase';
  run(g, 0.3);
  assert.equal(g.phase, 'dead');
});

test('day-night cycle: noon bright, midnight dark, clock wraps', () => {
  assert.ok(daylight(0.5) > 0.9);
  assert.ok(daylight(0.0) < 0.1);
  assert.equal(clockLabel(0.5), '12:00');
  assert.equal(clockLabel(0), '00:00');
  const g = playing();
  g.timeOfDay = 0.99;
  run(g, 10);
  assert.ok(g.timeOfDay < 0.1, 'wrapped past midnight');
});

test('weather turns over time and nodes regrow', () => {
  const g = playing();
  g.weatherT = 0.01;
  run(g, 0.2);
  assert.ok(['clear', 'rain'].includes(g.weather));
  assert.ok(g.weatherT > 10);
  const node = g.world.nodes[0];
  node.ready = false; node.regrow = 0.05;
  run(g, 0.2);
  assert.equal(node.ready, true);
});

test('gather, brew and drink: inventory loop works', () => {
  const g = playing();
  g.inventory.herb = 2; g.inventory.berry = 1; g.inventory.potion = 0;
  assert.deepEqual(craftPotion(g), ['craft']);
  assert.equal(g.inventory.potion, 1);
  g.player.hp = 40;
  assert.deepEqual(drinkPotion(g), ['potion']);
  assert.equal(g.player.hp, 85);
  assert.deepEqual(craftPotion(g), [], 'no ingredients, no potion');
});

test('quest target points at the current task', () => {
  const g = playing();
  assert.equal(questTarget(g).label, 'Emberbrook Village');
  g.quest = 3;
  assert.equal(questTarget(g).label, 'Watchtower');
  g.quest = 5;
  assert.equal(questTarget(g).label, 'Sunspire Summit');
});

test('save and load round-trips progress; junk is rejected', () => {
  const g = playing();
  g.quest = 4; g.shards = 2; g.inventory.coins = 77; g.player.level = 3;
  g.player.x = 1500; g.player.y = 900; g.world.brazierLit = true;
  g.world.shards[0].taken = true;
  const loaded = deserialize(serialize(g));
  assert.equal(loaded.quest, 4);
  assert.equal(loaded.inventory.coins, 77);
  assert.equal(loaded.player.level, 3);
  assert.equal(loaded.world.shards[0].taken, true);
  assert.equal(loaded.world.brazierLit, true);
  assert.equal(deserialize('not json'), null);
  assert.equal(deserialize('{"v":9}'), null);
});

test('sixty seconds of wandering never crashes or leaves the world', () => {
  const g = playing();
  for (let i = 0; i < 60; i++) {
    run(g, 1, { mx: Math.sin(i), my: Math.cos(i * 1.3), aim: i, shoot: i % 3 === 0, sprint: i % 2 === 0 });
    assert.ok(g.player.x >= 40 && g.player.x <= 3360);
    assert.ok(g.player.y >= 40 && g.player.y <= 2360);
    if (g.phase === 'dead') break;
  }
});
