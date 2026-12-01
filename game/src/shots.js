// Emberfall Vale — deterministic staging for the four screenshots.
// Each shot resets the world, then sets the exact scene the shot needs:
// the forest beasts are staged LARGE, close to the camp, as the challenge.
// ?shot=night|day|dusk|dawn (plus &seed=N, default 7) in main.js.
import { SCREEN_PLAY, SCREEN_SUMMARY } from './render.js';
import * as worldApi from './world.js';

const addToast = worldApi.addToast;

// The camp position constant lives in world.js; find it by shape so staging
// stays relative to the real campfire instead of a guessed coordinate.
function findCamp() {
  const isXY = (v) => v && typeof v === 'object' && typeof v.x === 'number' && typeof v.y === 'number';
  for (const key of ['CAMP', 'CAMP_POS', 'CAMPFIRE_POS', 'CAMP_POSITION', 'CAMP_FIRE']) {
    if (isXY(worldApi[key])) return worldApi[key];
  }
  for (const [key, v] of Object.entries(worldApi)) {
    if (/camp|fire/i.test(key) && isXY(v)) return v;
  }
  for (const v of Object.values(worldApi)) {
    if (isXY(v) && v.x > 400 && v.x < 900 && v.y > 350 && v.y < 620) return v;
  }
  return { x: 640, y: 480 };
}

function toast(state, msg) {
  addToast(state, msg);
  // Make sure the message is also visible under the field the renderer reads.
  if (!Array.isArray(state.toasts)) state.toasts = [];
  const texts = state.toasts.map((t) => (typeof t === 'string' ? t : t.text || t.msg || ''));
  if (!texts.includes(msg)) state.toasts.push({ text: msg, t: 0 });
}

const BASE_INV = {
  wood: 5, stone: 2, berries: 3, mushroom: 1, fiber: 2, flint: 1,
  fish: 0, herbs: 1, resin: 1, bone: 0, pelts: 0, meals: 0,
};

function common(state, day, phase, time, score) {
  state.day = day;
  state.phase = phase;
  state.phaseT = 0.5;
  state.time = time;
  state.score = score;
  state.totalScore = score;
  state.health = 100;
  state.hunger = 82;
  state.warmth = 90;
  state.inv = { ...BASE_INV };
  state.selected = 0;
  state.nightsSurvived = 0;
  state.toasts = [];
  state.banner = null;
  state.bannerT = 0;
  state.event = null;
  state.eventDay = 0;
  state.trader = false;
  state.bear = null;
  state.chopLabel = null;
  state.retreatingWolf = null;
  state.retreatingWolf2 = null;
}

function wolf(id, stateName, x, y, dist, displayScale, pose, extra = {}) {
  return {
    id, state: stateName, x, y, dist, lungeT: stateName === 'lunging' ? 0.4 : 0,
    angle: 0, driven: false, displayScale, pose, ...extra,
  };
}

