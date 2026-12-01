// Emberfall Vale — deterministic staging for the four screenshots.
// One clear job: reset the world, then set the exact scene each shot needs
// (phase, scores, structures, poses, natural-scale display sizes) and say
// which screen to paint. The live game logic is untouched; only staging
// fields are set here, and any field added here is staging-only.
import { SCREEN_PLAY, SCREEN_SUMMARY } from './render.js';
import { addToast, CAMP } from './world.js';
import { EVENTS } from './config.js';

function baseState(s) {
  s.health = 100;
  s.hunger = 82;
  s.warmth = 90;
  s.inv = { wood: 5, stone: 2, berries: 3, mushroom: 1, fiber: 2, flint: 1, fish: 0, herbs: 1, resin: 1, bone: 0, pelts: 0, meals: 0 };
  s.selected = 0;
  s.toasts = [];
  s.banner = null;
  s.bannerT = 0;
  s.event = null;
  s.eventDay = 0;
  s.trader = false;
  s.traderSaid = false;
  s.hideWolves = false;
  s.bear = null;
  s.dawnWolf = null;
  s.chopTarget = null;
  s.nightStats = null;
  s.message = '';
  s.rain = [];
  s.embers = [];
}

function setObjectives(s, rows) {
  // rows: [cur, max, done] per objective, in config order.
  s.objectives.forEach((o, i) => {
    if (rows[i]) { o.cur = rows[i][0]; o.max = rows[i][1]; o.done = rows[i][2]; }
  });
}

function setWolf(s, i, patch) {
  Object.assign(s.wolves[i], patch);
}

function setPlayer(s, patch) {
  Object.assign(s.player, patch);
}

