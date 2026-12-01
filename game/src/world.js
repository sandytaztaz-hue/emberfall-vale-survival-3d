// Emberfall Vale — the world: state, generation, rules, and one fixed step.
// No drawing here; render.js paints whatever this state says.
import { PHASE_LEN, PHASES, WOLF_DEFS, CRAFTABLES, UPGRADES } from './config.js';
import { createRandom, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_WOLF_HIT = 1;
export const EVENT_NIGHT_OVER = 2;
export const EVENT_GAME_OVER = 4;

const CAMP = { x: 640, y: 505 };
const GROUND_TOP = 330;
const GROUND_BOT = 640;

export function createWorld(rng) {
  const world = { rng, state: null };
  world.reset = () => { world.state = freshState(rng); };
  world.reset();
  return world;
}

function freshState(rng) {
  // Valley dressing, placed once per seed: pines in three depth bands (far = small
  // and hazy, near = big), berry bushes, rocks, mushrooms, herbs, flint nodes.
  const pines = [];
  for (let i = 0; i < 30; i += 1) {
    const band = i < 10 ? 0 : i < 20 ? 1 : 2;
    const y = band === 0 ? range(rng, 300, 360) : band === 1 ? range(rng, 360, 470) : range(rng, 470, 620);
    const x = range(rng, 30, 1250);
    if (Math.abs(x - CAMP.x) < 90 && y > 430 && y < 590) continue; // keep the camp clear
    pines.push({ x, y, s: band === 0 ? range(rng, 0.45, 0.6) : band === 1 ? range(rng, 0.7, 0.95) : range(rng, 1.0, 1.35), band, lean: range(rng, -0.06, 0.06), hits: 3 });
  }
  const bushes = [];
  for (let i = 0; i < 6; i += 1) bushes.push({ x: range(rng, 90, 1190), y: range(rng, 420, 600), berries: 3 + Math.floor(rng() * 3) });
  const rocks = [];
  for (let i = 0; i < 5; i += 1) rocks.push({ x: range(rng, 90, 1190), y: range(rng, 400, 600), s: range(rng, 0.7, 1.3), stone: 3 });
  const pickups = [];
  for (let i = 0; i < 4; i += 1) pickups.push({ kind: 'mushroom', x: range(rng, 120, 1160), y: range(rng, 420, 600), taken: false });
  for (let i = 0; i < 4; i += 1) pickups.push({ kind: 'herbs', x: range(rng, 120, 1160), y: range(rng, 420, 600), taken: false });
  for (let i = 0; i < 3; i += 1) pickups.push({ kind: 'flint', x: range(rng, 120, 1160), y: range(rng, 420, 600), taken: false });

  return {
    seed: 0,
    day: 1, phase: 'day', phaseT: 0, time: 0,
    score: 0, nightScore: 0, totalScore: 0,
    health: 100, hunger: 82, warmth: 90,
    player: { x: 560, y: 560, dir: 1, swing: 0, swingKind: 'axe', speed: 170, carryingTorch: false },
    inv: { wood: 5, stone: 2, berries: 3, mushroom: 1, fiber: 2, flint: 1, fish: 0, herbs: 1, resin: 1, bone: 0, pelts: 0, meals: 0 },
    selected: 0,
    structures: { fire: 0, fireLevel: 0, shelter: false, spikes: false, palisade: false },
    objectives: [
      { label: 'Gather wood', cur: 5, max: 8, done: false },
      { label: 'Build campfire', cur: 0, max: 1, done: false },
      { label: 'Build shelter', cur: 0, max: 1, done: false },
      { label: 'Survive the night', cur: 0, max: 1, done: false },
    ],
    wolves: WOLF_DEFS.map((d, i) => ({
      ...d, x: 900 + i * 90, y: 380 + i * 40, state: 'circling', dist: 40 + i * 6,
      angle: (i * 2.1) + 0.4, lungeT: 0, hp: 3, driven: false,
    })),
    trader: false, traderSaid: false,
    event: null, eventDay: 0,
    toasts: [], banner: null, bannerT: 0,
    nightStats: null, nightsSurvived: 0,
    wolvesDriven: 0, wolvesSlain: 0, woodGathered: 0, crafted: 0,
    pines, bushes, rocks, pickups,
    cabin: { x: 185, y: 395 },
    river: { x0: 1060, x1: 1280, y0: 430 },
    rabbit: { x: 310, y: 605, hop: 0 },
    rain: [], embers: [],
    paused: false, muted: false,
    shopOpen: false, buildOpen: false, shopSel: 0, buildSel: 0,
    message: '',
  };
}

export function addToast(state, text) {
  state.toasts.unshift({ text, t: 0 });
  if (state.toasts.length > 3) state.toasts.length = 3;
}

function nearestPine(state, x, y) {
  let best = null; let bd = 1e9;
  for (const p of state.pines) {
    if (p.hits <= 0) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) { bd = d; best = p; }
  }
  return bd < 90 ? best : null;
}
function nearestBush(state, x, y) {
  let best = null; let bd = 1e9;
  for (const b of state.bushes) {
    if (b.berries <= 0) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bd) { bd = d; best = b; }
  }
  return bd < 80 ? best : null;
}
function nearestPickup(state, x, y) {
  let best = null; let bd = 1e9;
  for (const p of state.pickups) {
    if (p.taken) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) { bd = d; best = p; }
  }
  return bd < 70 ? best : null;
}
function nearestWolf(state, x, y) {
  let best = null; let bd = 1e9;
  for (const w of state.wolves) {
    if (w.driven) continue;
    const d = Math.hypot(w.x - x, w.y - y);
    if (d < bd) { bd = d; best = w; }
  }
  return bd < 110 ? best : null;
}

