// Emberfall Vale — keyboard + mouse input. Keys are polled each frame; one-shot
// actions (chop, gather, menus) are queued and consumed by main.js.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_FIRE = 8;
export const ACTION_BUILD = 16;
export const ACTION_SAVE = 32;
export const ACTION_MUTE = 64;
export const ACTION_ESC = 128;
export const ACTION_GATHER = 256;
export const ACTION_UP = 512;
export const ACTION_DOWN = 1024;

export function createInput(canvas) {
  const keys = new Set();
  let queued = 0;
  let click = null;
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    keys.add(k);
    if (k === 'enter' || k === ' ') queued |= ACTION_CONFIRM;
    if (k === 'p') queued |= ACTION_PAUSE;
    if (k === 'q') queued |= ACTION_EAT;
    if (k === 'f') queued |= ACTION_FIRE;
    if (k === 'b') queued |= ACTION_BUILD;
    if (k === 's') queued |= ACTION_SAVE;
    if (k === 'm') queued |= ACTION_MUTE;
    if (k === 'escape') queued |= ACTION_ESC;
    if (k === 'e') queued |= ACTION_GATHER;
    if (k === 'arrowup') queued |= ACTION_UP;
    if (k === 'arrowdown') queued |= ACTION_DOWN;
    if (k >= '1' && k <= '8') queued |= 0; // selection read live from keys
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  const onClick = (e) => {
    const r = canvas.getBoundingClientRect();
    click = {
      x: ((e.clientX - r.left) / r.width) * 1280,
      y: ((e.clientY - r.top) / r.height) * 720,
    };
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', onClick);
  return {
    direction() {
      const x = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      const y = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
      const len = Math.hypot(x, y) || 1;
      return { x: x / len, y: y / len };
    },
    sprint() { return keys.has('shift'); },
    takeActions() { const a = queued; queued = 0; return a; },
    takeClick() { const c = click; click = null; return c; },
    selectedSlot(state) {
      for (let i = 1; i <= 8; i += 1) if (keys.has(String(i))) return i - 1;
      return state.selected;
    },
  };
}
