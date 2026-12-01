// Emberfall Vale — the renderer. Canvas 2D, painterly shaded 3D: every object has a
// lit side and a shadow side, cast shadows on the ground, volumetric firelight,
// atmospheric depth (far = hazy, near = sharp), vignette and fog.
import { W, H, HORIZON, PAL, PHASES, CRAFTABLES, UPGRADES } from './config.js';
import { CAMP } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_SUMMARY = 4;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = W; canvas.height = H;
  return { draw: (state, screen, best) => draw(ctx, state, screen, best) };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function groundShadow(ctx, x, y, rx, ry, a) {
  ctx.save();
  ctx.fillStyle = `rgba(8,10,16,${a})`;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// A pine as three shaded cone tiers: each tier is a mid triangle, a lit left
// half and a dark right half, so the tree reads as a volume in directional light.
function drawPine(ctx, x, y, s, pal, hazy, shadowOff) {
  const h = 150 * s;
  const w = 62 * s;
  ctx.save();
  if (hazy) ctx.globalAlpha = 0.55;
  // Cast shadow on the ground, offset along the light direction.
  groundShadow(ctx, x + shadowOff.dx * h * 0.5, y + 4, w * 0.62, 9 * s, pal.shadow.a * 0.55);
  // Trunk: cylinder with a vertical highlight stripe and a dark edge.
  const tw = 9 * s;
  ctx.fillStyle = pal.trunkDark;
  ctx.fillRect(x - tw / 2, y - 34 * s, tw, 34 * s);
  ctx.fillStyle = pal.trunkLit;
  ctx.fillRect(x - tw / 2, y - 34 * s, tw * 0.42, 34 * s);
  ctx.fillStyle = 'rgba(255,230,180,0.35)';
  ctx.fillRect(x - tw * 0.28, y - 34 * s, tw * 0.16, 34 * s);
  const tiers = [
    { top: y - h, base: y - h * 0.62, hw: w * 0.42 },
    { top: y - h * 0.74, base: y - h * 0.34, hw: w * 0.72 },
    { top: y - h * 0.48, base: y - h * 0.06, hw: w },
  ];
  for (const t of tiers) {
    // Mid triangle.
    ctx.fillStyle = pal.pineMid;
    ctx.beginPath(); ctx.moveTo(x, t.top); ctx.lineTo(x - t.hw, t.base); ctx.lineTo(x + t.hw, t.base); ctx.closePath(); ctx.fill();
    // Lit left face (sun side).
    ctx.fillStyle = pal.pineLit;
    ctx.beginPath(); ctx.moveTo(x, t.top); ctx.lineTo(x - t.hw, t.base); ctx.lineTo(x - t.hw * 0.08, t.base); ctx.closePath(); ctx.fill();
    // Dark right face.
    ctx.fillStyle = pal.pineDark;
    ctx.beginPath(); ctx.moveTo(x, t.top); ctx.lineTo(x + t.hw * 0.08, t.base); ctx.lineTo(x + t.hw, t.base); ctx.closePath(); ctx.fill();
    // Bright rim along the lit edge.
    ctx.strokeStyle = 'rgba(255,255,220,0.35)';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath(); ctx.moveTo(x, t.top); ctx.lineTo(x - t.hw, t.base); ctx.stroke();
  }
  ctx.restore();
}

function drawRock(ctx, x, y, s, pal, shadowOff) {
  groundShadow(ctx, x + shadowOff.dx * 14, y + 4, 26 * s, 7 * s, pal.shadow.a * 0.6);
  const r = 22 * s;
  // Three facets: lit top-left, mid front, dark right.
  ctx.fillStyle = '#8d9299';
  ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x - r * 0.4, y - r * 0.9); ctx.lineTo(x + r * 0.5, y - r * 0.7); ctx.lineTo(x + r * 0.2, y - r * 0.1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d6167';
  ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r * 0.2, y - r * 0.1); ctx.lineTo(x + r * 0.7, y + r * 0.25); ctx.lineTo(x + r * 0.3, y + r * 0.4); ctx.lineTo(x - r * 0.7, y + r * 0.35); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a3d42';
  ctx.beginPath(); ctx.moveTo(x + r * 0.2, y - r * 0.1); ctx.lineTo(x + r * 0.5, y - r * 0.7); ctx.lineTo(x + r * 0.95, y - r * 0.1); ctx.lineTo(x + r * 0.7, y + r * 0.25); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x - r * 0.4, y - r * 0.9); ctx.lineTo(x + r * 0.5, y - r * 0.7); ctx.stroke();
}

