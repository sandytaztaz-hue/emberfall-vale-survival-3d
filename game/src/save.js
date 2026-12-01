// Emberfall Vale — three save slots in localStorage. Saves are plain JSON of the
// fields the world needs to resume; wolves and dressing regenerate from the seed.
import { SAVE_KEY } from './config.js';

export function readSaves() {
  try { return JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? '[]'); } catch { return []; }
}
export function writeSave(state, slot) {
  const saves = readSaves();
  saves[slot] = {
    day: state.day, phase: state.phase, score: state.score, totalScore: state.totalScore,
    health: state.health, hunger: state.hunger, warmth: state.warmth,
    inv: state.inv, structures: state.structures, nightsSurvived: state.nightsSurvived,
    wolvesDriven: state.wolvesDriven, wolvesSlain: state.wolvesSlain,
    woodGathered: state.woodGathered, crafted: state.crafted,
    player: { x: state.player.x, y: state.player.y },
    savedAt: new Date().toISOString(),
  };
  try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(saves)); return true; } catch { return false; }
}
export function applySave(state, save) {
  if (!save) return;
  Object.assign(state, {
    day: save.day, phase: save.phase, score: save.score, totalScore: save.totalScore,
    health: save.health, hunger: save.hunger, warmth: save.warmth,
    inv: save.inv, structures: save.structures, nightsSurvived: save.nightsSurvived,
    wolvesDriven: save.wolvesDriven, wolvesSlain: save.wolvesSlain,
    woodGathered: save.woodGathered, crafted: save.crafted,
  });
  state.player.x = save.player.x; state.player.y = save.player.y;
}
