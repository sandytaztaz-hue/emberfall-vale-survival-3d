// Emberfall Vale — canvas renderer (re-authored for the Viking fix).
// One clear job: paint the whole frame from the world state — sky, ground,
// forest, structures, creatures, hero, HUD and screens — in a shaded
// low-poly language where every object has a lit side and a shadow side.
// The forest dominates: tall pines run the full width behind every figure.
import { W, H, HORIZON, PAL, CRAFTABLES, UPGRADES, EVENTS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'game-over';
export const SCREEN_SUMMARY = 'summary';

const CAMP_X = 640;
const CAMP_Y = 505;
const GOLD = '#f2c14e';
const CREAM = '#f5ead0';

// ---------- small helpers ----------
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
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
function panel(ctx, x, y, w, h, fill = 'rgba(12,18,28,0.78)', stroke = 'rgba(255,255,255,0.16)') {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
function text(ctx, str, x, y, font, color, align = 'left', baseline = 'alphabetic') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}
function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}
function bar(ctx, x, y, w, h, frac, color, track = 'rgba(255,255,255,0.18)') {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = track;
  ctx.fill();
  if (frac > 0) {
    rr(ctx, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
}
function shadowUnder(ctx, x, y, rx, ry, a = 0.3) {
  ellipse(ctx, x, y, rx, ry, `rgba(0,0,0,${a})`);
}

// ---------- sky, land, forest ----------
function drawSky(ctx, pal, phase, blood) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
  g.addColorStop(0, pal.sky[0]);
  g.addColorStop(0.55, pal.sky[1]);
  g.addColorStop(1, pal.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HORIZON + 60);
  const sx = pal.sunX, sy = pal.sunY;
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 110);
  glow.addColorStop(0, pal.halo);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 110, sy - 110, 220, 220);
  if (phase === 'night') {
    ctx.fillStyle = blood ? '#d84a3a' : pal.sun;
    ctx.beginPath(); ctx.arc(sx, sy, blood ? 42 : 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = blood ? 'rgba(120,20,15,0.8)' : 'rgba(160,170,200,0.7)';
    ctx.beginPath(); ctx.arc(sx - 10, sy - 6, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 12, sy + 10, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 6, sy - 14, 4, 0, Math.PI * 2); ctx.fill();
    if (blood) {
      ctx.strokeStyle = 'rgba(216,74,58,0.55)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sx, sy, 50, 0, Math.PI * 2); ctx.stroke();
    }
  } else {
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(sx, sy, 30, 0, Math.PI * 2); ctx.fill();
  }
  if (phase === 'night' || phase === 'dusk') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    const pts = [[60, 60], [180, 40], [300, 90], [420, 50], [540, 110], [700, 60], [820, 40], [960, 120], [1180, 50], [1240, 140], [240, 150], [620, 150], [1080, 200], [90, 200], [480, 200]];
    for (const [x, y] of pts) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill(); }
  }
  const clouds = [[180, 120, 150], [520, 90, 180], [900, 140, 160], [1120, 210, 140], [60, 230, 120]];
  for (const [x, y, w] of clouds) {
    ellipse(ctx, x, y, w / 2, 16, 'rgba(255,255,255,0.22)');
    ellipse(ctx, x + 40, y + 6, w / 3, 12, 'rgba(255,255,255,0.18)');
  }
  ctx.fillStyle = mix(pal.sky[1], '#5a6a7a', 0.35);
  poly(ctx, [[0, HORIZON], [180, 205], [380, HORIZON]], ctx.fillStyle);
  poly(ctx, [[300, HORIZON], [560, 185], [820, HORIZON]], ctx.fillStyle);
  poly(ctx, [[760, HORIZON], [1020, 200], [1280, HORIZON]], ctx.fillStyle);
}