export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  baseState(s);

  if (name === 'night') {
    // Shot 1 — DAY 2, NIGHT, Blood Moon. Arka by the campfire, axe raised,
    // Greymaw lunging in at a natural size; the pack circles behind him.
    s.day = 2;
    s.phase = 'night';
    s.phaseT = 0.5;
    s.time = 48.0;
    s.score = 1020;
    s.totalScore = 1020;
    s.nightScore = 240;
    s.nightsSurvived = 0;
    setObjectives(s, [[8, 8, true], [1, 1, true], [1, 1, true], [0, 1, false]]);
    s.structures.fire = 1;
    s.structures.fireLevel = 78;
    s.structures.shelter = true;
    s.structures.spikes = true;
    s.structures.palisade = true;
    s.event = 'bloodmoon';
    s.eventDay = 2;
    s.banner = 'bloodmoon';
    s.bannerT = 1;
    setPlayer(s, { x: CAMP.x - 70, y: CAMP.y + 55, dir: 1, swing: 0.9, swingKind: 'axe', carryingTorch: false, pose: 'raise', heroH: 160 });
    // Greymaw lunges from the right, head toward the fire — body ~245 px.
    setWolf(s, 0, { state: 'lunging', x: 860, y: 470, dist: 10, lungeT: 0.6, angle: 0, driven: false, pose: 'lunge', dispW: 245 });
    // Ash and Bramble circle low in the mid-ground, ~140 px each.
    setWolf(s, 1, { state: 'circling', x: 1000, y: 585, dist: 24, lungeT: 0, angle: 2.5, driven: false, pose: 'circle', dispW: 140 });
    setWolf(s, 2, { state: 'circling', x: 800, y: 615, dist: 26, lungeT: 0, angle: 4.6, driven: false, pose: 'circle', dispW: 145 });
    addToast(s, 'Wolf driven off! +120 pts');
    addToast(s, 'GREYMAW IS LUNGING — dodge now!');
    return { screen: SCREEN_PLAY, best: 1020 };
  }

  if (name === 'day') {
    // Shot 2 — DAY 1, DAY. Arka chops a pine two-handed, shield on his back;
    // the bear stands at the treeline by the river, big but not covering it.
    s.day = 1;
    s.phase = 'day';
    s.phaseT = 0.3;
    s.time = 12.0;
    s.score = 240;
    s.totalScore = 240;
    s.nightScore = 0;
    s.nightsSurvived = 0;
    setObjectives(s, [[5, 8, false], [0, 1, false], [0, 1, false], [0, 1, false]]);
    s.structures.fire = 0;
    s.structures.fireLevel = 0;
    s.structures.shelter = false;
    s.structures.spikes = false;
    s.structures.palisade = false;
    // the pine Arka is felling: nearest pine to the clearing centre.
    let target = s.pines[0];
    let bestD = Infinity;
    for (const p of s.pines) {
      const d = (p.x - 500) * (p.x - 500) + (p.y - 420) * (p.y - 420);
      if (d < bestD) { bestD = d; target = p; }
    }
    target.hits = 1;
    s.chopTarget = { x: target.x, y: target.y };
    setPlayer(s, { x: target.x - 115, y: 560, dir: 1, swing: 0.55, swingKind: 'axe', carryingTorch: false, pose: 'chop', heroH: 160 });
    s.bear = { x: 1050, y: 600, w: 280, dir: -1 };
    s.hideWolves = true;
    addToast(s, 'Picked berries: +2 berries');
    addToast(s, 'Chopped pine: +3 wood');
    return { screen: SCREEN_PLAY, best: 240 };
  }

  if (name === 'dusk') {
    // Shot 3 — DAY 1, DUSK. Arka in guard stance, shield raised, vs the pack
    // closing on the camp ring; Old Fen the trader watches from the right.
    s.day = 1;
    s.phase = 'dusk';
    s.phaseT = 0.6;
    s.time = 24.0;
    s.score = 520;
    s.totalScore = 520;
    s.nightScore = 0;
    s.nightsSurvived = 0;
    setObjectives(s, [[8, 8, true], [1, 1, true], [1, 1, true], [0, 1, false]]);
    s.structures.fire = 1;
    s.structures.fireLevel = 92;
    s.structures.shelter = true;
    s.structures.spikes = true;
    s.structures.palisade = false;
    s.event = 'trader';
    s.eventDay = 1;
    s.banner = 'trader';
    s.bannerT = 1;
    s.trader = true;
    s.traderSaid = true;
    setPlayer(s, { x: CAMP.x - 35, y: 558, dir: 1, swing: 0, swingKind: 'axe', carryingTorch: false, pose: 'guard', heroH: 160 });
    // Greymaw rears at the spike wall; Ash stalks low; Bramble circles.
    setWolf(s, 0, { state: 'circling', x: 470, y: 520, dist: 9, lungeT: 0, angle: 0.4, driven: false, pose: 'rear', dispW: 140 });
    setWolf(s, 1, { state: 'circling', x: 800, y: 590, dist: 12, lungeT: 0, angle: 2.5, driven: false, pose: 'stalk', dispW: 135 });
    setWolf(s, 2, { state: 'circling', x: 930, y: 500, dist: 16, lungeT: 0, angle: 4.6, driven: false, pose: 'circle', dispW: 140 });
    addToast(s, 'Old Fen arrived with rare goods');
    addToast(s, 'Built Lean-to! Shelter keeps you warm');
    return { screen: SCREEN_PLAY, best: 520 };
  }

  if (name === 'dawn') {
    // Shot 4 — SURVIVED NIGHT 1, dawn summary over the valley. A lone wolf
    // silhouette retreats into the hazy treeline at the right edge.
    s.day = 2;
    s.phase = 'dawn';
    s.phaseT = 0.4;
    s.time = 36.0;
    s.score = 1020;
    s.totalScore = 1020;
    s.nightScore = 780;
    s.nightsSurvived = 1;
    s.nightStats = { score: 780, total: 1020, driven: 2, slain: 1, wood: 24, crafted: 6, standing: 5 };
    s.wolvesDriven = 2;
    s.wolvesSlain = 1;
    s.woodGathered = 24;
    s.crafted = 6;
    setObjectives(s, [[8, 8, true], [1, 1, true], [1, 1, true], [1, 1, true]]);
    s.structures.fire = 1;
    s.structures.fireLevel = 45;
    s.structures.shelter = true;
    s.structures.spikes = true;
    s.structures.palisade = true;
    setPlayer(s, { x: CAMP.x - 60, y: 560, dir: 1, swing: 0, swingKind: 'axe', carryingTorch: false, pose: 'guard', heroH: 160 });
    s.dawnWolf = { x: 1130, y: 540, w: 120 };
    return { screen: SCREEN_SUMMARY, best: 1020 };
  }

  // Unknown shot name: fall back to a plain day scene.
  s.day = 1;
  s.phase = 'day';
  s.time = 12.0;
  return { screen: SCREEN_PLAY, best: s.score || 0 };
}