export function chopAt(state, x, y) {
  const p = state.player;
  const wolf = nearestWolf(state, x, y);
  if (wolf && state.phase === 'night') {
    p.swing = 0.35; p.swingKind = 'axe';
    wolf.hp -= 1;
    if (wolf.hp <= 0) {
      wolf.driven = true; state.wolvesSlain += 1; state.nightScore += 150; state.score += 150;
      addToast(state, `${wolf.name} slain! +150 pts`);
    } else {
      addToast(state, `Hit ${wolf.name}! It snarls and backs off`);
    }
    return;
  }
  const pine = nearestPine(state, x, y);
  if (pine) {
    p.swing = 0.35; p.swingKind = 'axe';
    pine.hits -= 1;
    state.inv.wood += 3; state.woodGathered += 3;
    state.objectives[0].cur = Math.min(8, state.objectives[0].cur + 3);
    if (state.objectives[0].cur >= 8) state.objectives[0].done = true;
    addToast(state, 'Chopped pine: +3 wood');
    if (pine.hits <= 0) { state.score += 20; }
    return;
  }
  const rock = state.rocks.find((r) => r.stone > 0 && Math.hypot(r.x - x, r.y - y) < 80);
  if (rock) {
    p.swing = 0.35; p.swingKind = 'axe';
    rock.stone -= 1; state.inv.stone += 2;
    addToast(state, 'Mined stone: +2 stone');
  }
}

export function gather(state) {
  const p = state.player;
  const bush = nearestBush(state, p.x, p.y);
  if (bush) {
    const n = Math.min(2, bush.berries);
    bush.berries -= n; state.inv.berries += n;
    addToast(state, `Picked berries: +${n} berries`);
    return;
  }
  const pk = nearestPickup(state, p.x, p.y);
  if (pk) {
    pk.taken = true;
    if (pk.kind === 'mushroom') { state.inv.mushroom += 1; addToast(state, 'Picked mushroom: +1'); }
    if (pk.kind === 'herbs') { state.inv.herbs += 1; addToast(state, 'Picked herbs: +1'); }
    if (pk.kind === 'flint') { state.inv.flint += 1; addToast(state, 'Picked flint: +1'); }
    return;
  }
  // River band on the right edge: fish there.
  if (p.x > 1030 && p.y > 440) {
    state.inv.fish += 1;
    addToast(state, 'Caught a fish! +1 fish');
    return;
  }
  addToast(state, 'Nothing to gather here');
}

export function buildFire(state) {
  if (state.structures.fire) {
    if (state.inv.wood > 0) {
      state.inv.wood -= 1;
      state.structures.fireLevel = Math.min(100, state.structures.fireLevel + 22);
      addToast(state, 'Fed the fire — it roars higher');
    } else addToast(state, 'No wood left to feed the fire');
    return;
  }
  if (state.inv.wood >= 5 && state.inv.stone >= 3) {
    state.inv.wood -= 5; state.inv.stone -= 3;
    state.structures.fire = 1; state.structures.fireLevel = 92;
    state.objectives[1].cur = 1; state.objectives[1].done = true;
    state.score += 60;
    addToast(state, 'Built Campfire! The vale glows orange');
  } else addToast(state, 'Need 5 wood + 3 stone for a campfire');
}