function drawPine(ctx, p, pal, phase) {
  const s = p.s || 1;
  const h = 235 * s;
  const w = 100 * s;
  const cx = p.x + (p.lean || 0) * h * 0.4;
  const base = p.y;
  const top = base - h;
  const far = p.band === 0;
  if (far) ctx.globalAlpha = 0.62;
  ctx.fillStyle = pal.trunkLit;
  ctx.fillRect(cx - 4 * s, base - 34 * s, 8 * s, 34 * s);
  ctx.fillStyle = pal.trunkDark;
  ctx.fillRect(cx, base - 34 * s, 4 * s, 34 * s);
  for (let i = 0; i < 3; i++) {
    const ty = top + (i * h) / 3.1;
    const tw = w * (1 - i * 0.2);
    const th = h / 2.6;
    const apexX = cx + (p.lean || 0) * (h - i * 40);
    poly(ctx, [[apexX, ty], [cx - tw / 2, ty + th], [cx + tw / 2, ty + th]], pal.pineMid);
    const litLeft = phase === 'day' || phase === 'dawn';
    if (litLeft) poly(ctx, [[apexX, ty], [cx - tw / 2, ty + th], [cx, ty + th]], pal.pineLit);
    else poly(ctx, [[apexX, ty], [cx, ty + th], [cx + tw / 2, ty + th]], pal.pineLit);
    ctx.strokeStyle = pal.pineDark;
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(apexX, ty);
    ctx.lineTo(litLeft ? cx + tw / 2 : cx - tw / 2, ty + th);
    ctx.stroke();
  }
  if (p.hits === 1) {
    ctx.strokeStyle = '#e8d9a0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 8, base - 26 * s); ctx.lineTo(cx + 8, base - 18 * s); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawGround(ctx, pal, state) {
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, pal.ground[0]);
  g.addColorStop(0.5, pal.ground[1]);
  g.addColorStop(1, pal.ground[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);
  const r = state.river || { x0: 1060, x1: 1280, y0: 430 };
  const rg = ctx.createLinearGradient(r.x0, 0, r.x1, 0);
  rg.addColorStop(0, '#7fb8d8');
  rg.addColorStop(1, '#4a86b8');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(r.x0, r.y0);
  ctx.lineTo(r.x1, r.y0);
  ctx.lineTo(r.x1, H);
  ctx.lineTo(r.x0 + 30, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (const [y, x0, len] of [[480, 1120, 90], [540, 1150, 110], [610, 1110, 80], [670, 1160, 100]]) {
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + len, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(190,160,110,0.75)';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(185, 430);
  ctx.quadraticCurveTo(380, 520, CAMP_X, CAMP_Y + 40);
  ctx.quadraticCurveTo(850, 600, 1120, 640);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150,120,80,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(185, 430);
  ctx.quadraticCurveTo(380, 520, CAMP_X, CAMP_Y + 40);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (const [x, y] of [[120, 660], [240, 620], [420, 660], [700, 640], [900, 670], [1020, 620], [150, 560], [1150, 470]]) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y - 10); ctx.moveTo(x, y); ctx.lineTo(x + 4, y - 10); ctx.stroke();
  }
}

function drawCabin(ctx, pal, phase, cabin) {
  if (!cabin) return;
  const x = cabin.x, y = cabin.y, w = 150, h = 105;
  poly(ctx, [[x, y - h], [x + w, y - h], [x + w, y], [x, y]], '#6b4a30');
  poly(ctx, [[x, y - h], [x + w * 0.55, y - h], [x + w * 0.55, y], [x, y]], '#8a623c');
  poly(ctx, [[x - 14, y - h], [x + w / 2, y - h - 48], [x + w + 14, y - h]], '#4a3220');
  poly(ctx, [[x - 14, y - h], [x + w / 2, y - h - 48], [x + w / 2, y - h]], '#5d4028');
  ctx.fillStyle = '#33220f';
  ctx.fillRect(x + w * 0.62, y - 58, 26, 58);
  ctx.fillStyle = phase === 'day' ? '#3a2a18' : '#ffd97a';
  ctx.fillRect(x + w * 0.2, y - 72, 24, 24);
  ctx.strokeStyle = '#33220f'; ctx.lineWidth = 2;
  ctx.strokeRect(x + w * 0.2, y - 72, 24, 24);
}

function drawBush(ctx, b, pal) {
  ellipse(ctx, b.x, b.y, 26, 16, pal.pineMid);
  ellipse(ctx, b.x - 8, b.y - 6, 16, 11, pal.pineLit);
  if ((b.berries || 0) > 0) {
    ctx.fillStyle = '#d83a4a';
    for (const [dx, dy] of [[-10, -4], [2, -8], [12, -2], [-2, 2], [8, 4]]) {
      ctx.beginPath(); ctx.arc(b.x + dx, b.y + dy, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}
function drawRock(ctx, r) {
  const s = r.s || 1;
  poly(ctx, [[r.x - 16 * s, r.y], [r.x - 6 * s, r.y - 14 * s], [r.x + 10 * s, r.y - 12 * s], [r.x + 18 * s, r.y]], '#8d9299');
  poly(ctx, [[r.x - 6 * s, r.y - 14 * s], [r.x + 10 * s, r.y - 12 * s], [r.x + 18 * s, r.y], [r.x, r.y]], '#6a6f76');
  poly(ctx, [[r.x - 16 * s, r.y], [r.x - 6 * s, r.y - 14 * s], [r.x, r.y]], '#b9bec4');
}
function drawPickup(ctx, pk) {
  if (pk.taken) return;
  if (pk.kind === 'mushroom') {
    ctx.fillStyle = '#e8e2d0'; ctx.fillRect(pk.x - 2, pk.y - 8, 4, 8);
    ctx.fillStyle = '#c94a3a';
    ctx.beginPath(); ctx.arc(pk.x, pk.y - 8, 8, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(pk.x - 3, pk.y - 12, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(pk.x + 3, pk.y - 11, 1.6, 0, Math.PI * 2); ctx.fill();
  } else if (pk.kind === 'herbs') {
    ctx.strokeStyle = '#5fae4a'; ctx.lineWidth = 2.5;
    for (const dx of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(pk.x + dx, pk.y); ctx.lineTo(pk.x + dx * 1.4, pk.y - 12); ctx.stroke(); }
  } else {
    poly(ctx, [[pk.x - 7, pk.y], [pk.x, pk.y - 8], [pk.x + 7, pk.y]], '#9aa0a8');
  }
}
function drawRabbit(ctx, rb) {
  if (!rb) return;
  const x = rb.x, y = rb.y;
  shadowUnder(ctx, x, y + 2, 14, 4, 0.25);
  ellipse(ctx, x, y - 8, 11, 8, '#e8e4da');
  ctx.fillStyle = '#e8e4da';
  ctx.beginPath(); ctx.ellipse(x - 8, y - 20, 3, 9, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x - 3, y - 20, 3, 9, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(x + 8, y - 10, 1.8, 0, Math.PI * 2); ctx.fill();
}

// ---------- camp structures ----------
function drawStructures(ctx, state, pal, phase) {
  const st = state.structures || {};
  // lean-to shelter, left of the fire
  if (st.shelter) {
    const x = CAMP_X - 150, y = CAMP_Y + 30;
    ctx.strokeStyle = '#5d4028'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14, y - 62); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 78, y); ctx.lineTo(x + 64, y - 62); ctx.stroke();
    poly(ctx, [[x - 6, y - 58], [x + 84, y - 58], [x + 96, y - 6], [x - 18, y - 6]], '#7a5a34');
    poly(ctx, [[x - 6, y - 58], [x + 40, y - 58], [x + 40, y - 6], [x - 18, y - 6]], '#9a743f');
    poly(ctx, [[x + 10, y - 6], [x + 74, y - 6], [x + 68, y - 54], [x + 16, y - 54]], 'rgba(0,0,0,0.4)');
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(x + 2 + i * 22, y - 56); ctx.lineTo(x - 6 + i * 24, y - 8); ctx.stroke();
    }
  }
  // palisade: upright log fence behind the fire, right side
  if (st.palisade) {
    for (let i = 0; i < 7; i++) {
      const x = CAMP_X + 92 + i * 25, y = CAMP_Y + 6;
      ctx.fillStyle = i % 2 ? '#6b4a2c' : '#7d5836';
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x, y - 58); ctx.lineTo(x + 7, y - 68); ctx.lineTo(x + 14, y - 58); ctx.lineTo(x + 14, y);
      ctx.closePath(); ctx.fill();
    }
  }
  // spike wall: arc of pointed stakes in front of the camp
  if (st.spikes) {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.15 + 0.7 * (i / 8));
      const x = CAMP_X + Math.cos(a) * 118;
      const y = CAMP_Y + 62 + Math.sin(a) * 26;
      poly(ctx, [[x - 5, y], [x, y - 34], [x + 5, y]], i % 2 ? '#8a6a42' : '#6b4e2e');
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.lineTo(x, y); ctx.stroke();
    }
  }
  // campfire
  if (st.fire) {
    const level = st.fireLevel || 50;
    const fx = CAMP_X, fy = CAMP_Y + 22;
    // stone ring
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ellipse(ctx, fx + Math.cos(a) * 26, fy + Math.sin(a) * 10, 8, 5, i % 2 ? '#7d838a' : '#9aa0a6');
    }
    // crossed logs
    ctx.strokeStyle = '#5d3a1e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(fx - 16, fy - 2); ctx.lineTo(fx + 16, fy + 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx + 16, fy - 2); ctx.lineTo(fx - 16, fy + 4); ctx.stroke();
    // flames: three layered teardrops
    const fl = 0.7 + level / 220;
    const flame = (w, h, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(fx, fy - h * fl);
      ctx.quadraticCurveTo(fx + w, fy - h * 0.45 * fl, fx + w * 0.45, fy);
      ctx.quadraticCurveTo(fx, fy + 4, fx - w * 0.45, fy);
      ctx.quadraticCurveTo(fx - w, fy - h * 0.45 * fl, fx, fy - h * fl);
      ctx.fill();
    };
    flame(22, 52, '#e86a1e');
    flame(15, 38, '#f5a623');
    flame(8, 24, '#ffe08a');
  }
}
function fireGlow(ctx, state, phase) {
  const st = state.structures || {};
  if (!st.fire) return;
  const level = st.fireLevel || 50;
  const r = 150 + level * 1.6;
  const g = ctx.createRadialGradient(CAMP_X, CAMP_Y + 20, 10, CAMP_X, CAMP_Y + 20, r);
  g.addColorStop(0, 'rgba(255,170,60,0.34)');
  g.addColorStop(0.5, 'rgba(255,140,50,0.14)');
  g.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = g;
  ctx.fillRect(CAMP_X - r, CAMP_Y + 20 - r, r * 2, r * 2);
}

