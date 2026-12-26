// Sunspire Wilds — staged scenes for the dossier screenshots (?shot=...).
// Each scene drives the real simulation with scripted input and honest
// state (real quests, real monsters, real weather), so every screenshot
// is a true render of the game's own code at 1280x880.
import { newGame, step } from './state.js';

const idle = { mx: 0, my: 0, aim: -Math.PI / 2 };
function run(game, seconds, input = idle) {
  for (let t = 0; t < seconds; t += 1 / 60) step(game, input, 1 / 60);
  return game;
}

export function setupShot(name) {
  if (name === 'start') {
    // Title over the living village at morning.
    const g = newGame(7);
    g.phase = 'play';
    run(g, 2.2, { mx: 0.4, my: -0.2, aim: -0.6 });
    g.player.x = 930; g.player.y = 1580; // windmill, lake and road behind the title
    g.phase = 'title'; g.time = 1.2;
    return g;
  }
  if (name === 'combat') {
    // Dusk rain on the east road: slimes closing in, arrows flying,
    // quest tracker and route pointing at the next slime.
    const g = newGame(7);
    g.phase = 'play'; g.quest = 2; g.questCount = 1; g.slimeKills = 1;
    g.timeOfDay = 0.72; g.weather = 'rain'; g.weatherT = 999;
    g.player.x = 1040; g.player.y = 1520; g.player.hp = 82;
    g.inventory.herb = 5; g.inventory.berry = 4; g.inventory.coins = 36; g.player.level = 2;
    const slimes = g.world.enemies.filter((e) => e.kind === 'slime');
    slimes[0].x = 1210; slimes[0].y = 1460; slimes[0].state = 'chase';
    slimes[1].x = 1180; slimes[1].y = 1600; slimes[1].state = 'chase';
    slimes[2].x = 900; slimes[2].y = 1400; slimes[2].state = 'chase';
    run(g, 0.55, { mx: 0.4, my: -0.15, aim: -0.25, shoot: true });
    g.message = `Slimes defeated ${g.slimeKills} / 3 — keep shooting!`; g.messageT = 4;
    return g;
  }
  if (name === 'summit') {
    // Night at Sunspire Summit: stone circle, beacon light, the Ember
    // Warden and his boss bar, snow shrine route on the minimap.
    const g = newGame(7);
    g.phase = 'play'; g.quest = 5; g.shards = 3; g.kills = 14;
    g.timeOfDay = 0.86; g.weather = 'clear'; g.weatherT = 999;
    g.player.x = 2040; g.player.y = 720; g.player.hp = 76; g.player.level = 4;
    g.inventory = { herb: 6, berry: 5, wood: 4, stone: 3, crystal: 2, potion: 3, coins: 148 };
    g.discovered = new Set(['village', 'windmill', 'tower', 'harbour', 'shrine', 'summit']);
    const warden = g.world.enemies.find((e) => e.kind === 'warden');
    warden.hp = 238; warden.state = 'chase';
    run(g, 0.45, { mx: 0.15, my: -0.4, aim: -1.35, shoot: true });
    g.message = 'The Ember Warden stirs…'; g.messageT = 4;
    return g;
  }
  if (name === 'won') {
    // Dawn restored: victory card over the summit at sunrise.
    const g = newGame(7);
    g.phase = 'play'; g.quest = 5; g.shards = 3; g.kills = 19;
    g.timeOfDay = 0.29; g.player.x = 2050; g.player.y = 560; g.player.level = 5;
    g.inventory = { herb: 8, berry: 6, wood: 5, stone: 4, crystal: 3, potion: 2, coins: 286 };
    g.discovered = new Set(['village', 'windmill', 'tower', 'harbour', 'shrine', 'summit', 'cave', 'oasis']);
    const warden = g.world.enemies.find((e) => e.kind === 'warden');
    warden.alive = false; warden.hp = 0;
    run(g, 1.4, { mx: 0, my: -0.4, aim: -Math.PI / 2 });
    g.quest = 6; g.phase = 'won';
    return g;
  }
  // Cover: morning in Emberbrook Village — houses, villagers, the elder's
  // quest, minimap with the dotted route, lake and windmill road beyond.
  const g = newGame(7);
  g.phase = 'play';
  run(g, 1.6, { mx: 0.25, my: -0.55, aim: -1.0 });
  g.player.x = 560; g.player.y = 1905; g.player.aim = -0.7;
  const elder = g.world.npcs.find((n) => n.elder);
  elder.x = 690; elder.y = 1760;
  g.dialogue = { name: 'Elder Maren', text: 'The sun went dim three nights ago, traveller. Help us, and the wilds are yours to roam.' };
  g.message = 'Quest: speak with Elder Maren (E)'; g.messageT = 5;
  run(g, 0.25, idle);
  g.dialogue = { name: 'Elder Maren', text: 'The sun went dim three nights ago, traveller. Help us, and the wilds are yours to roam.' };
  g.message = 'Quest: speak with Elder Maren (E)'; g.messageT = 5;
  return g;
}
