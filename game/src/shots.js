// The four deterministic screenshot scenes. Each one sets the world to the exact
// state the brief describes, then the renderer paints it once with a fixed clock
// (state.time), so the same seed always gives the same frame.
import { SCREEN_PLAY, SCREEN_SUMMARY } from './render.js';
import { addToast, CAMP } from './world.js';

// Shared staging: fresh world, camp built, Arka by the fire, fixed clock.
function stageBase(world, day, phase, time) {
  const s = world.state;
  s.day = day; s.phase = phase; s.phaseT = 0; s.time = time;
  s.player.x = CAMP.x - 70; s.player.y = CAMP.y + 55; s.player.dir = 1;
  s.player.swing = 0.2; s.player.swingKind = 'axe';
  s.toasts = [];
  return s;
}

export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  if (name === 'day') {
    stageBase(world, 1, 'day', 12.0);
    s.score = 240; s.totalScore = 240;
    s.objectives[0].cur = 5; // Gather wood 5/8
    s.player.x = 430; s.player.y = 520; s.player.dir = 1;
    s.player.swing = 0.25;
    // A pine next to Arka with one hit left.
    const pine = s.pines.find((p) => p.y > 480 && p.x > 380 && p.x < 560);
    if (pine) { pine.x = 500; pine.y = 500; pine.hits = 1; pine.s = 1.1; }
    s.bushes[0].x = 700; s.bushes[0].y = 560; s.bushes[0].berries = 5;
    s.bushes[1].x = 820; s.bushes[1].y = 600; s.bushes[1].berries = 4;
    s.bushes[2].x = 300; s.bushes[2].y = 640; s.bushes[2].berries = 3;
    s.rabbit.x = 300; s.rabbit.y = 610;
    s.wolves.forEach((w) => { w.driven = true; }); // wolves only come at night
    addToast(s, 'Picked berries: +2 berries');
    addToast(s, 'Chopped pine: +3 wood');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'dusk') {
    stageBase(world, 1, 'dusk', 24.0);
    s.score = 520; s.totalScore = 520;
    s.structures.fire = 1; s.structures.fireLevel = 92;
    s.structures.shelter = true; s.structures.spikes = true;
    s.objectives[0].cur = 8; s.objectives[0].done = true;
    s.objectives[1].cur = 1; s.objectives[1].done = true;
    s.objectives[2].cur = 1; s.objectives[2].done = true;
    s.trader = true;
    s.banner = 'trader'; s.bannerT = 0;
    s.player.x = CAMP.x - 60; s.player.y = CAMP.y + 50;
    s.player.carryingTorch = true;
    addToast(s, 'Old Fen arrived with rare goods');
    addToast(s, 'Built Lean-to! Shelter keeps you warm');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'dawn') {
    stageBase(world, 2, 'dawn', 36.0);
    s.nightsSurvived = 1;
    s.score = 1020; s.totalScore = 1020; s.nightScore = 780;
    s.structures.fire = 1; s.structures.fireLevel = 40;
    s.structures.shelter = true; s.structures.spikes = true; s.structures.palisade = true;
    s.nightStats = { score: 780, total: 1020, driven: 2, slain: 1, wood: 24, crafted: 6, standing: 5 };
    s.wolves.forEach((w) => { w.driven = true; });
    s.objectives.forEach((o) => { o.cur = o.max; o.done = true; });
    s.player.x = CAMP.x - 60; s.player.y = CAMP.y + 55;
    return { screen: SCREEN_SUMMARY, best: 1020 };
  }
  // night (default): Day 2, Blood Moon.
  stageBase(world, 2, 'night', 48.0);
  s.score = 1020; s.totalScore = 1020;
  s.event = 'bloodmoon'; s.eventDay = 2;
  s.banner = 'bloodmoon'; s.bannerT = 0;
  s.structures.fire = 1; s.structures.fireLevel = 78;
  s.structures.shelter = true; s.structures.spikes = true; s.structures.palisade = true;
  s.objectives[0].cur = 8; s.objectives[0].done = true;
  s.objectives[1].cur = 1; s.objectives[1].done = true;
  s.objectives[2].cur = 1; s.objectives[2].done = true;
  s.player.x = CAMP.x - 55; s.player.y = CAMP.y + 48;
  s.player.carryingTorch = true; s.player.swing = 0.3;
  const [g, a, b] = s.wolves;
  g.state = 'lunging'; g.x = CAMP.x + 150; g.y = CAMP.y + 18; g.dist = 10; g.lungeT = 0.4;
  a.state = 'circling'; a.x = CAMP.x + 210; a.y = CAMP.y - 70; a.dist = 24; a.angle = 0.5;
  b.state = 'circling'; b.x = CAMP.x - 220; b.y = CAMP.y - 60; b.dist = 26; b.angle = 3.6;
  addToast(s, 'Wolf driven off! +120 pts');
  addToast(s, 'GREYMAW IS LUNGING — dodge now!');
  return { screen: SCREEN_PLAY, best: 1020 };
}