export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  const camp = findCamp();
  const cx = camp.x, cy = camp.y;

  if (name === 'night') {
    // 1-night.jpg — DAY 2, NIGHT, Blood Moon. Greymaw lunges LARGE in the
    // foreground, right of centre, a third of the frame wide; Ash and Bramble
    // large in the mid-ground, circling the camp.
    common(state, 2, 'night', 48.0, 1020);
    state.nightScore = 780;
    state.nightStats = { score: 780, total: 1020, driven: 2, slain: 1, wood: 24, crafted: 6, standing: 5 };
    state.objectives = [
      { label: 'Gather wood', current: 8, max: 8, done: true },
      { label: 'Build campfire', current: 1, max: 1, done: true },
      { label: 'Build shelter', current: 1, max: 1, done: true },
      { label: 'Survive the night', current: 0, max: 1, done: false },
    ];
    state.structures = { fire: true, fireLevel: 78, shelter: true, spikes: true, palisade: true };
    state.player = { x: cx - 70, y: cy + 30, facing: 'right', swing: 0, swingKind: 'axe', carryingTorch: true, pose: 'raise', scale: 1.5 };
    state.wolves = [
      wolf('greymaw', 'lunging', cx + 325, cy + 88, 10, 2.3, 'lunge'),
      wolf('ash', 'circling', cx - 215, cy - 5, 24, 1.6, 'circle'),
      wolf('bramble', 'circling', cx + 370, cy - 60, 26, 1.6, 'circle'),
    ];
    state.rabbit = { x: 300, y: 590 };
    state.banner = 'bloodmoon';
    state.bannerT = 999;
    state.event = 'bloodmoon';
    state.eventDay = 2;
    toast(state, 'GREYMAW IS LUNGING — dodge now!');
    toast(state, 'Wolf driven off! +120 pts');
    return { screen: SCREEN_PLAY, best: 1020 };
  }

  if (name === 'dusk') {
    // 3-dusk.jpg — DAY 1, DUSK. The pack circles CLOSE around the camp:
    // Greymaw rears at the spike wall, Ash stalks low by the fire, Bramble
    // circles behind. Old Fen the trader stands clear on the right.
    common(state, 1, 'dusk', 24.0, 520);
    state.nightStats = { score: 0, total: 520, driven: 0, slain: 0, wood: 8, crafted: 1, standing: 2 };
    state.objectives = [
      { label: 'Gather wood', current: 8, max: 8, done: true },
      { label: 'Build campfire', current: 1, max: 1, done: true },
      { label: 'Build shelter', current: 1, max: 1, done: true },
      { label: 'Survive the night', current: 0, max: 1, done: false },
    ];
    state.structures = { fire: true, fireLevel: 92, shelter: true, spikes: false, palisade: false };
    state.player = { x: cx - 70, y: cy + 60, facing: 'right', swing: 0, swingKind: 'axe', carryingTorch: false, pose: 'guard', scale: 1.5 };
    state.wolves = [
      wolf('greymaw', 'circling', cx - 170, cy + 40, 9, 1.9, 'rear'),
      wolf('ash', 'circling', cx + 220, cy + 72, 12, 1.7, 'stalk'),
      wolf('bramble', 'circling', cx + 80, cy - 85, 16, 1.7, 'circle'),
    ];
    state.rabbit = { x: 300, y: 590 };
    state.trader = true;
    state.traderPos = { x: 1060, y: 512 };
    state.traderBubble = 'Fine pelts, friend. The night comes fast.';
    state.banner = 'trader';
    state.bannerT = 999;
    state.event = 'trader';
    state.eventDay = 1;
    toast(state, 'Built Lean-to! Shelter keeps you warm');
    toast(state, 'Old Fen arrived with rare goods');
    return { screen: SCREEN_PLAY, best: 520 };
  }

  if (name === 'day') {
    // 2-day.jpg — DAY 1, DAY. Beast tease: a big BEAR stands at the treeline
    // on the right, near the river, watching the valley. Arka chops a pine.
    common(state, 1, 'day', 12.0, 240);
    state.nightStats = { score: 0, total: 240, driven: 0, slain: 0, wood: 5, crafted: 0, standing: 0 };
    state.objectives = [
      { label: 'Gather wood', current: 5, max: 8, done: false },
      { label: 'Build campfire', current: 0, max: 1, done: false },
      { label: 'Build shelter', current: 0, max: 1, done: false },
      { label: 'Survive the night', current: 0, max: 1, done: false },
    ];
    state.structures = { fire: false, fireLevel: 0, shelter: false, spikes: false, palisade: false };
    state.player = { x: 430, y: 505, facing: 'right', swing: 0.6, swingKind: 'axe', carryingTorch: false, pose: 'chop', scale: 1.5 };
    state.wolves = [];
    state.bear = { x: 1090, y: 560, scale: 1.0, facing: 'left' };
    state.rabbit = { x: 300, y: 585 };
    state.chopLabel = { x: 500, y: 298, text: '1 hit left' };
    toast(state, 'Chopped pine: +3 wood');
    toast(state, 'Picked berries: +2 berries');
    return { screen: SCREEN_PLAY, best: 240 };
  }

  // 4-dawn.jpg — "SURVIVED NIGHT 1" summary over the dawn valley, with two
  // distant wolf silhouettes retreating into the hazy treeline.
  common(state, 2, 'dawn', 36.0, 1020);
  state.nightsSurvived = 1;
  state.nightScore = 780;
  state.nightStats = { score: 780, total: 1020, driven: 2, slain: 1, wood: 24, crafted: 6, standing: 5 };
  state.nightScores = [780];
  state.wolvesDriven = 2;
  state.wolvesSlain = 1;
  state.woodGathered = 24;
  state.crafted = 6;
  state.objectives = [
    { label: 'Gather wood', current: 8, max: 8, done: true },
    { label: 'Build campfire', current: 1, max: 1, done: true },
    { label: 'Build shelter', current: 1, max: 1, done: true },
    { label: 'Survive the night', current: 1, max: 1, done: true },
  ];
  state.structures = { fire: true, fireLevel: 64, shelter: true, spikes: true, palisade: true };
  state.player = { x: cx - 45, y: cy + 25, facing: 'right', swing: 0, swingKind: 'axe', carryingTorch: false };
  state.wolves = [];
  state.rabbit = { x: 300, y: 590 };
  state.retreatingWolf = { x: 1135, y: 505, scale: 0.8, facing: 'right' };
  state.retreatingWolf2 = { x: 140, y: 530, scale: 0.7, facing: 'left' };
  return { screen: SCREEN_SUMMARY, best: 1020 };
}