function drawBush(ctx, x, y, s, berries, pal, shadowOff) {
  groundShadow(ctx, x + shadowOff.dx * 8, y + 3, 24 * s, 6 * s, pal.shadow.a * 0.5);
  const r = 20 * s;
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.2, x, y, r);
  g.addColorStop(0, pal.pineLit); g.addColorStop(0.6, pal.pineMid); g.addColorStop(1, pal.pineDark);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y - r * 0.5, r, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x - r * 0.6, y - r * 0.2, r * 0.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.6, y - r * 0.2, r * 0.7, 0, Math.PI * 2); ctx.fill();
  if (berries > 0) {
    ctx.fillStyle = '#c0392b';
    for (let i = 0; i < Math.min(6, berries + 2); i += 1) {
      const bx = x - r * 0.6 + (i % 3) * r * 0.6;
      const by = y - r * 0.7 + Math.floor(i / 3) * r * 0.5;
      ctx.beginPath(); ctx.arc(bx, by, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff6b5e';
      ctx.beginPath(); ctx.arc(bx - 1, by - 1, 1.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c0392b';
    }
  }
}

function drawCabin(ctx, x, y, pal, shadowOff) {
  groundShadow(ctx, x + 40 + shadowOff.dx * 40, y + 6, 95, 12, pal.shadow.a * 0.6);
  // Walls: lit front, dark side. Roof: lit slope + shadow slope.
  ctx.fillStyle = '#6b4a2e';
  ctx.beginPath(); ctx.moveTo(x - 78, y - 58); ctx.lineTo(x + 10, y - 58); ctx.lineTo(x + 10, y + 6); ctx.lineTo(x - 78, y + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a3018';
  ctx.beginPath(); ctx.moveTo(x + 10, y - 58); ctx.lineTo(x + 62, y - 38); ctx.lineTo(x + 62, y + 6); ctx.lineTo(x + 10, y + 6); ctx.closePath(); ctx.fill();
  // Plank lines on the lit wall.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) { ctx.beginPath(); ctx.moveTo(x - 78, y - 58 + i * 16); ctx.lineTo(x + 10, y - 58 + i * 16); ctx.stroke(); }
  // Roof slopes.
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath(); ctx.moveTo(x - 92, y - 52); ctx.lineTo(x - 30, y - 96); ctx.lineTo(x + 26, y - 52); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3d2412';
  ctx.beginPath(); ctx.moveTo(x - 30, y - 96); ctx.lineTo(x + 78, y - 52); ctx.lineTo(x + 26, y - 52); ctx.closePath(); ctx.fill();
  // Broken roof hole + door + window glow.
  ctx.fillStyle = '#1c1006';
  ctx.beginPath(); ctx.moveTo(x - 52, y - 74); ctx.lineTo(x - 30, y - 96); ctx.lineTo(x - 8, y - 74); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#241608';
  ctx.fillRect(x - 52, y - 34, 26, 40);
  ctx.fillStyle = 'rgba(255,190,90,0.85)';
  ctx.fillRect(x - 12, y - 44, 18, 16);
  ctx.strokeStyle = '#2c1a0c'; ctx.lineWidth = 2;
  ctx.strokeRect(x - 12, y - 44, 18, 16);
}

function drawFire(ctx, x, y, level, t, pal) {
  const glowR = 60 + level * 1.6;
  // Stone ring: shaded pebbles.
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const sx = x + Math.cos(a) * 26; const sy = y + Math.sin(a) * 9;
    ctx.fillStyle = i % 2 ? '#6d6f75' : '#8d8f96';
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(sx - 2, sy - 2, 2, 0, Math.PI * 2); ctx.fill();
  }
  // Logs: crossed cylinders with highlight.
  ctx.save(); ctx.translate(x, y - 4);
  ctx.rotate(0.5); ctx.fillStyle = '#4a2c17'; ctx.fillRect(-20, -4, 40, 8); ctx.fillStyle = '#8a5a34'; ctx.fillRect(-20, -4, 40, 3); ctx.restore();
  ctx.save(); ctx.translate(x, y - 4);
  ctx.rotate(-0.5); ctx.fillStyle = '#4a2c17'; ctx.fillRect(-20, -4, 40, 8); ctx.fillStyle = '#8a5a34'; ctx.fillRect(-20, -4, 40, 3); ctx.restore();
  // Flame: layered teardrops, flickering with time.
  const fl = 1 + Math.sin(t * 7) * 0.08 + Math.sin(t * 13.7) * 0.05;
  const layers = [
    { c: 'rgba(255,80,20,0.55)', h: 52 * fl, w: 30 },
    { c: 'rgba(255,150,30,0.85)', h: 40 * fl, w: 22 },
    { c: 'rgba(255,220,90,0.95)', h: 28 * fl, w: 14 },
    { c: 'rgba(255,255,220,0.98)', h: 16 * fl, w: 7 },
  ];
  for (const L of layers) {
    ctx.fillStyle = L.c;
    ctx.beginPath();
    ctx.moveTo(x, y - 6 - L.h);
    ctx.bezierCurveTo(x + L.w, y - L.h * 0.5, x + L.w * 0.7, y - 4, x, y - 4);
    ctx.bezierCurveTo(x - L.w * 0.7, y - 4, x - L.w, y - L.h * 0.5, x, y - 6 - L.h);
    ctx.fill();
  }
  // Rising embers, deterministic in t.
  ctx.fillStyle = '#ffb347';
  for (let i = 0; i < 10; i += 1) {
    const ph = (t * 0.5 + i * 0.13) % 1;
    const ex = x + Math.sin(i * 2.7 + t * 2) * 14 * ph;
    const ey = y - 10 - ph * 70;
    ctx.globalAlpha = 1 - ph;
    ctx.fillRect(ex, ey, 2.2, 2.2);
  }
  ctx.globalAlpha = 1;
  void glowR;
}

function drawArka(ctx, x, y, dir, swing, swingKind, carryingTorch, t, pal, shadowOff, phase) {
  groundShadow(ctx, x + shadowOff.dx * 22, y + 2, 20, 6, 0.35);
  const bob = Math.sin(t * 6) * 1.5;
  ctx.save();
  ctx.translate(x, y + bob);
  // Legs: two shaded shapes.
  ctx.fillStyle = '#3a2c1c';
  ctx.beginPath(); ctx.ellipse(-7, -8, 5, 9, 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(7, -8, 5, 9, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d4630';
  ctx.beginPath(); ctx.ellipse(-8, -8, 2.5, 8, 0.15, 0, Math.PI * 2); ctx.fill();
  // Torso: shaded tunic, lit on the light side, rim light edge.
  const tg = ctx.createLinearGradient(-14, 0, 14, 0);
  tg.addColorStop(0, '#7a5a34'); tg.addColorStop(0.55, '#a87c46'); tg.addColorStop(1, '#5d4023');
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.moveTo(-13, -34); ctx.quadraticCurveTo(-15, -16, -11, -12); ctx.lineTo(11, -12); ctx.quadraticCurveTo(15, -16, 13, -34); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,170,0.6)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-13, -32); ctx.quadraticCurveTo(-15, -16, -11, -13); ctx.stroke();
  // Belt + satchel.
  ctx.fillStyle = '#2e2113'; ctx.fillRect(-13, -18, 26, 4);
  ctx.fillStyle = '#8a6a3e'; ctx.fillRect(8, -24, 8, 10);
  // Head: shaded sphere, hair cap, face shadow.
  const hg = ctx.createRadialGradient(-4, -46, 2, 0, -42, 12);
  hg.addColorStop(0, '#f2c99a'); hg.addColorStop(1, '#c98f5a');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(0, -42, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2410';
  ctx.beginPath(); ctx.arc(0, -45, 11, Math.PI, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-11, -43, 4, 0, Math.PI * 2); ctx.fill();
  // Arm + axe or torch, swinging.
  const armA = swing > 0 ? -1.9 + (0.35 - swing) * 6 : -0.6;
  ctx.save();
  ctx.translate(dir * 10, -30);
  ctx.rotate(dir * armA * 0.5);
  ctx.strokeStyle = '#a87c46'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dir * 14, -6); ctx.stroke();
  if (swingKind === 'axe' || !carryingTorch) {
    // Axe: wooden haft + steel head with a bright edge.
    ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(dir * 14, -6); ctx.lineTo(dir * 26, -26); ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath(); ctx.moveTo(dir * 26, -26); ctx.lineTo(dir * 38, -32); ctx.lineTo(dir * 36, -18); ctx.lineTo(dir * 26, -14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f6f8';
    ctx.beginPath(); ctx.moveTo(dir * 36, -31); ctx.lineTo(dir * 38, -32); ctx.lineTo(dir * 36, -18); ctx.closePath(); ctx.fill();
  } else {
    ctx.strokeStyle = '#5d4023'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(dir * 14, -6); ctx.lineTo(dir * 24, -24); ctx.stroke();
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath(); ctx.arc(dir * 24, -30, 7 + Math.sin(t * 9) * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a0';
    ctx.beginPath(); ctx.arc(dir * 24, -30, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.restore();
  void phase;
}

function drawWolf(ctx, w, t, pal, shadowOff, phase) {
  const lunging = w.state === 'lunging';
  groundShadow(ctx, w.x + shadowOff.dx * 20, w.y + 2, 26, 7, 0.35);
  const dir = w.x < 640 ? 1 : -1;
  const bob = lunging ? Math.sin(t * 18) * 2 : Math.sin(t * 3 + w.angle) * 1;
  ctx.save();
  ctx.translate(w.x, w.y + bob);
  // Legs: shaded, extended when lunging.
  ctx.fillStyle = '#2c2e33';
  const legSpread = lunging ? 12 : 6;
  for (const lx of [-16, -6, 6, 16]) {
    ctx.beginPath(); ctx.ellipse(lx, -6, 3.5, 9 + (lunging ? 3 : 0), lx > 0 ? 0.3 : -0.3, 0, Math.PI * 2); ctx.fill();
  }
  void legSpread;
  // Body: shaded ellipsoid, lit top, dark belly line.
  const bg = ctx.createLinearGradient(0, -34, 0, -6);
  bg.addColorStop(0, w.coat); bg.addColorStop(0.6, w.coat); bg.addColorStop(1, '#232428');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.ellipse(0, -20, 30, 14, lunging ? -0.12 : 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = w.belly;
  ctx.beginPath(); ctx.ellipse(0, -12, 24, 7, 0, 0, Math.PI); ctx.fill();
  // Rim light along the back.
  ctx.strokeStyle = 'rgba(255,240,200,0.45)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, -20, 30, 14, 0, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  // Tail.
  ctx.strokeStyle = w.coat; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-28, -24); ctx.quadraticCurveTo(-42, -30, -44, -16); ctx.stroke();
  // Head: shaded, snout, ears.
  const hx = dir * 30;
  ctx.fillStyle = w.coat;
  ctx.beginPath(); ctx.arc(hx, -32, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx - 8, -40); ctx.lineTo(hx - 11, -52); ctx.lineTo(hx - 2, -42); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + 4, -41); ctx.lineTo(hx + 8, -52); ctx.lineTo(hx + 11, -40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a3b40';
  ctx.beginPath(); ctx.ellipse(hx + dir * 10, -28, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Eyes: catch the light, glow at night.
  const eyeGlow = phase === 'night' || phase === 'dusk';
  if (eyeGlow) {
    ctx.shadowColor = '#ffd23e'; ctx.shadowBlur = 8;
    ctx.fillStyle = '#ffe14d';
  } else ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(hx + dir * 4, -34, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  // Lunge snarl.
  if (lunging) {
    ctx.fillStyle = '#1c1c1e';
    ctx.beginPath(); ctx.ellipse(hx + dir * 11, -24, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(hx + dir * 8, -26, 2, 3); ctx.fillRect(hx + dir * 12, -26, 2, 3);
  }
  ctx.restore();
}

function drawTrader(ctx, x, y, t, pal, shadowOff) {
  groundShadow(ctx, x + shadowOff.dx * 18, y + 2, 20, 6, 0.35);
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#2e2a24';
  ctx.beginPath(); ctx.ellipse(-7, -8, 5, 9, 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(7, -8, 5, 9, -0.12, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(-15, 0, 15, 0);
  g.addColorStop(0, '#5a4a6b'); g.addColorStop(0.6, '#7a68a0'); g.addColorStop(1, '#453a55');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-15, -36); ctx.quadraticCurveTo(-17, -14, -12, -10); ctx.lineTo(12, -10); ctx.quadraticCurveTo(17, -14, 15, -36); ctx.closePath(); ctx.fill();
  // Wide-brim hat + beard.
  ctx.fillStyle = '#3a2c1c';
  ctx.beginPath(); ctx.ellipse(0, -50, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -52, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#d8d8d8';
  ctx.beginPath(); ctx.moveTo(-8, -42); ctx.lineTo(8, -42); ctx.lineTo(0, -28); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8c9a0';
  ctx.beginPath(); ctx.arc(0, -44, 8, 0, Math.PI * 2); ctx.fill();
  // Pack.
  ctx.fillStyle = '#6b4a2e'; ctx.fillRect(-22, -30, 8, 14);
  ctx.restore();
  // Speech bubble.
  ctx.save();
  ctx.font = 'italic 15px Georgia, serif';
  const line = '"Fine pelts, friend. The night comes fast."';
  const tw = ctx.measureText(line).width + 24;
  const bx = Math.min(x + 30, 1280 - tw - 8); const by = y - 150;
  ctx.fillStyle = 'rgba(255,250,235,0.96)';
  rr(ctx, bx, by, tw, 34, 10); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 26, by + 30); ctx.lineTo(x + 14, by + 44); ctx.lineTo(x + 40, by + 32); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2c1c';
  ctx.fillText(line, bx + 12, by + 22);
  ctx.restore();
  void t; void pal;
}

function drawRabbit(ctx, x, y, t, pal, shadowOff) {
  groundShadow(ctx, x + shadowOff.dx * 8, y + 1, 10, 3.5, 0.3);
  const hop = Math.abs(Math.sin(t * 2.2)) * -6;
  ctx.save(); ctx.translate(x, y + hop);
  ctx.fillStyle = '#d8cfc2';
  ctx.beginPath(); ctx.ellipse(0, -8, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(7, -14, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9beb0';
  ctx.beginPath(); ctx.ellipse(4, -26, 2.5, 8, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(9, -26, 2.5, 8, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c2c2c';
  ctx.beginPath(); ctx.arc(9, -15, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  void pal;
}

function drawStructures(ctx, state, pal, shadowOff) {
  const s = state.structures;
  if (s.shelter) {
    const x = 520; const y = 470;
    groundShadow(ctx, x + shadowOff.dx * 30, y + 4, 55, 9, pal.shadow.a * 0.6);
    // Lean-to: lit roof slope + dark underside, shaded poles.
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath(); ctx.moveTo(x - 55, y - 6); ctx.lineTo(x + 45, y - 58); ctx.lineTo(x + 58, y - 52); ctx.lineTo(x - 42, y - 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a3018';
    ctx.beginPath(); ctx.moveTo(x - 42, y - 2); ctx.lineTo(x + 58, y - 52); ctx.lineTo(x + 58, y - 8); ctx.lineTo(x - 30, y + 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath(); ctx.moveTo(x - 50 + i * 20, y - 12 - i * 9); ctx.lineTo(x - 38 + i * 20, y - 2 - i * 9); ctx.stroke();
    }
    ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - 48, y - 4); ctx.lineTo(x + 50, y - 54); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 40, y + 2); ctx.lineTo(x - 46, y - 40); ctx.stroke();
  }
  if (s.spikes) {
    // Ring of sharpened stakes around the camp, lit on one side.
    ctx.save();
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2 + 0.2;
      const sx = CAMP.x + Math.cos(a) * 118; const sy = CAMP.y + Math.sin(a) * 52;
      const h = 26 + (i % 3) * 4;
      ctx.fillStyle = '#6b4a2e';
      ctx.beginPath(); ctx.moveTo(sx - 4, sy); ctx.lineTo(sx, sy - h); ctx.lineTo(sx + 4, sy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a87c46';
      ctx.beginPath(); ctx.moveTo(sx - 4, sy); ctx.lineTo(sx, sy - h); ctx.lineTo(sx, sy); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  if (s.palisade) {
    ctx.save();
    for (let i = 0; i < 9; i += 1) {
      const px = CAMP.x - 150 + i * 37; const py = CAMP.y - 78;
      ctx.fillStyle = '#5d4023'; ctx.fillRect(px, py - 44, 12, 46);
      ctx.fillStyle = '#8a5a34'; ctx.fillRect(px, py - 44, 5, 46);
      ctx.fillStyle = '#4a3018';
      ctx.beginPath(); ctx.moveTo(px, py - 44); ctx.lineTo(px + 6, py - 54); ctx.lineTo(px + 12, py - 44); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

// ---- scene composition, light, HUD, screens ----

function drawSky(ctx, state, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, pal.sky[0]); g.addColorStop(0.55, pal.sky[1]); g.addColorStop(1, pal.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 2);
  // Sun / moon with halo and god rays.
  const sx = pal.sunX; const sy = pal.sunY;
  const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 190);
  halo.addColorStop(0, pal.halo); halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo; ctx.fillRect(sx - 190, sy - 190, 380, 380);
  if (state.phase === 'day' || state.phase === 'dawn') {
    ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = pal.sun; ctx.lineWidth = 5;
    for (let i = 0; i < 7; i += 1) {
      const a = -0.4 + i * 0.22;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * 700, sy + Math.sin(a) * 700); ctx.stroke();
    }
    ctx.restore();
  }
  if (state.phase === 'night') {
    // Stars.
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 90; i += 1) {
      const px = (i * 137.5) % W; const py = (i * 89.3) % 240;
      ctx.globalAlpha = 0.25 + ((i * 7) % 10) / 14;
      ctx.fillRect(px, py, 1.8, 1.8);
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sx, sy, state.phase === 'night' ? 30 : 38, 0, Math.PI * 2); ctx.fill();
  if (state.phase === 'night') {
    ctx.fillStyle = 'rgba(160,170,200,0.5)';
    ctx.beginPath(); ctx.arc(sx - 10, sy - 6, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 8, sy + 8, 4, 0, Math.PI * 2); ctx.fill();
  }
  if (state.event === 'bloodmoon' && state.phase === 'night') {
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath(); ctx.arc(sx - 6, sy - 4, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,120,90,0.35)';
    ctx.beginPath(); ctx.arc(sx, sy, 48, 0, Math.PI * 2); ctx.fill();
  }
  if (state.event === 'aurora' && state.phase === 'night') {
    ctx.save(); ctx.globalAlpha = 0.5;
    for (let i = 0; i < 3; i += 1) {
      ctx.strokeStyle = ['#3fe08a', '#7ae0ff', '#b07aff'][i];
      ctx.lineWidth = 14 - i * 3;
      ctx.beginPath();
      ctx.moveTo(120 + i * 60, 60);
      ctx.bezierCurveTo(350, 20 + i * 30, 700, 110 - i * 20, 1120, 50 + i * 20);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Clouds: shaded puffs.
  ctx.save();
  for (const [cx, cy, cs] of [[240, 70, 1], [640, 140, 0.8], [1220, 50, 0.7]]) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(cx, cy, 70 * cs, 16 * cs, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 40 * cs, cy + 6, 50 * cs, 13 * cs, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(120,120,160,0.25)';
    ctx.beginPath(); ctx.ellipse(cx + 10, cy + 12, 60 * cs, 8 * cs, 0, 0, Math.PI); ctx.fill();
  }
  ctx.restore();
  // Distant ridge + far pine silhouettes, hazed.
  ctx.fillStyle = state.phase === 'night' ? '#16233f' : '#5d7a52';
  ctx.beginPath(); ctx.moveTo(0, HORIZON);
  ctx.lineTo(180, 210); ctx.lineTo(420, 258); ctx.lineTo(700, 205); ctx.lineTo(980, 262); ctx.lineTo(1280, 220); ctx.lineTo(1280, HORIZON);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.fogFar;
  ctx.fillRect(0, HORIZON - 60, W, 60);
}

function drawGround(ctx, state, pal, t) {
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, pal.ground[0]); g.addColorStop(0.5, pal.ground[1]); g.addColorStop(1, pal.ground[2]);
  ctx.fillStyle = g; ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // Ground texture: shaded grass tufts and dirt patches, denser near the camera.
  ctx.save();
  for (let i = 0; i < 130; i += 1) {
    const px = (i * 97.3) % W; const py = HORIZON + ((i * 61.7) % (H - HORIZON));
    const near = (py - HORIZON) / (H - HORIZON);
    ctx.globalAlpha = 0.12 + near * 0.25;
    ctx.fillStyle = i % 3 ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,220,0.25)';
    ctx.beginPath(); ctx.ellipse(px, py, 8 + near * 14, 3 + near * 4, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Worn path from camp to the cabin.
  ctx.strokeStyle = 'rgba(210,180,130,0.4)'; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(CAMP.x - 30, CAMP.y + 10); ctx.quadraticCurveTo(400, 560, 230, 430); ctx.stroke();
  ctx.strokeStyle = 'rgba(160,130,90,0.35)'; ctx.lineWidth = 18;
  ctx.beginPath(); ctx.moveTo(CAMP.x - 30, CAMP.y + 10); ctx.quadraticCurveTo(400, 560, 230, 430); ctx.stroke();
  ctx.restore();
  // River on the right: shaded water with a reflection shimmer.
  const rg = ctx.createLinearGradient(1060, 0, 1280, 0);
  rg.addColorStop(0, state.phase === 'night' ? '#16283f' : '#3f7ea8');
  rg.addColorStop(1, state.phase === 'night' ? '#0d1a2e' : '#7ec4e0');
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.moveTo(1085, 430); ctx.quadraticCurveTo(1060, 560, 1100, 720); ctx.lineTo(1280, 720); ctx.lineTo(1280, 430); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i += 1) {
    const wy = 470 + i * 42 + Math.sin(t * 1.5 + i * 2) * 4;
    ctx.beginPath(); ctx.moveTo(1120 + (i % 2) * 40, wy); ctx.quadraticCurveTo(1180, wy + 4, 1250, wy); ctx.stroke();
  }
  // Fog bands at dawn/dusk.
  if (state.phase === 'dawn' || state.phase === 'dusk') {
    ctx.fillStyle = pal.fog;
    ctx.fillRect(0, HORIZON - 10, W, 46);
    ctx.fillRect(0, 470, W, 30);
  }
}

function drawFireLight(ctx, state, pal) {
  if (!state.structures.fire) return;
  const level = state.structures.fireLevel;
  const r = 150 + level * 2.2;
  const g = ctx.createRadialGradient(CAMP.x, CAMP.y - 10, 20, CAMP.x, CAMP.y - 10, r);
  g.addColorStop(0, `rgba(255,170,60,${0.5 * (level / 100) + 0.15})`);
  g.addColorStop(0.5, `rgba(255,120,30,${0.22 * (level / 100) + 0.06})`);
  g.addColorStop(1, 'rgba(255,110,20,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(CAMP.x, CAMP.y - 10, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Fire label.
  ctx.save();
  ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,220,150,0.95)';
  ctx.fillText(`FIRE ${Math.round(level)}%`, CAMP.x, CAMP.y + 96);
  ctx.restore();
}

function drawRain(ctx, t) {
  ctx.save();
  ctx.strokeStyle = 'rgba(180,200,230,0.45)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 70; i += 1) {
    const px = (i * 173.7 + t * 420) % 1340 - 30;
    const py = (i * 251.3 + t * 900) % 760 - 20;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 8, py + 22); ctx.stroke();
  }
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x, y, w, h, 4); ctx.fill();
  ctx.fillStyle = color; rr(ctx, x + 1, y + 1, Math.max(2, (w - 2) * Math.max(0, Math.min(1, frac))), h - 2, 3); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 4, y + h - 4);
  ctx.textAlign = 'right';
  ctx.fillText(String(value), x + w - 4, y + h - 4);
  ctx.textAlign = 'left';
}

function drawHUD(ctx, state) {
  const pal = PAL[state.phase];
  ctx.save();
  // Top-left panel.
  ctx.fillStyle = 'rgba(10,14,22,0.72)'; rr(ctx, 12, 12, 296, 128, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; rr(ctx, 12, 12, 296, 128, 10); ctx.stroke();
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 16px system-ui, sans-serif';
  const phaseName = state.phase.toUpperCase();
  ctx.fillText(`DAY ${state.day} · ${phaseName}`, 24, 34);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`SCORE ${state.score.toLocaleString('en-US')}   ·   NIGHTS ${state.nightsSurvived}/5`, 24, 56);
  bar(ctx, 24, 64, 170, 16, state.health / 100, '#e74c3c', 'HEALTH', Math.round(state.health));
  bar(ctx, 24, 84, 170, 16, state.hunger / 100, '#f39c12', 'HUNGER', Math.round(state.hunger));
  bar(ctx, 24, 104, 170, 16, state.warmth / 100, '#3498db', 'WARMTH', Math.round(state.warmth));
  // Day/night dial.
  ctx.beginPath(); ctx.arc(262, 96, 26, 0, Math.PI * 2);
  ctx.fillStyle = state.phase === 'night' ? '#1c2f5e' : '#ffe9a8'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke();
  const dialA = -Math.PI / 2 + (PHASES.indexOf(state.phase) + state.phaseT / 60) * Math.PI / 2;
  ctx.fillStyle = state.phase === 'night' ? '#e8eefc' : '#ff9a2a';
  ctx.beginPath(); ctx.arc(262 + Math.cos(dialA) * 17, 96 + Math.sin(dialA) * 17, 7, 0, Math.PI * 2); ctx.fill();
  // Top-right: objectives + wolves.
  ctx.fillStyle = 'rgba(10,14,22,0.72)'; rr(ctx, 972, 12, 296, 128, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; rr(ctx, 972, 12, 296, 128, 10); ctx.stroke();
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('OBJECTIVES', 984, 30);
  ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = '#fff';
  state.objectives.forEach((o, i) => {
    const y = 50 + i * 18;
    ctx.fillStyle = o.done ? '#7ee08a' : '#fff';
    ctx.fillText(`${o.done ? '✓' : '○'} ${o.label}  ${o.cur}/${o.max}`, 984, y);
  });
  ctx.restore();
  // Wolves panel sits just under the objectives panel (own box, no overlap).
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,22,0.72)'; rr(ctx, 972, 148, 296, 86, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; rr(ctx, 972, 148, 296, 86, 10); ctx.stroke();
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('WOLVES NEAR', 984, 166);
  ctx.font = '12px system-ui, sans-serif';
  if (state.phase === 'day') {
    ctx.fillStyle = '#c8d0dc';
    ctx.fillText('No wolves in daylight —', 984, 184);
    ctx.fillText('they return at night.', 984, 202);
  } else {
    state.wolves.forEach((w, i) => {
      const y = 184 + i * 18;
      ctx.fillStyle = w.driven ? '#7ee08a' : w.state === 'lunging' ? '#ff6b5e' : '#fff';
      ctx.fillText(`${w.name} ${w.title} — ${w.driven ? 'DRIVEN OFF' : w.state.toUpperCase()} · ${w.dist} m`, 984, y);
    });
  }
  ctx.restore();
  // Toasts, top centre.
  ctx.save();
  ctx.textAlign = 'center';
  state.toasts.forEach((t, i) => {
    const y = 22 + i * 30;
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t.t - 3));
    ctx.font = 'bold 14px system-ui, sans-serif';
    const tw = ctx.measureText(t.text).width + 28;
    ctx.fillStyle = 'rgba(10,14,22,0.78)'; rr(ctx, 640 - tw / 2, y - 2, tw, 24, 12); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.fillText(t.text, 640, y + 15);
  });
  ctx.globalAlpha = 1;
  // Event banner.
  if (state.banner) {
    const ev = state.event && state.banner === state.event ? state.event : null;
    const title = state.banner === 'trader' ? 'WANDERING TRADER' : (ev ? { storm: 'STORM FRONT', bloodmoon: 'BLOOD MOON', aurora: 'AURORA NIGHT' }[ev] : state.banner.toUpperCase());
    const line = state.banner === 'trader' ? 'Old Fen has rare goods for pelts' : (ev ? { storm: 'Rain hammers the vale — the fire sputters, wolves grow bold', bloodmoon: 'Wolves bolder — an extra wolf joins the hunt', aurora: 'Green fire dances overhead — the wolves are calm tonight' }[ev] : '');
    ctx.font = 'bold 20px system-ui, sans-serif';
    const tw = Math.max(ctx.measureText(title).width, ctx.measureText(line).width) + 40;
    const by = 118;
    ctx.fillStyle = state.banner === 'bloodmoon' || ev === 'bloodmoon' ? 'rgba(90,10,10,0.85)' : 'rgba(10,14,22,0.82)';
    rr(ctx, 640 - tw / 2, by, tw, 52, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.6)'; ctx.stroke();
    ctx.fillStyle = '#ffd98a'; ctx.fillText(title, 640, by + 22);
    ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = '#fff';
    ctx.fillText(line, 640, by + 42);
  }
  ctx.restore();
  drawBottomBar(ctx, state);
}

function drawBottomBar(ctx, state) {
  const slots = [
    ['Wood', state.inv.wood, '#a87c46'], ['Stone', state.inv.stone, '#8d9299'],
    ['Berries', state.inv.berries, '#c0392b'], ['Mushroom', state.inv.mushroom, '#b07a3e'],
    ['Fiber', state.inv.fiber, '#c9a86a'], ['Flint', state.inv.flint, '#5d6167'],
    ['Fish', state.inv.fish, '#5aa0c8'], ['Herbs', state.inv.herbs, '#4d8a4a'],
  ];
  const extra = [
    ['Resin', state.inv.resin], ['Bone', state.inv.bone], ['Pelts', state.inv.pelts], ['Meals', state.inv.meals],
  ];
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,22,0.78)'; rr(ctx, 12, 628, 1256, 80, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; rr(ctx, 12, 628, 1256, 80, 10); ctx.stroke();
  slots.forEach(([name, n, color], i) => {
    const x = 24 + i * 108;
    ctx.fillStyle = i === state.selected ? 'rgba(255,217,138,0.35)' : 'rgba(255,255,255,0.08)';
    rr(ctx, x, 638, 100, 34, 6); ctx.fill();
    ctx.strokeStyle = i === state.selected ? '#ffd98a' : 'rgba(255,255,255,0.2)'; ctx.stroke();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x + 14, 655, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(name, x + 26, 652);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`×${n}`, x + 26, 667);
  });
  ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
  extra.forEach(([name, n], i) => {
    ctx.fillText(`${name} ×${n}`, 920 + i * 84, 660);
  });
  ctx.fillStyle = '#c8d0dc'; ctx.font = '12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('WASD move · Click chop/fight · E gather · Q eat · F campfire · B build · 1–8 select · P pause · M mute', 640, 694);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawSummary(ctx, state) {
  const st = state.nightStats || { score: 780, total: 1020, driven: 2, slain: 1, wood: 24, crafted: 6, standing: 5 };
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,24,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(12,18,30,0.94)'; rr(ctx, 340, 110, 600, 500, 14); ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; rr(ctx, 340, 110, 600, 500, 14); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('SURVIVED NIGHT 1', 640, 164);
  ctx.fillStyle = '#fff'; ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('Dawn breaks over Emberfall Vale. The camp still stands.', 640, 192);
  ctx.font = '17px system-ui, sans-serif'; ctx.textAlign = 'left';
  const rows = [
    ['Score this night', `${st.score} pts`],
    ['Total score', `${st.total} pts`],
    ['Wolves driven off', `${st.driven}  ·  slain ${st.slain}`],
    ['Wood gathered', `${st.wood}  ·  Crafted ${st.crafted}`],
    ['Structures standing', `${st.standing}`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 236 + i * 30;
    ctx.fillStyle = '#c8d0dc'; ctx.fillText(k, 400, y);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'right'; ctx.fillText(v, 880, y);
    ctx.textAlign = 'left'; ctx.font = '17px system-ui, sans-serif';
  });
  // Score per night bar chart.
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('SCORE PER NIGHT', 400, 414);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; rr(ctx, 400, 428, 480, 26, 5); ctx.fill();
  const bw = Math.min(480, (st.score / 1000) * 480);
  const bg = ctx.createLinearGradient(400, 0, 880, 0);
  bg.addColorStop(0, '#f39c12'); bg.addColorStop(1, '#ffd98a');
  ctx.fillStyle = bg; rr(ctx, 400, 428, bw, 26, 5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`Night 1 — ${st.score}`, 410, 446);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a'; ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Night 2 comes at dusk — visit the shop first', 640, 500);
  ctx.fillStyle = '#c8d0dc'; ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Press Enter for the shop  ·  S to save  ·  Esc for title', 640, 528);
  ctx.restore();
}

function drawTitle(ctx, state, best) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,24,0.45)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 58px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 18;
  ctx.fillText('EMBERFALL VALE', 640, 220);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff'; ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText("Arka's Five Nights in the Pine Valley", 640, 258);
  ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = '#e8eefc';
  ctx.fillText('Chop pines by day. Raise fire and wall by dusk. Hold the campfire against', 640, 310);
  ctx.fillText('Greymaw, Ash and Bramble when the wolves come at night.', 640, 334);
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press Enter to start a new game', 640, 400);
  ctx.fillStyle = '#c8d0dc'; ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD move · Click chop / fight · E gather · F campfire · B build · Q eat · P pause · M mute · S save', 640, 440);
  if (best > 0) { ctx.fillStyle = '#7ee08a'; ctx.fillText(`Best score: ${best.toLocaleString('en-US')}`, 640, 472); }
  ctx.fillStyle = '#9aa4b2'; ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('5 nights · 3 wolves · 12 craftables · 6 upgrades · 4 events · 3 save slots', 640, 600);
  ctx.restore();
}

function drawMenuPanel(ctx, title, lines, sel) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,24,0.6)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(12,18,30,0.96)'; rr(ctx, 380, 90, 520, 540, 14); ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; rr(ctx, 380, 90, 520, 540, 14); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(title, 640, 132);
  ctx.textAlign = 'left'; ctx.font = '15px system-ui, sans-serif';
  lines.forEach((ln, i) => {
    const y = 168 + i * 36;
    if (i === sel) { ctx.fillStyle = 'rgba(255,217,138,0.2)'; rr(ctx, 396, y - 20, 488, 30, 6); ctx.fill(); }
    ctx.fillStyle = i === sel ? '#ffd98a' : '#fff';
    ctx.fillText(ln, 408, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#c8d0dc'; ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('↑ ↓ choose · Enter confirm · B / Esc close', 640, 606);
  ctx.restore();
}

function draw(ctx, state, screen, best) {
  const pal = PAL[state.phase];
  const t = state.time;
  const shadowOff = { dx: pal.shadow.dx, dy: pal.shadow.dy };
  drawSky(ctx, state, pal);
  drawGround(ctx, state, pal, t);
  // World objects, far to near (sorted by y).
  const items = [];
  for (const p of state.pines) if (p.hits > 0) items.push({ y: p.y, f: () => {
    drawPine(ctx, p.x, p.y, p.s, pal, p.band === 0, shadowOff);
    if (p.hits === 1) {
      ctx.save(); ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10,14,22,0.75)'; rr(ctx, p.x - 42, p.y - 178 * p.s - 22, 84, 20, 9); ctx.fill();
      ctx.fillStyle = '#ffd98a'; ctx.fillText('1 hit left', p.x, p.y - 178 * p.s - 8);
      ctx.restore();
    }
  } });
  for (const r of state.rocks) if (r.stone > 0) items.push({ y: r.y, f: () => drawRock(ctx, r.x, r.y, r.s, pal, shadowOff) });
  for (const b of state.bushes) items.push({ y: b.y, f: () => drawBush(ctx, b.x, b.y, 1, b.berries, pal, shadowOff) });
  for (const pk of state.pickups) {
    if (pk.taken) continue;
    items.push({ y: pk.y, f: () => {
      groundShadow(ctx, pk.x, pk.y + 2, 8, 3, 0.3);
      ctx.fillStyle = pk.kind === 'mushroom' ? '#c0392b' : pk.kind === 'herbs' ? '#4d8a4a' : '#8d9299';
      ctx.beginPath(); ctx.arc(pk.x, pk.y - 6, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(pk.x - 2, pk.y - 8, 2, 0, Math.PI * 2); ctx.fill();
    } });
  }
  items.push({ y: state.cabin.y, f: () => drawCabin(ctx, state.cabin.x, state.cabin.y, pal, shadowOff) });
  items.push({ y: CAMP.y, f: () => { drawStructures(ctx, state, pal, shadowOff); if (state.structures.fire) drawFire(ctx, CAMP.x, CAMP.y, state.structures.fireLevel, t, pal); } });
  if (state.trader) items.push({ y: 520, f: () => drawTrader(ctx, 860, 520, t, pal, shadowOff) });
  items.push({ y: state.rabbit.y, f: () => drawRabbit(ctx, state.rabbit.x, state.rabbit.y, t, pal, shadowOff) });
  if (state.phase === 'night' || state.phase === 'dusk') {
    for (const w of state.wolves) {
      if (w.driven) continue;
      items.push({ y: w.y, f: () => drawWolf(ctx, w, t, pal, shadowOff, state.phase) });
    }
  }
  items.push({ y: state.player.y, f: () => drawArka(ctx, state.player.x, state.player.y, state.player.dir, state.player.swing, state.player.swingKind, state.player.carryingTorch || state.phase === 'night', t, pal, shadowOff, state.phase) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.f();
  // Night tint, then firelight, then directional wash.
  if (pal.nightTint !== 'rgba(0,0,0,0)') { ctx.fillStyle = pal.nightTint; ctx.fillRect(0, 0, W, H); }
  drawFireLight(ctx, state, pal);
  ctx.fillStyle = pal.wash; ctx.fillRect(0, 0, W, H);
  if (state.event === 'storm' && (state.phase === 'night' || state.phase === 'dusk')) drawRain(ctx, t);
  // Vignette: darkens the frame edges for depth.
  const vg = ctx.createRadialGradient(640, 360, 300, 640, 360, 760);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  // HUD + screens.
  if (screen !== SCREEN_SUMMARY) drawHUD(ctx, state);
  if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
  if (screen === SCREEN_PAUSED) {
    ctx.save(); ctx.fillStyle = 'rgba(8,12,24,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText('PAUSED', 640, 340);
    ctx.fillStyle = '#fff'; ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('P resume · S save · Esc title', 640, 380);
    ctx.restore();
  }
  if (screen === SCREEN_SUMMARY) drawSummary(ctx, state);
  if (screen === SCREEN_OVER) {
    ctx.save(); ctx.fillStyle = 'rgba(8,12,24,0.7)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ff6b5e'; ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('THE VALE CLAIMS ARKA', 640, 330);
    ctx.fillStyle = '#fff'; ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(`He fell on night ${state.day} with ${state.score.toLocaleString('en-US')} points.`, 640, 372);
    ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('Press Enter to try again', 640, 420);
    ctx.restore();
  }
  if (state.buildOpen) drawBuildMenu(ctx, state);
  if (state.shopOpen) drawShopMenu(ctx, state);
}

// Build / shop menus are drawn by main.js through this helper (kept separate so
// the world renderer stays free of menu state).
export function drawBuildMenu(ctx, state) {
  const lines = [];
  for (const c of CRAFTABLES) {
    const cost = Object.entries(c.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    lines.push(`${c.name} — ${cost} · ${c.desc}`);
  }
  drawMenuPanel(ctx, 'CRAFTING — 12 recipes', lines, state.buildSel);
}
export function drawShopMenu(ctx, state) {
  const lines = [];
  for (const u of UPGRADES) lines.push(`${u.name} — ${u.cost} pelts · ${u.desc}`);
  drawMenuPanel(ctx, "OLD FEN'S WARES", lines, state.shopSel);
}