export function eat(state) {
  if (state.inv.meals > 0) { state.inv.meals -= 1; state.hunger = Math.min(100, state.hunger + 40); addToast(state, 'Ate a cooked meal (+40 hunger)'); return; }
  if (state.inv.berries > 0) { state.inv.berries -= 1; state.hunger = Math.min(100, state.hunger + 12); addToast(state, 'Ate berries (+12 hunger)'); return; }
  if (state.inv.fish > 0) { state.inv.fish -= 1; state.hunger = Math.min(100, state.hunger + 18); addToast(state, 'Ate raw fish (+18 hunger)'); return; }
  addToast(state, 'Nothing to eat');
}

export function craft(state, id) {
  const item = CRAFTABLES.find((c) => c.id === id);
  if (!item) return false;
  for (const [k, v] of Object.entries(item.cost)) if ((state.inv[k] ?? 0) < v) { addToast(state, `Need more ${k} for ${item.name}`); return false; }
  for (const [k, v] of Object.entries(item.cost)) state.inv[k] -= v;
  if (id === 'fire') { buildFire(state); return true; }
  if (id === 'shelter') { state.structures.shelter = true; state.objectives[2].cur = 1; state.objectives[2].done = true; state.score += 60; addToast(state, 'Built Lean-to! Shelter keeps you warm'); return true; }
  if (id === 'spikes') { state.structures.spikes = true; state.score += 50; addToast(state, 'Built Spike Wall! Wolves beware'); return true; }
  if (id === 'palisade') { state.structures.palisade = true; state.score += 70; addToast(state, 'Built Palisade! The camp is a fort'); return true; }
  if (id === 'meal') { state.inv.meals += 1; }
  if (id === 'torch') { state.player.carryingTorch = true; }
  state.crafted += 1; state.score += 25;
  addToast(state, `Crafted ${item.name}!`);
  return true;
}

export function buyUpgrade(state, idx) {
  const up = UPGRADES[idx];
  if (!up) return false;
  if (state.inv.pelts < up.cost) { addToast(state, `Old Fen: "${up.name} costs ${up.cost} pelts, friend."`); return false; }
  state.inv.pelts -= up.cost;
  if (up.id === 'boots') state.player.speed *= 1.15;
  if (up.id === 'lantern') state.structures.fireLevel = Math.min(100, state.structures.fireLevel + 10);
  state.score += 40;
  addToast(state, `Bought ${up.name} from Old Fen!`);
  return true;
}

function advancePhase(state) {
  const idx = PHASES.indexOf(state.phase);
  const next = PHASES[(idx + 1) % PHASES.length];
  state.phase = next; state.phaseT = 0;
  if (next === 'day') {
    state.day += 1;
    state.nightScore = 0;
    state.wolves.forEach((w, i) => { w.driven = false; w.hp = 3; w.state = 'circling'; w.dist = 40 + i * 6; });
    if (state.day > 5) { state.message = 'gameover-win'; return EVENT_GAME_OVER; }
  }
  if (next === 'dusk') {
    // Trader arrives on odd days; a named event rolls on nights 2+.
    if (state.day % 2 === 1) {
      state.trader = true;
      state.banner = 'trader'; state.bannerT = 0;
      addToast(state, 'Old Fen arrived with rare goods');
    }
    if (state.day >= 2) {
      const roll = (state.day * 7) % 3;
      state.event = roll === 0 ? 'storm' : roll === 1 ? 'bloodmoon' : 'aurora';
      state.eventDay = state.day;
    }
  }
  if (next === 'night') {
    state.banner = state.event || null; state.bannerT = 0;
    if (state.event === 'bloodmoon') {
      state.wolves.forEach((w) => { w.dist = Math.max(8, w.dist - 10); });
    }
    // Wolves close in around the camp.
    state.wolves.forEach((w, i) => { w.angle = 0.4 + i * 2.1; w.state = 'circling'; });
  }
  if (next === 'dawn') {
    state.nightsSurvived += 1;
    state.objectives[3].cur = 1; state.objectives[3].done = true;
    state.nightStats = {
      score: state.nightScore, total: state.totalScore + state.nightScore,
      driven: state.wolvesDriven, slain: state.wolvesSlain,
      wood: state.woodGathered, crafted: state.crafted,
      standing: 1 + (state.structures.shelter ? 1 : 0) + (state.structures.spikes ? 1 : 0) + (state.structures.palisade ? 1 : 0) + (state.structures.fire ? 1 : 0),
    };
    state.totalScore = state.nightStats.total;
    state.score = state.totalScore;
    state.trader = false;
    return EVENT_NIGHT_OVER;
  }
  return EVENT_NONE;
}

