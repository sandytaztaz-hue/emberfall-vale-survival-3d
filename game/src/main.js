// Boot and the one loop: fixed 1/60 s steps, renderer paints what is there.
// Screens: title, play, paused, summary (dawn), game over.
// ?shot=night|day|dusk|dawn (with &seed=N) stages that scene instead of running
// the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, CRAFTABLES, STEP, UPGRADES } from './config.js';
import { createRandom } from './random.js';
import { createWorld, stepWorld, chopAt, gather, buildFire, eat, craft, buyUpgrade, addToast, EVENT_GAME_OVER, EVENT_NIGHT_OVER } from './world.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_EAT, ACTION_FIRE, ACTION_BUILD, ACTION_SAVE, ACTION_MUTE, ACTION_ESC, ACTION_GATHER, ACTION_UP, ACTION_DOWN } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_SUMMARY } from './render.js';
import { createAudio } from './audio.js';
import { readSaves, writeSave, applySave } from './save.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
world.state.seed = seed;
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* storage off */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }
  function startGame() {
    world.reset();
    world.state.seed = seed;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survive five nights in Emberfall Vale.');
  }
  function endGame(win) {
    screen = SCREEN_OVER;
    if (world.state.score > best) { best = world.state.score; saveBest(best); }
    announce(win ? `You survived all five nights! Score ${world.state.score}.` : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const state = world.state;
    if (actions & ACTION_MUTE) {
      state.muted = audio.toggleMute();
      addToast(state, state.muted ? 'Muted' : 'Sound on');
    }
    // Menu navigation first.
    if (state.buildOpen || state.shopOpen) {
      if (actions & ACTION_UP) { if (state.buildOpen) state.buildSel = (state.buildSel + CRAFTABLES.length - 1) % CRAFTABLES.length; else state.shopSel = (state.shopSel + UPGRADES.length - 1) % UPGRADES.length; }
      if (actions & ACTION_DOWN) { if (state.buildOpen) state.buildSel = (state.buildSel + 1) % CRAFTABLES.length; else state.shopSel = (state.shopSel + 1) % UPGRADES.length; }
      if (actions & ACTION_CONFIRM) {
        if (state.buildOpen) { if (craft(state, CRAFTABLES[state.buildSel].id)) audio.craft(); }
        else if (buyUpgrade(state, state.shopSel)) audio.coin();
      }
      if (actions & (ACTION_BUILD | ACTION_ESC)) { state.buildOpen = false; state.shopOpen = false; }
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) { startGame(); return; }
    if (actions & ACTION_CONFIRM && screen === SCREEN_SUMMARY) {
      if (state.trader || state.day % 2 === 1) { state.shopOpen = true; }
      screen = SCREEN_PLAY;
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; state.paused = true; announce('Paused.'); return; }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; state.paused = false; announce('Playing.'); return; }
    if (actions & ACTION_ESC && screen === SCREEN_PAUSED) { screen = SCREEN_TITLE; state.paused = false; return; }
    if (actions & ACTION_ESC && screen === SCREEN_SUMMARY) { screen = SCREEN_TITLE; return; }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_GATHER) { gather(state); audio.gather(); }
    if (actions & ACTION_EAT) eat(state);
    if (actions & ACTION_FIRE) { buildFire(state); audio.fire(); }
    if (actions & ACTION_BUILD) state.buildOpen = true;
    if (actions & ACTION_SAVE) { /* save only from pause/summary */ }
    const click = input.takeClick();
    if (click) { chopAt(state, click.x, click.y); audio.chop(); }
    state.selected = input.selectedSlot(state);
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const events = stepWorld(world, STEP, screen === SCREEN_PLAY ? input.direction() : { x: 0, y: 0 }, input.sprint());
    if (events & EVENT_GAME_OVER) endGame(world.state.day > 5);
    else if (events & EVENT_NIGHT_OVER) {
      screen = SCREEN_SUMMARY;
      announce(`Survived night ${world.state.day}. Dawn breaks.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else accumulator = 0;
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; world.state.paused = true; }
  });

  // Save from pause (S) — handled on keydown via a dedicated listener so it does
  // not clash with S = move down while playing.
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 's') return;
    if (screen === SCREEN_PAUSED || screen === SCREEN_SUMMARY) {
      const ok = writeSave(world.state, 0);
      addToast(world.state, ok ? 'Saved to slot 1' : 'Save failed');
    }
  });

  announce('Emberfall Vale. Press Enter to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
