// Sunspire Wilds — browser shell: keyboard and mouse input, fixed-step
// loop, localStorage saving, sound hooks and ?shot= screenshot scenes.
import { newGame, step, serialize, deserialize } from './state.js';
import { render, cameraFor } from './render.js';
import { initAudio, sfx, toggleMute, ambience } from './audio.js';
import { setupShot } from './shots.js';
import { SAVE_KEY, STEP } from './config.js';
import { daylight } from './state.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

let viewW = innerWidth, viewH = innerHeight;
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  viewW = innerWidth; viewH = innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();

let game;
if (shotMode) {
  game = setupShot(shotMode);
} else {
  game = deserialize(localStorage.getItem(SAVE_KEY) || '') || newGame(7);
  if (game.phase !== 'won') game.phase = 'title';
}

const keys = new Set();
const mouse = { x: viewW / 2, y: viewH / 3, down: false };
let pressed = { interact: false, potion: false, craft: false, dash: false };
let saveT = 0;

function save() {
  if (shotMode) return;
  try { localStorage.setItem(SAVE_KEY, serialize(game)); } catch { /* private mode */ }
}
function startPlay() {
  initAudio(); sfx.ui();
  if (game.phase === 'dead') {
    game.player.hp = 100; game.player.dead = false;
    game.player.x = 620; game.player.y = 1860;
    game.inventory.coins = Math.floor(game.inventory.coins / 2);
  }
  if (game.phase === 'won') game.phase = 'play'; // keep roaming after dawn
  else game.phase = 'play';
  status.textContent = 'Sunspire Wilds — quest: ' + game.quest;
}

addEventListener('keydown', (e) => {
  if (e.code === 'Tab') { e.preventDefault(); if (game.phase === 'play') game.mapOpen = !game.mapOpen; return; }
  keys.add(e.code);
  if (e.code === 'KeyE') pressed.interact = true;
  if (e.code === 'KeyQ') pressed.potion = true;
  if (e.code === 'KeyC') pressed.craft = true;
  if (e.code === 'Space') { pressed.dash = true; e.preventDefault(); }
  if (e.code === 'KeyM') { initAudio(); status.textContent = toggleMute() ? 'Muted' : 'Sound on'; }
  if (e.code === 'Enter' && game.phase !== 'play') startPlay();
  if (e.code === 'KeyR' && game.phase === 'play' && e.shiftKey) {
    localStorage.removeItem(SAVE_KEY); game = newGame(7); game.phase = 'title';
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
canvas.addEventListener('mousedown', (e) => {
  initAudio();
  if (game.phase !== 'play') { startPlay(); return; }
  if (e.button === 0) mouse.down = true;
});
addEventListener('mouseup', () => { mouse.down = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function readInput() {
  const cam = cameraFor(game, viewW, viewH);
  const worldMouseX = cam.x + mouse.x, worldMouseY = cam.y + mouse.y;
  const aim = Math.atan2(worldMouseY - (game.player.y - 34), worldMouseX - game.player.x);
  const input = {
    mx: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
    my: (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0),
    sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    dash: pressed.dash, aim, shoot: mouse.down,
    interact: pressed.interact, potion: pressed.potion, craft: pressed.craft,
  };
  pressed = { interact: false, potion: false, craft: false, dash: false };
  return input;
}

let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (shotMode) { render(ctx, game, viewW, viewH); return; }
  if (game.phase === 'play') {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const events = step(game, readInput(), STEP);
      for (const ev of events) if (sfx[ev]) sfx[ev]();
      if (events.includes('quest') || events.includes('won') || events.includes('dead')) save();
    }
    // Dialogue closes when you walk away from the speaker.
    if (game.dialogue) {
      const near = game.world.npcs.some((n) => n.name === game.dialogue.name &&
        Math.hypot(n.x - game.player.x, n.y - game.player.y) < 150);
      if (!near) game.dialogue = null;
    }
    saveT += dt;
    if (saveT > 5) { saveT = 0; save(); }
  } else {
    game.time += dt; // title and end cards still breathe
    step(game, { mx: 0, my: 0, aim: game.player.aim }, Math.min(dt, STEP));
    if (game.phase === 'title') game.phase = 'title';
  }
  ambience(game.weather, daylight(game.timeOfDay), dt);
  render(ctx, game, viewW, viewH);
}
requestAnimationFrame(frame);