// ---------- trader ----------
function drawTrader(ctx, state) {
  if (!state.trader) return;
  const x = 1015, y = 520;
  shadowUnder(ctx, x, y + 2, 26, 7, 0.3);
  // purple robe, lit front / dark back
  poly(ctx, [[x - 16, y], [x - 12, y - 78], [x + 12, y - 78], [x + 16, y]], '#5a3a7a');
  poly(ctx, [[x - 16, y], [x - 12, y - 78], [x, y - 78], [x, y]], '#7a55a0');
  // head + beard + wide hat
  ellipse(ctx, x, y - 88, 11, 12, '#e8c39a');
  poly(ctx, [[x - 8, y - 82], [x + 8, y - 82], [x, y - 62]], '#d8d8d8');
  poly(ctx, [[x - 22, y - 96], [x + 22, y - 96], [x + 10, y - 112], [x - 10, y - 112]], '#4a2c66');
  // staff with a glowing bead
  ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x + 22, y); ctx.lineTo(x + 26, y - 96); ctx.stroke();
  ctx.fillStyle = '#7fe0a0';
  ctx.beginPath(); ctx.arc(x + 26, y - 100, 5, 0, Math.PI * 2); ctx.fill();
  // speech bubble
  if (state.traderSaid) {
    const bx = 880, by = 330, bw = 270, bh = 46;
    panel(ctx, bx, by, bw, bh, 'rgba(245,235,210,0.95)', 'rgba(90,70,40,0.5)');
    poly(ctx, [[bx + 150, by + bh], [bx + 168, by + bh], [bx + 152, by + bh + 16]], 'rgba(245,235,210,0.95)');
    text(ctx, 'Fine pelts, friend. The night comes fast.', bx + bw / 2, by + 29, 'italic 15px Georgia, serif', '#3a2c18', 'center');
  }
}