export function stepWorld(world, dt, move, sprint) {
  const state = world.state;
  if (state.paused) return EVENT_NONE;
  state.time += dt;
  state.phaseT += dt;
  const p = state.player;
  // Movement.
  const sp = p.speed * (sprint ? 1.4 : 1);
  p.x += move.x * sp * dt;
  p.y += move.y * sp * dt;
  p.x = Math.max(40, Math.min(1240, p.x));
  p.y = Math.max(GROUND_TOP, Math.min(GROUND_BOT, p.y));
  if (move.x !== 0) p.dir = move.x > 0 ? 1 : -1;
  if (p.swing > 0) p.swing -= dt;
  // Hunger / warmth / fire drain.
  state.hunger = Math.max(0, state.hunger - dt * 0.25);
  if (state.phase === 'night') state.warmth = Math.max(0, state.warmth - dt * (state.structures.fire ? 0.4 : 1.4));
  else state.warmth = Math.min(100, state.warmth + dt * 0.8);
  if (state.structures.fire) state.structures.fireLevel = Math.max(0, state.structures.fireLevel - dt * 0.9);
  if (state.hunger <= 0) state.health = Math.max(0, state.health - dt * 2);
  if (state.warmth <= 0) state.health = Math.max(0, state.health - dt * 1.5);
  // Toasts age out.
  for (const t of state.toasts) t.t += dt;
  state.toasts = state.toasts.filter((t) => t.t < 4);
  if (state.bannerT < 6) state.bannerT += dt; else state.banner = null;
  // Rabbit hops.
  state.rabbit.hop += dt;
  state.rabbit.x += Math.sin(state.rabbit.hop * 0.7) * 6 * dt;
  // Wolves: circle the camp, then one lunges; fire and spikes push them back.
  if (state.phase === 'night') {
    const fireR = state.structures.fire ? 90 + state.structures.fireLevel * 0.8 : 0;
    for (const w of state.wolves) {
      if (w.driven) continue;
      if (w.state === 'circling') {
        w.angle += dt * 0.35;
        const r = 150 + Math.sin(state.time * 0.5 + w.angle) * 30;
        w.x = CAMP.x + Math.cos(w.angle) * r;
        w.y = CAMP.y - 40 + Math.sin(w.angle) * r * 0.45;
        w.dist = Math.round(Math.hypot(w.x - p.x, w.y - p.y) / 10);
        if (Math.random() < dt * 0.06) { w.state = 'lunging'; w.lungeT = 0; }
      } else if (w.state === 'lunging') {
        w.lungeT += dt;
        const dx = p.x - w.x; const dy = p.y - w.y;
        const d = Math.hypot(dx, dy) || 1;
        w.x += (dx / d) * 260 * dt; w.y += (dy / d) * 260 * dt;
        w.dist = Math.round(Math.hypot(w.x - p.x, w.y - p.y) / 10);
        const dFire = Math.hypot(w.x - CAMP.x, w.y - CAMP.y);
        if (dFire < fireR && state.structures.fireLevel > 30) {
          w.driven = true; state.wolvesDriven += 1; state.nightScore += 120; state.score += 120;
          addToast(state, 'Wolf driven off! +120 pts');
          w.state = 'circling';
        } else if (state.structures.spikes && dFire < 120) {
          w.driven = true; state.wolvesDriven += 1; state.nightScore += 120; state.score += 120;
          addToast(state, 'Spikes wound the wolf! Driven off! +120 pts');
          w.state = 'circling';
        } else if (d < 34) {
          state.health = Math.max(0, state.health - 12);
          w.state = 'circling'; w.angle += 1.2;
          addToast(state, `${w.name} bit you! -12 health`);
          if (state.health <= 0) return EVENT_GAME_OVER;
        } else if (w.lungeT > 1.6) { w.state = 'circling'; }
      }
    }
  }
  // Phase advance.
  if (state.phaseT >= PHASE_LEN[state.phase]) return advancePhase(state);
  return EVENT_NONE;
}

export { CAMP, GROUND_TOP, GROUND_BOT };
