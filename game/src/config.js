// Sunspire Wilds — every tuning number, place name and quest line in one
// place, so the simulation, renderer and tests all read the same world.

export const WORLD = { width: 3400, height: 2400 };
export const STEP = 1 / 60;
export const SAVE_KEY = 'sunspire-wilds-save-v1';
export const DAY_SECONDS = 240; // one full day-night cycle

export const PLAYER = {
  radius: 16, walkSpeed: 215, sprintSpeed: 325, dashSpeed: 640,
  maxHp: 100, maxStamina: 100, arrowCooldown: 0.32, arrowSpeed: 620,
  arrowDamage: 16, interactRange: 74,
};

// Landmarks pull the player across the map: village to windmill to tower
// to harbour to snow shrine, with the Ember Warden waiting at the summit.
export const LANDMARKS = [
  { id: 'village', name: 'Emberbrook Village', x: 620, y: 1780, icon: '⌂' },
  { id: 'windmill', name: 'Old Windmill', x: 1180, y: 1420, icon: '✦' },
  { id: 'tower', name: 'Watchtower', x: 1620, y: 880, icon: '♜' },
  { id: 'harbour', name: 'Lantern Harbour', x: 2380, y: 1780, icon: '⚓' },
  { id: 'shrine', name: 'Snow Shrine', x: 2820, y: 520, icon: '❄' },
  { id: 'summit', name: 'Sunspire Summit', x: 2050, y: 420, icon: '☀' },
  { id: 'cave', name: 'Crystal Cave', x: 760, y: 620, icon: '◆' },
  { id: 'oasis', name: 'Palm Oasis', x: 2860, y: 1280, icon: '♣' },
];

export const QUESTS = [
  { title: 'A Village in Shadow', text: 'Speak with Elder Maren in Emberbrook Village', target: 'village' },
  { title: 'Ember Herbs', text: 'Gather 5 ember herbs from the meadows', need: 5, target: 'windmill' },
  { title: 'Slimes on the Road', text: 'Defeat 3 meadow slimes blocking the east road', need: 3, target: 'windmill' },
  { title: 'Light the Watchtower', text: 'Climb the road north and light the tower brazier (E)', target: 'tower' },
  { title: 'Three Sun Shards', text: 'Collect sun shards: Windmill · Harbour · Snow Shrine', need: 3, target: 'harbour' },
  { title: 'The Ember Warden', text: 'Face the Ember Warden at Sunspire Summit', target: 'summit' },
  { title: 'Dawn Restored', text: 'The wilds are bright again. Roam freely, hero.', target: 'village' },
];

export const ENEMY_KINDS = {
  slime:    { hp: 34,  speed: 62,  damage: 7,  radius: 20, aggro: 240, xp: 12, coins: 4,  color: '#69c24a' },
  wolf:     { hp: 48,  speed: 128, damage: 11, radius: 19, aggro: 300, xp: 20, coins: 6,  color: '#7a7f8c' },
  skeleton: { hp: 62,  speed: 84,  damage: 14, radius: 18, aggro: 300, xp: 28, coins: 11, color: '#e8e2d0' },
  warden:   { hp: 340, speed: 96,  damage: 22, radius: 34, aggro: 460, xp: 160, coins: 120, color: '#e25822' },
};

export const NPC_LINES = {
  'Elder Maren': [
    'The sun went dim three nights ago, traveller. Help us, and the wilds are yours to roam.',
    'Ember herbs glow orange in the meadow grass. Five will make a tonic for the road.',
    'Follow the dotted route on your map — it always points to your task.',
  ],
  'Bram the Smith': [
    'Bow feels light? Hold Shift to sprint, Space to dash. Stamina is everything.',
    'Press C to brew a potion from herbs and berries. Q drinks it.',
    'Wolves haunt the pine forest. Skeletons walk the dunes after dark.',
  ],
  'Fisher Lina': [
    'Lantern Harbour is east, past the lake. The sun shard there hums at dawn.',
    'Rain makes the roads slick but the herbs grow back faster.',
    'I saw a shard glittering by the old windmill sails.',
  ],
  'Pip': [
    'I hid three berry bushes near the village! Well… the bushes hid themselves.',
    'The Snow Shrine is SO cold. Bring a potion!',
    'When you beat the Warden, will you tell me the whole story?',
  ],
  'Merchant Sef': [
    'Coins from monsters, friend. The wilds pay those who explore them.',
    'The Crystal Cave glows at night. Worth the walk north-west.',
    'Tab opens your big map. Every landmark is marked.',
  ],
};

export const PALETTE = {
  ink: '#17202b', paper: '#fff7e6', gold: '#f2b33d', ember: '#e25822',
  panel: 'rgba(18,26,36,0.82)', panelEdge: 'rgba(255,247,230,0.35)',
  hp: '#e5484d', stamina: '#57b96a', xp: '#4f9dd8',
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