// ---------- bear (shot 2 tease) ----------
function drawBear(ctx, b, pal) {
  if (!b) return;
  const w = b.w || 300;
  const u = w / 300;
  const x = b.x, y = b.y;
  const face = b.dir || -1;
  shadowUnder(ctx, x, y + 4, w * 0.42, 14, 0.35);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  // hind + front legs, heavy paws
  ctx.fillStyle = '#4a3018';
  for (const [lx, lh] of [[-95, 62], [-55, 66], [55, 66], [95, 60]]) {
    ctx.fillRect(lx * u - 13 * u, -lh * u, 26 * u, lh * u);
    ellipse(ctx, lx * u, -2 * u, 16 * u, 7 * u, '#3a2410');
  }
  // big rounded body: dark back half, lit front half
  ctx.fillStyle = '#5d3d20';
  ctx.beginPath(); ctx.ellipse(0, -95 * u, 106 * u, 72 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a5230';
  ctx.beginPath(); ctx.ellipse(28 * u, -100 * u, 76 * u, 62 * u, 0, 0, Math.PI * 2); ctx.fill();
  // shoulder hump
  ctx.fillStyle = '#6b4526';
  ctx.beginPath(); ctx.ellipse(-30 * u, -160 * u, 52 * u, 34 * u, -0.3, 0, Math.PI * 2); ctx.fill();
  // head with snout + ears
  ctx.fillStyle = '#5d3d20';
  ctx.beginPath(); ctx.arc(118 * u, -168 * u, 42 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a5230';
  ctx.beginPath(); ctx.arc(126 * u, -168 * u, 34 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d3d20';
  ctx.beginPath(); ctx.arc(100 * u, -204 * u, 13 * u, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(138 * u, -206 * u, 13 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6242';
  ctx.beginPath(); ctx.arc(100 * u, -204 * u, 6 * u, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(138 * u, -206 * u, 6 * u, 0, Math.PI * 2); ctx.fill();
  // snout + nose
  ellipse(ctx, 152 * u, -152 * u, 22 * u, 15 * u, '#8a6242');
  ellipse(ctx, 168 * u, -158 * u, 8 * u, 6 * u, '#241608');
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(132 * u, -176 * u, 4 * u, 0, Math.PI * 2); ctx.fill();
  // fur strokes
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2;
  for (const [sx, sy] of [[-60, -140], [-20, -120], [20, -140], [60, -120], [-80, -90], [0, -80]]) {
    ctx.beginPath(); ctx.moveTo(sx * u, sy * u); ctx.lineTo((sx + 8) * u, (sy + 12) * u); ctx.stroke();
  }
  // rim light on the lit side
  ctx.strokeStyle = 'rgba(255,230,180,0.32)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(28 * u, -100 * u, 76 * u, -1.2, 0.9); ctx.stroke();
  ctx.restore();
}

// ---------- wolves (natural scale) ----------
function drawWolf(ctx, wolf, pal, phase) {
  if (!wolf || wolf.driven) return;
  const L = wolf.dispW || (wolf.id === 'greymaw' ? 245 : 140);
  const u = L / 240;
  const coat = wolf.coat || '#6d7278';
  const belly = wolf.belly || '#9aa0a6';
  const dark = mix(coat, '#000000', 0.35);
  const lit = mix(coat, '#ffffff', 0.22);
  const pose = wolf.pose || wolf.state || 'circling';
  const faceLeft = wolf.x > CAMP_X;
  const night = phase === 'night' || phase === 'dusk';
  shadowUnder(ctx, wolf.x, wolf.y + 4, L * 0.42, 10, 0.32);
  ctx.save();
  ctx.translate(wolf.x, wolf.y);
  ctx.scale(faceLeft ? -1 : 1, 1);

  if (pose === 'rear') {
    // Standing on hind legs, front paws up at the spike wall.
    ctx.fillStyle = dark;
    // hind legs, planted
    ctx.strokeStyle = dark; ctx.lineWidth = 12 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14 * u, -40 * u); ctx.lineTo(-20 * u, -2 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14 * u, -40 * u); ctx.lineTo(20 * u, -2 * u); ctx.stroke();
    // upright torso: dark back, lit chest
    ctx.fillStyle = coat;
    ctx.beginPath(); ctx.ellipse(0, -80 * u, 42 * u, 62 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lit;
    ctx.beginPath(); ctx.ellipse(8 * u, -80 * u, 30 * u, 52 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = belly;
    ctx.beginPath(); ctx.ellipse(10 * u, -62 * u, 24 * u, 34 * u, 0, 0, Math.PI * 2); ctx.fill();
    // tail hanging
    ctx.strokeStyle = dark; ctx.lineWidth = 10 * u;
    ctx.beginPath(); ctx.moveTo(-36 * u, -50 * u); ctx.quadraticCurveTo(-58 * u, -30 * u, -48 * u, -6 * u); ctx.stroke();
    // front paws raised
    ctx.strokeStyle = dark; ctx.lineWidth = 10 * u;
    ctx.beginPath(); ctx.moveTo(18 * u, -118 * u); ctx.lineTo(52 * u, -146 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(26 * u, -108 * u); ctx.lineTo(58 * u, -128 * u); ctx.stroke();
    // head on top, snout forward, jaws open
    const hx = 12 * u, hy = -158 * u;
    ctx.fillStyle = dark;
    poly(ctx, [[hx - 18 * u, hy - 12 * u], [hx - 10 * u, hy - 34 * u], [hx + 2 * u, hy - 12 * u]], dark);
    poly(ctx, [[hx + 8 * u, hy - 12 * u], [hx + 18 * u, hy - 32 * u], [hx + 26 * u, hy - 10 * u]], dark);
    ctx.fillStyle = coat;
    ctx.beginPath(); ctx.ellipse(hx, hy, 36 * u, 25 * u, 0.1, 0, Math.PI * 2); ctx.fill();
    poly(ctx, [[hx + 20 * u, hy - 4 * u], [hx + 56 * u, hy + 4 * u], [hx + 22 * u, hy + 10 * u]], mix(coat, '#ffffff', 0.1));
    poly(ctx, [[hx + 22 * u, hy + 12 * u], [hx + 50 * u, hy + 22 * u], [hx + 18 * u, hy + 22 * u]], belly);
    ctx.fillStyle = '#1a1210';
    ctx.beginPath(); ctx.arc(hx + 56 * u, hy + 4 * u, 5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 3; i++) {
      const tx = (hx + 28 + i * 8) * u;
      poly(ctx, [[tx, hy + 4 * u], [tx + 4 * u, hy + 4 * u], [tx + 2 * u, hy + 12 * u]], '#fff');
    }
    ctx.fillStyle = '#c94a5a';
    ellipse(ctx, hx + 34 * u, hy + 17 * u, 7 * u, 3 * u, '#c94a5a');
    const ex = hx + 10 * u, ey = hy - 9 * u;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(ex, ey, 5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(ex + 1 * u, ey, 2 * u, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }

  const bodyY = pose === 'stalk' ? -50 * u : -58 * u;
  const bodyH = 52 * u;
  // tail
  ctx.strokeStyle = dark; ctx.lineWidth = 10 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-104 * u, bodyY - 6 * u);
  ctx.quadraticCurveTo(-138 * u, bodyY - 20 * u, -126 * u, bodyY - 42 * u);
  ctx.stroke();
  // legs: four separate shaded shapes, planted on the ground (y = 0)
  const legPos = pose === 'lunge'
    ? [[-78, 30], [-46, 14], [50, 34], [82, 18]]
    : pose === 'stalk'
      ? [[-72, 8], [-42, -6], [48, 10], [78, -4]]
      : [[-72, 6], [-42, -6], [48, 8], [78, -4]];
  for (const [lx, lean] of legPos) {
    ctx.strokeStyle = dark; ctx.lineWidth = 11 * u; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx * u, bodyY + bodyH * 0.35);
    ctx.lineTo((lx + lean) * u, -2 * u);
    ctx.stroke();
    ctx.strokeStyle = lit; ctx.lineWidth = 4 * u;
    ctx.beginPath();
    ctx.moveTo(lx * u, bodyY + bodyH * 0.35);
    ctx.lineTo((lx + lean) * u, -2 * u);
    ctx.stroke();
  }
  // long torso: lit top, dark belly
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.ellipse(0, bodyY, 108 * u, bodyH / 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lit;
  ctx.beginPath(); ctx.ellipse(-6 * u, bodyY - 10 * u, 92 * u, bodyH / 2.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = belly;
  ctx.beginPath(); ctx.ellipse(0, bodyY + 13 * u, 84 * u, bodyH / 3.4, 0, 0, Math.PI * 2); ctx.fill();
  // hackles when lunging
  if (pose === 'lunge' || wolf.state === 'lunging') {
    ctx.fillStyle = dark;
    for (let i = 0; i < 6; i++) {
      const hx = (-70 + i * 26) * u;
      poly(ctx, [[hx, bodyY - 22 * u], [hx + 10 * u, bodyY - 22 * u], [hx + 5 * u, bodyY - 42 * u]], dark);
    }
  }
  // fur strokes
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2;
  for (const [sx, sy] of [[-60, -14], [-10, -20], [40, -14], [70, -4], [-30, 6]]) {
    ctx.beginPath(); ctx.moveTo(sx * u, bodyY + sy * u); ctx.lineTo((sx + 10) * u, bodyY + (sy + 8) * u); ctx.stroke();
  }
  // head at the front (+x side), snout forward
  const hx = 104 * u, hy = bodyY - (pose === 'stalk' ? 8 : 24) * u;
  // ears, back when lunging
  ctx.fillStyle = dark;
  const earBack = (pose === 'lunge' || wolf.state === 'lunging') ? 0.5 : 0;
  poly(ctx, [[hx - 18 * u, hy - 14 * u], [hx - 8 * u, hy - 36 * u - earBack * 10], [hx + 2 * u, hy - 14 * u]], dark);
  poly(ctx, [[hx + 6 * u, hy - 14 * u], [hx + 16 * u, hy - 34 * u - earBack * 10], [hx + 26 * u, hy - 12 * u]], dark);
  // skull + snout, bigger so the face reads at natural scale
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.ellipse(hx, hy, 40 * u, 26 * u, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lit;
  ctx.beginPath(); ctx.ellipse(hx + 6 * u, hy - 6 * u, 28 * u, 17 * u, 0.1, 0, Math.PI * 2); ctx.fill();
  // open jaws: upper snout + dropped lower jaw, teeth, tongue
  poly(ctx, [[hx + 20 * u, hy - 6 * u], [hx + 60 * u, hy + 2 * u], [hx + 22 * u, hy + 8 * u]], mix(coat, '#ffffff', 0.1));
  poly(ctx, [[hx + 22 * u, hy + 10 * u], [hx + 54 * u, hy + 22 * u], [hx + 18 * u, hy + 22 * u]], belly);
  ctx.fillStyle = '#1a1210';
  ctx.beginPath(); ctx.arc(hx + 60 * u, hy + 2 * u, 5 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 3; i++) {
    const tx = (hx + 28 + i * 9) * u;
    poly(ctx, [[tx, hy + 2 * u], [tx + 4 * u, hy + 2 * u], [tx + 2 * u, hy + 11 * u]], '#fff');
    poly(ctx, [[tx, hy + 20 * u], [tx + 4 * u, hy + 20 * u], [tx + 2 * u, hy + 12 * u]], '#fff');
  }
  ctx.fillStyle = '#c94a5a';
  ellipse(ctx, hx + 36 * u, hy + 16 * u, 8 * u, 3.5 * u, '#c94a5a');
  // glowing amber eye
  const ex = hx + 10 * u, ey = hy - 10 * u;
  if (night) {
    ctx.save();
    ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(ex, ey, 5.5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(ex, ey, 4.5 * u, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(ex + 1 * u, ey, 2.2 * u, 0, Math.PI * 2); ctx.fill();
  // firelight rim on the fire side
  if (night) {
    ctx.strokeStyle = 'rgba(255,170,70,0.55)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, bodyY, 108 * u, bodyH / 2, 0, faceLeft ? 0.6 : Math.PI - 0.6, faceLeft ? 2.2 : Math.PI + 2.2); ctx.stroke();
  }
  ctx.restore();
}

// ---------- Arka, Viking barbarian ----------
function drawShield(ctx, cx, cy, r) {
  ctx.fillStyle = '#8a623c';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
  for (const dx of [-r * 0.45, 0, r * 0.45]) {
    ctx.beginPath(); ctx.moveTo(cx + dx, cy - r + 3); ctx.lineTo(cx + dx, cy + r - 3); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.55, Math.PI * 0.9, Math.PI * 1.7); ctx.fill();
  ctx.strokeStyle = '#c8ccd2'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#aab2bc';
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8edf2';
  ctx.beginPath(); ctx.arc(cx - 2, cy - 2, r * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a6068';
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.1, 0, Math.PI * 2); ctx.fill();
}
function drawAxe(ctx, hx, hy, angle, len) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle);
  ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, -len); ctx.stroke();
  // double head: two steel blades
  ctx.fillStyle = '#c8ccd2';
  poly(ctx, [[-4, -len + 4], [-34, -len + 26], [-30, -len - 8], [-4, -len - 12]], '#c8ccd2');
  poly(ctx, [[4, -len + 4], [34, -len + 26], [30, -len - 8], [4, -len - 12]], '#9aa2ac');
  ctx.fillStyle = '#e8edf2';
  poly(ctx, [[-4, -len - 12], [-30, -len - 8], [-28, -len - 14], [-4, -len - 16]], '#e8edf2');
  ctx.fillStyle = '#e8edf2';
  poly(ctx, [[4, -len - 12], [30, -len - 8], [28, -len - 14], [4, -len - 16]], '#e8edf2');
  ctx.strokeStyle = '#7d838a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-34, -len + 26); ctx.lineTo(-30, -len - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(34, -len + 26); ctx.lineTo(30, -len - 8); ctx.stroke();
  ctx.restore();
}
function drawHero(ctx, p, pal, phase) {
  if (!p) return;
  const Hh = p.heroH || 160;
  const k = Hh / 160;
  const dir = p.dir === -1 ? -1 : 1;
  const pose = p.pose || 'guard';
  const swing = p.swing || 0;
  shadowUnder(ctx, p.x, p.y + 4, 34 * k, 9, 0.35);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(dir * k, k);
  // shield slung on the back while two-handing the axe
  if (pose === 'chop') drawShield(ctx, -28, -98, 23);
  // fur cloak draped over the shoulders, behind the torso
  poly(ctx, [[-26, -118], [26, -118], [36, -66], [22, -52], [-22, -52], [-36, -66]], '#6b4a2f');
  ctx.strokeStyle = 'rgba(255,220,170,0.25)'; ctx.lineWidth = 2;
  for (const [x0, y0] of [[-20, -110], [-6, -112], [10, -110], [22, -100]]) {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + 3, y0 + 18); ctx.stroke();
  }
  // legs + boots
  ctx.fillStyle = '#6b4a2f';
  poly(ctx, [[-16, -62], [-4, -62], [-2, -6], [-14, -6]], '#6b4a2f');
  poly(ctx, [[4, -62], [16, -62], [18, -6], [6, -6]], '#7d5836');
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(-18, -12, 18, 12);
  ctx.fillRect(4, -12, 18, 12);
  // chainmail torso with ring texture + steel sheen
  rr(ctx, -24, -118, 48, 60, 12);
  ctx.fillStyle = '#7d8894'; ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let gy = -110; gy < -64; gy += 9) {
    for (let gx = -18; gx < 20; gx += 9) {
      ctx.beginPath(); ctx.arc(gx + ((gy / 9) % 2 ? 4 : 0), gy, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  poly(ctx, [[-14, -118], [-2, -118], [-18, -58], [-24, -58]], 'rgba(255,255,255,0.22)');
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-24, -108); ctx.lineTo(-24, -66); ctx.stroke();
  // belt
  ctx.fillStyle = '#4a2c14'; ctx.fillRect(-24, -66, 48, 8);
  ctx.fillStyle = GOLD; ctx.fillRect(-3, -66, 6, 8);
  // steel pauldrons
  for (const sx of [-22, 22]) {
    ctx.fillStyle = '#b9c2cc';
    ctx.beginPath(); ctx.arc(sx, -110, 13, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#6e7880';
    ctx.beginPath(); ctx.arc(sx, -110, 13, Math.PI * 1.5, 0); ctx.fill();
    ctx.fillStyle = '#e8edf2';
    ctx.beginPath(); ctx.arc(sx - 4, -118, 4, 0, Math.PI * 2); ctx.fill();
  }
  // arms + gear by pose
  if (pose === 'raise') {
    // left arm forward, round shield up
    ctx.strokeStyle = '#c98f5f'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, -104); ctx.lineTo(22, -92); ctx.stroke();
    drawShield(ctx, 36, -88, 26);
    // right arm raised, axe overhead
    ctx.strokeStyle = '#c98f5f'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(18, -106); ctx.lineTo(34, -146); ctx.stroke();
    drawAxe(ctx, 36, -148, -0.45 - swing * 0.2, 80);
  } else if (pose === 'chop') {
    // two hands on the haft, driving down toward the pine
    ctx.strokeStyle = '#c98f5f'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(16, -104); ctx.lineTo(34, -88); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, -104); ctx.lineTo(26, -78); ctx.stroke();
    drawAxe(ctx, 30, -84, 0.95 - swing * 0.25, 78);
  } else { // guard
    ctx.strokeStyle = '#c98f5f'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, -104); ctx.lineTo(20, -94); ctx.stroke();
    drawShield(ctx, 34, -90, 26);
    ctx.beginPath(); ctx.moveTo(18, -106); ctx.lineTo(34, -84); ctx.stroke();
    drawAxe(ctx, 32, -86, 0.55, 72);
  }
  // head: face + beard
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(6, -132, 13, 0, Math.PI * 2); ctx.fill();
  poly(ctx, [[-6, -124], [18, -124], [12, -106], [2, -104]], '#5a3a22');
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(12, -134, 1.8, 0, Math.PI * 2); ctx.fill();
  // Viking horned helmet: steel dome + curved horns + nose guard
  ctx.fillStyle = '#b9c2cc';
  ctx.beginPath(); ctx.arc(4, -136, 15, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#6e7880';
  ctx.beginPath(); ctx.arc(4, -136, 15, Math.PI * 1.5, 0); ctx.fill();
  ctx.fillStyle = '#e8dcc0';
  poly(ctx, [[-8, -144], [-32, -162], [-38, -150], [-14, -134]], '#e8dcc0');
  poly(ctx, [[16, -144], [38, -164], [44, -152], [22, -134]], '#e8dcc0');
  ctx.fillStyle = '#8a7a5a';
  poly(ctx, [[-32, -162], [-38, -150], [-30, -152]], '#8a7a5a');
  poly(ctx, [[38, -164], [44, -152], [36, -154]], '#8a7a5a');
  ctx.fillStyle = '#9aa2ac';
  ctx.fillRect(2, -142, 5, 20);
  ctx.fillStyle = '#e8edf2';
  ctx.beginPath(); ctx.arc(-2, -148, 3.5, 0, Math.PI * 2); ctx.fill();
  // torch in hand when carrying one
  if (p.carryingTorch) {
    ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(40, -70); ctx.lineTo(48, -96); ctx.stroke();
    ctx.fillStyle = '#f5a623';
    ctx.beginPath(); ctx.arc(48, -100, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.arc(48, -102, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------- HUD ----------
function drawDial(ctx, state, pal) {
  const cx = 282, cy = 78, r = 24;
  ctx.fillStyle = 'rgba(10,16,28,0.85)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  const phase = state.phase || 'day';
  if (phase === 'night') {
    ctx.fillStyle = '#e8eefc';
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(10,16,28,0.85)';
    ctx.beginPath(); ctx.arc(cx + 6, cy - 3, 11, 0, Math.PI * 2); ctx.fill();
  } else if (phase === 'dusk') {
    ctx.fillStyle = '#ffcf8a';
    ctx.beginPath(); ctx.arc(cx, cy - 4, 11, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 11, cy - 4, 22, 3);
  } else if (phase === 'dawn') {
    ctx.fillStyle = '#fff0c0';
    ctx.beginPath(); ctx.arc(cx, cy + 6, 11, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 11, cy + 6, 22, 3);
  } else {
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16);
      ctx.lineTo(cx + Math.cos(a) * 21, cy + Math.sin(a) * 21);
      ctx.stroke();
    }
  }
}
function drawHud(ctx, state, best) {
  const phase = (state.phase || 'day').toUpperCase();
  // top-left status
  panel(ctx, 12, 12, 300, 130);
  text(ctx, `DAY ${state.day || 1} · ${phase}`, 26, 40, '700 20px system-ui, sans-serif', GOLD);
  text(ctx, `SCORE ${(state.score || 0).toLocaleString()} · NIGHTS ${state.nightsSurvived || 0}/5`, 26, 64, '700 15px system-ui, sans-serif', CREAM);
  const rows = [['HEALTH', state.health ?? 100, '#e84a4a'], ['HUNGER', state.hunger ?? 82, '#f5a623'], ['WARMTH', state.warmth ?? 90, '#5aa8e8']];
  rows.forEach(([label, val, color], i) => {
    const y = 82 + i * 20;
    text(ctx, label, 26, y + 10, '700 12px system-ui, sans-serif', CREAM);
    bar(ctx, 96, y, 110, 11, val / 100, color);
    text(ctx, String(val), 214, y + 10, '700 12px system-ui, sans-serif', CREAM);
  });
  drawDial(ctx, state);
  // top-right objectives
  panel(ctx, 968, 12, 300, 132);
  text(ctx, 'OBJECTIVES', 984, 38, '700 16px system-ui, sans-serif', GOLD);
  (state.objectives || []).forEach((o, i) => {
    const y = 62 + i * 20;
    text(ctx, o.done ? '✓' : '○', 984, y + 2, '700 14px system-ui, sans-serif', o.done ? '#7fd67f' : CREAM);
    text(ctx, `${o.label}  ${o.cur}/${o.max}`, 1006, y + 2, '15px system-ui, sans-serif', o.done ? '#b8e8b8' : CREAM);
  });
  // wolves-near panel
  panel(ctx, 968, 152, 300, 106);
  text(ctx, 'WOLVES NEAR', 984, 178, '700 16px system-ui, sans-serif', GOLD);
  if (state.phase === 'day') {
    text(ctx, 'No wolves in daylight —', 984, 202, '15px system-ui, sans-serif', CREAM);
    text(ctx, 'they return at night.', 984, 222, '15px system-ui, sans-serif', CREAM);
  } else {
    (state.wolves || []).forEach((w, i) => {
      const y = 202 + i * 20;
      const lunging = (w.state || '') === 'lunging';
      text(ctx, `${w.name} ${w.title} — ${(w.state || '').toUpperCase()} · ${w.dist} m`, 984, y, '15px system-ui, sans-serif', lunging ? '#ff8a7a' : CREAM);
    });
  }
  // banner
  if (state.banner && EVENTS[state.banner]) {
    const ev = EVENTS[state.banner];
    panel(ctx, 360, 118, 560, 56, 'rgba(60,16,12,0.85)', 'rgba(242,193,78,0.6)');
    text(ctx, ev.name, 640, 142, '700 20px system-ui, sans-serif', GOLD, 'center');
    text(ctx, ev.line, 640, 164, '15px system-ui, sans-serif', CREAM, 'center');
  }
  // toasts, oldest on top
  const toasts = (state.toasts || []).slice().reverse();
  toasts.slice(0, 3).forEach((t, i) => {
    const msg = typeof t === 'string' ? t : (t.text || '');
    if (!msg) return;
    const y = 18 + i * 34;
    ctx.font = '700 15px system-ui, sans-serif';
    const w = ctx.measureText(msg).width + 36;
    panel(ctx, 640 - w / 2, y, w, 27, 'rgba(12,18,28,0.82)', 'rgba(255,255,255,0.2)');
    text(ctx, msg, 640, y + 19, '700 15px system-ui, sans-serif', GOLD, 'center');
  });
  // fire percent label, just above the inventory bar
  if ((state.structures || {}).fire) {
    text(ctx, `FIRE ${state.structures.fireLevel || 50}%`, CAMP_X, CAMP_Y + 104, '700 17px system-ui, sans-serif', GOLD, 'center');
  }
  // bottom inventory + controls
  panel(ctx, 12, 628, 1256, 80, 'rgba(12,18,28,0.82)');
  const inv = state.inv || {};
  const slots = [['Wood', 'wood', '#f5a623'], ['Stone', 'stone', '#b9bec4'], ['Berries', 'berries', '#e84a4a'], ['Mushroom', 'mushroom', '#f5a623'], ['Fiber', 'fiber', '#e8d9a0'], ['Flint', 'flint', '#9aa0a8'], ['Fish', 'fish', '#5ac8e8'], ['Herbs', 'herbs', '#7fd67f']];
  slots.forEach(([label, key, dot], i) => {
    const x = 22 + i * 130;
    const sel = state.selected === i;
    rr(ctx, x, 638, 124, 34, 8);
    ctx.fillStyle = sel ? 'rgba(242,193,78,0.22)' : 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.strokeStyle = sel ? GOLD : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = sel ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = dot;
    ctx.beginPath(); ctx.arc(x + 12, 655, 5, 0, Math.PI * 2); ctx.fill();
    text(ctx, label, x + 24, 652, '700 13px system-ui, sans-serif', CREAM);
    text(ctx, `×${inv[key] ?? 0}`, x + 24, 668, '12px system-ui, sans-serif', 'rgba(245,234,208,0.8)');
  });
  text(ctx, `Resin ×${inv.resin ?? 0}   Bone ×${inv.bone ?? 0}   Pelts ×${inv.pelts ?? 0}   Meals ×${inv.meals ?? 0}`, 1258, 658, '14px system-ui, sans-serif', CREAM, 'right');
  text(ctx, 'WASD move · Click chop/fight · E gather · Q eat · F campfire · B build · 1–8 select · P pause · M mute', 640, 696, '13px system-ui, sans-serif', 'rgba(245,234,208,0.75)', 'center');
  if (state.message) {
    ctx.font = '700 15px system-ui, sans-serif';
    const w = ctx.measureText(state.message).width + 36;
    panel(ctx, 640 - w / 2, 580, w, 28, 'rgba(12,18,28,0.82)');
    text(ctx, state.message, 640, 599, '700 15px system-ui, sans-serif', CREAM, 'center');
  }
}

// ---------- screens ----------
function drawSummary(ctx, state, best) {
  const ns = state.nightStats || { score: state.nightScore || 0, total: state.totalScore || 0, driven: state.wolvesDriven || 0, slain: state.wolvesSlain || 0, wood: state.woodGathered || 0, crafted: state.crafted || 0, standing: 5 };
  const night = Math.max(1, state.nightsSurvived || 1);
  panel(ctx, 340, 104, 600, 512, 'rgba(10,14,22,0.88)', 'rgba(242,193,78,0.5)');
  text(ctx, `SURVIVED NIGHT ${night}`, 640, 168, '700 34px Georgia, serif', GOLD, 'center');
  text(ctx, 'Dawn breaks over Emberfall Vale. The camp still stands.', 640, 198, 'italic 16px Georgia, serif', CREAM, 'center');
  const rows = [
    ['Score this night', `${ns.score} pts`],
    ['Total score', `${ns.total} pts`],
    ['Wolves driven off', `${ns.driven} · slain ${ns.slain}`],
    ['Wood gathered', `${ns.wood} · Crafted ${ns.crafted}`],
    ['Structures standing', `${ns.standing}`],
  ];
  rows.forEach(([label, val], i) => {
    const y = 248 + i * 34;
    text(ctx, label, 400, y, '18px system-ui, sans-serif', CREAM);
    text(ctx, val, 880, y, '700 18px system-ui, sans-serif', CREAM, 'right');
  });
  text(ctx, 'SCORE PER NIGHT', 400, 436, '700 15px system-ui, sans-serif', GOLD);
  const bw = 480 * clamp(ns.score / 1000, 0.08, 1);
  rr(ctx, 400, 448, 480, 26, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  rr(ctx, 400, 448, bw, 26, 6);
  ctx.fillStyle = GOLD; ctx.fill();
  text(ctx, `Night ${night} — ${ns.score}`, 412, 467, '700 14px system-ui, sans-serif', '#10151d');
  text(ctx, 'Night 2 comes at dusk — visit the shop first', 640, 522, '17px system-ui, sans-serif', GOLD, 'center');
  text(ctx, 'Press Enter for the shop · S to save · Esc for title', 640, 552, '15px system-ui, sans-serif', CREAM, 'center');
}
function drawTitle(ctx, state, best) {
  ctx.fillStyle = 'rgba(8,12,22,0.45)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'EMBERFALL VALE', 640, 250, '700 64px Georgia, serif', GOLD, 'center');
  text(ctx, "Arka's Five Nights in the Pine Valley", 640, 292, 'italic 24px Georgia, serif', CREAM, 'center');
  panel(ctx, 490, 330, 300, 48, 'rgba(12,18,28,0.85)', 'rgba(242,193,78,0.6)');
  text(ctx, 'Press Enter to start', 640, 361, '700 19px system-ui, sans-serif', GOLD, 'center');
  if (best > 0) text(ctx, `Best score: ${best}`, 640, 410, '16px system-ui, sans-serif', CREAM, 'center');
  text(ctx, 'WASD move · Click chop/fight · E gather · Q eat · F campfire · B build', 640, 450, '14px system-ui, sans-serif', 'rgba(245,234,208,0.8)', 'center');
  text(ctx, 'Survive five nights. The wolves come at dusk.', 640, 478, '14px system-ui, sans-serif', 'rgba(245,234,208,0.8)', 'center');
}
function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,22,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 440, 280, 400, 150, 'rgba(10,14,22,0.9)', 'rgba(242,193,78,0.5)');
  text(ctx, 'PAUSED', 640, 340, '700 36px Georgia, serif', GOLD, 'center');
  text(ctx, 'P to resume · S to save · Esc for title', 640, 382, '16px system-ui, sans-serif', CREAM, 'center');
}
function drawOver(ctx, state, best) {
  ctx.fillStyle = 'rgba(8,12,22,0.6)';
  ctx.fillRect(0, 0, W, H);
  const won = (state.day || 1) > 5;
  panel(ctx, 390, 240, 500, 220, 'rgba(10,14,22,0.92)', 'rgba(242,193,78,0.5)');
  text(ctx, won ? 'YOU SURVIVED!' : 'GAME OVER', 640, 306, '700 36px Georgia, serif', GOLD, 'center');
  text(ctx, won ? 'Five nights in Emberfall Vale — the vale is yours.' : 'The pine valley claims another wanderer.', 640, 342, 'italic 16px Georgia, serif', CREAM, 'center');
  text(ctx, `Score ${state.score || 0} · Best ${best}`, 640, 386, '18px system-ui, sans-serif', CREAM, 'center');
  text(ctx, 'Press Enter to play again · Esc for title', 640, 420, '15px system-ui, sans-serif', CREAM, 'center');
}
function drawMenus(ctx, state) {
  if (state.buildOpen) {
    panel(ctx, 340, 150, 600, 420, 'rgba(10,14,22,0.92)', 'rgba(242,193,78,0.5)');
    text(ctx, 'BUILD — B to close', 640, 190, '700 22px system-ui, sans-serif', GOLD, 'center');
    CRAFTABLES.slice(0, 10).forEach((c, i) => {
      const y = 222 + i * 32;
      const sel = state.buildSel === i;
      text(ctx, `${sel ? '▶ ' : '   '}${c.name}`, 380, y, '16px system-ui, sans-serif', sel ? GOLD : CREAM);
      text(ctx, c.desc, 900, y, '14px system-ui, sans-serif', 'rgba(245,234,208,0.7)', 'right');
    });
  }
  if (state.shopOpen) {
    panel(ctx, 340, 180, 600, 360, 'rgba(10,14,22,0.92)', 'rgba(242,193,78,0.5)');
    text(ctx, 'OLD FEN’S SHOP', 640, 220, '700 22px system-ui, sans-serif', GOLD, 'center');
    UPGRADES.forEach((u, i) => {
      const y = 254 + i * 34;
      const sel = state.shopSel === i;
      text(ctx, `${sel ? '▶ ' : '   '}${u.name} — ${u.cost} pelts`, 380, y, '16px system-ui, sans-serif', sel ? GOLD : CREAM);
      text(ctx, u.desc, 900, y, '14px system-ui, sans-serif', 'rgba(245,234,208,0.7)', 'right');
    });
  }
}

// ---------- world assembly ----------
function drawWorld(ctx, state, pal) {
  const phase = state.phase || 'day';
  const blood = state.event === 'bloodmoon';
  drawSky(ctx, pal, phase, blood);
  drawGround(ctx, pal, state);
  // every pine, far to near — the forest runs the full width behind the figures
  const pines = [...(state.pines || [])].sort((a, b) => (a.band - b.band) || (a.y - b.y));
  for (const p of pines) drawPine(ctx, p, pal, phase);
  drawCabin(ctx, pal, phase, state.cabin);
  for (const b of state.bushes || []) drawBush(ctx, b, pal);
  for (const r of state.rocks || []) drawRock(ctx, r);
  for (const pk of state.pickups || []) drawPickup(ctx, pk);
  drawStructures(ctx, state, pal, phase);
  drawRabbit(ctx, state.rabbit);
  drawTrader(ctx, state);
  // bear (day tease) before the wolves so it sits at the treeline
  if (state.bear) drawBear(ctx, state.bear, pal);
  // distant retreating wolf on the dawn summary
  if (state.dawnWolf) {
    const dw = state.dawnWolf;
    ctx.save();
    ctx.globalAlpha = 0.55;
    drawWolf(ctx, { x: dw.x, y: dw.y, dispW: dw.w || 120, coat: '#3a3f46', belly: '#555a61', state: 'circling', pose: 'circle', id: 'ash' }, pal, phase);
    ctx.restore();
  }
  if (!state.hideWolves) {
    const wolves = [...(state.wolves || [])].sort((a, b) => a.y - b.y);
    for (const w of wolves) drawWolf(ctx, w, pal, phase);
  }
  drawHero(ctx, state.player, pal, phase);
  fireGlow(ctx, state, phase);
  // embers + rain
  for (const e of state.embers || []) {
    ctx.fillStyle = 'rgba(255,170,60,0.8)';
    ctx.beginPath(); ctx.arc(e.x || CAMP_X, e.y || CAMP_Y, 2, 0, Math.PI * 2); ctx.fill();
  }
  if (state.rain && state.rain.length) {
    ctx.strokeStyle = 'rgba(180,200,230,0.5)'; ctx.lineWidth = 1.5;
    for (const d of state.rain) {
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 4, d.y + 16); ctx.stroke();
    }
  }
  // fog + light wash + vignette for depth
  ctx.fillStyle = pal.fog;
  ctx.fillRect(0, HORIZON - 40, W, 90);
  ctx.fillStyle = pal.fogFar;
  ctx.fillRect(0, HORIZON - 70, W, 40);
  if (pal.wash && pal.wash !== 'rgba(0,0,0,0)') {
    ctx.fillStyle = pal.wash;
    ctx.fillRect(0, 0, W, H);
  }
  if (pal.nightTint && pal.nightTint !== 'rgba(0,0,0,0)') {
    ctx.fillStyle = pal.nightTint;
    ctx.fillRect(0, 0, W, H);
  }
  const vg = ctx.createRadialGradient(640, 360, 300, 640, 360, 760);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  // chop label floats above the world, below the HUD
  if (state.chopTarget) {
    const ct = state.chopTarget;
    panel(ctx, ct.x - 52, ct.y - 118, 104, 28, 'rgba(12,18,28,0.85)', 'rgba(255,255,255,0.2)');
    text(ctx, '1 hit left', ct.x, ct.y - 99, '700 14px system-ui, sans-serif', CREAM, 'center');
  }
}

// ---------- factory ----------
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;
  return {
    draw(state, screen, best) {
      const pal = PAL[state.phase] || PAL.day;
      ctx.clearRect(0, 0, W, H);
      if (screen === SCREEN_SUMMARY) {
        drawWorld(ctx, state, pal);
        ctx.fillStyle = 'rgba(8,12,22,0.35)';
        ctx.fillRect(0, 0, W, H);
        drawSummary(ctx, state, best || 0);
        return;
      }
      drawWorld(ctx, state, pal);
      if (screen === SCREEN_TITLE) { drawTitle(ctx, state, best || 0); return; }
      drawHud(ctx, state, best || 0);
      drawMenus(ctx, state);
      if (screen === SCREEN_PAUSED) drawPaused(ctx);
      else if (screen === SCREEN_OVER) drawOver(ctx, state, best || 0);
    },
  };
}
