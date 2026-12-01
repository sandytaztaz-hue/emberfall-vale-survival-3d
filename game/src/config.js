// Emberfall Vale — tuning constants, palettes, craftables, upgrades, events.
// One clear job: everything the other modules agree on lives here.
export const W = 1280;
export const H = 720;
export const HORIZON = 292;
export const STEP = 1 / 60;
export const BEST_KEY = 'emberfall-vale-best';
export const SAVE_KEY = 'emberfall-vale-save';

export const PHASES = ['day', 'dusk', 'night', 'dawn'];
// Seconds of game time each phase lasts in a live run.
export const PHASE_LEN = { day: 150, dusk: 45, night: 120, dawn: 20 };

// Palette per phase. Each entry carries sky stops, ground stops, fog colour, the
// directional-light direction (shadow offset per unit of object height) and the
// ambient light colour that washes the scene.
export const PAL = {
  day: {
    sky: ['#7ec8f2', '#bfe6f7', '#ffe9b8'],
    sun: '#fff3c4', sunX: 1020, sunY: 96, halo: 'rgba(255,244,190,0.55)',
    ground: ['#7fae5a', '#5d8f43', '#3e6b31'],
    fog: 'rgba(190,225,245,0.35)', fogFar: 'rgba(200,230,245,0.55)',
    shadow: { dx: 0.28, dy: 0.16, a: 0.28 },
    wash: 'rgba(255,246,214,0.10)', nightTint: 'rgba(0,0,0,0)',
    pineLit: '#3f9e4d', pineMid: '#2c7a38', pineDark: '#1d5426',
    trunkLit: '#8a5a34', trunkDark: '#4a2c17',
  },
  dusk: {
    sky: ['#5a3a78', '#c96a4a', '#ffb36b'],
    sun: '#ffcf8a', sunX: 170, sunY: 168, halo: 'rgba(255,170,90,0.5)',
    ground: ['#8a6a44', '#6b4e33', '#4a3423'],
    fog: 'rgba(200,130,90,0.30)', fogFar: 'rgba(210,140,100,0.45)',
    shadow: { dx: -0.85, dy: 0.22, a: 0.34 },
    wash: 'rgba(255,150,70,0.12)', nightTint: 'rgba(40,10,40,0.08)',
    pineLit: '#4d8a4a', pineMid: '#335e33', pineDark: '#1f3d22',
    trunkLit: '#7a4a2c', trunkDark: '#3d2412',
  },
  night: {
    sky: ['#060a1e', '#0d1a3a', '#1c2f5e'],
    sun: '#e8eefc', sunX: 1080, sunY: 88, halo: 'rgba(180,200,255,0.35)',
    ground: ['#2c3a4e', '#1d2a3c', '#121c2a'],
    fog: 'rgba(30,50,90,0.35)', fogFar: 'rgba(40,60,100,0.5)',
    shadow: { dx: -0.35, dy: 0.18, a: 0.4 },
    wash: 'rgba(90,130,220,0.08)', nightTint: 'rgba(8,12,34,0.22)',
    pineLit: '#2e5a44', pineMid: '#1f4030', pineDark: '#122619',
    trunkLit: '#5a3a24', trunkDark: '#241608',
  },
  dawn: {
    sky: ['#8fb4d8', '#f2c98e', '#ffe3ae'],
    sun: '#fff0c0', sunX: 1050, sunY: 150, halo: 'rgba(255,220,150,0.5)',
    ground: ['#8aa866', '#68884a', '#47663a'],
    fog: 'rgba(220,210,180,0.4)', fogFar: 'rgba(230,220,190,0.55)',
    shadow: { dx: 0.75, dy: 0.2, a: 0.3 },
    wash: 'rgba(255,220,160,0.10)', nightTint: 'rgba(0,0,0,0)',
    pineLit: '#439a4e', pineMid: '#2f7c3a', pineDark: '#1f5527',
    trunkLit: '#8a5a34', trunkDark: '#4a2c17',
  },
};

export const CRAFTABLES = [
  { id: 'torch', name: 'Torch', cost: { wood: 1, resin: 1 }, desc: 'Light + wolf ward' },
  { id: 'axe', name: 'Stone Axe', cost: { wood: 2, stone: 2, flint: 1 }, desc: 'Chop twice as fast' },
  { id: 'meal', name: 'Cooked Meal', cost: { berries: 2, fish: 1 }, desc: 'Restores 40 hunger' },
  { id: 'bandage', name: 'Herb Bandage', cost: { herbs: 2, fiber: 1 }, desc: 'Restores 30 health' },
  { id: 'spikes', name: 'Spike Wall', cost: { wood: 4, stone: 1 }, desc: 'Wounds lunging wolves' },
  { id: 'shelter', name: 'Lean-to Shelter', cost: { wood: 6, fiber: 4 }, desc: 'Warmth at night' },
  { id: 'palisade', name: 'Palisade', cost: { wood: 8, stone: 2 }, desc: 'Blocks one wolf rush' },
  { id: 'fire', name: 'Campfire', cost: { wood: 5, stone: 3 }, desc: 'Light, warmth, cooking' },
  { id: 'snare', name: 'Rabbit Snare', cost: { fiber: 3, wood: 1 }, desc: 'Catches Pip at dawn' },
  { id: 'spear', name: 'Bone Spear', cost: { bone: 2, wood: 2 }, desc: 'Long reach, +damage' },
  { id: 'cloak', name: 'Pelt Cloak', cost: { pelts: 2, fiber: 2 }, desc: 'Warmth drains slower' },
  { id: 'lure', name: 'Berry Lure', cost: { berries: 3, resin: 1 }, desc: 'Draws a wolf to spikes' },
];

export const UPGRADES = [
  { id: 'sharp', name: 'Whetstone Edge', cost: 2, desc: 'Axe +1 damage' },
  { id: 'pouch', name: 'Forager Pouch', cost: 2, desc: '+4 carry per slot' },
  { id: 'boots', name: 'Hide Boots', cost: 3, desc: 'Move 15% faster' },
  { id: 'lantern', name: 'Fen Lantern', cost: 3, desc: 'Firelight reaches further' },
  { id: 'coat', name: 'Wolfskin Coat', cost: 4, desc: 'Wolves hesitate 2 s longer' },
  { id: 'charm', name: 'Ember Charm', cost: 5, desc: 'Fire never drops below 20%' },
];

export const EVENTS = {
  storm: { name: 'STORM FRONT', line: 'Rain hammers the vale — the fire sputters, wolves grow bold' },
  bloodmoon: { name: 'BLOOD MOON', line: 'Wolves bolder — an extra wolf joins the hunt' },
  aurora: { name: 'AURORA NIGHT', line: 'Green fire dances overhead — the wolves are calm tonight' },
  trader: { name: 'WANDERING TRADER', line: 'Old Fen has rare goods for pelts' },
};

export const WOLF_DEFS = [
  { id: 'greymaw', name: 'Greymaw', title: 'the alpha', coat: '#6d7278', belly: '#9aa0a6' },
  { id: 'ash', name: 'Ash', title: 'the swift', coat: '#4c4f55', belly: '#7d8187' },
  { id: 'bramble', name: 'Bramble', title: 'the brute', coat: '#5d4a38', belly: '#8a7358' },
];
