// Emberfall Vale — canvas renderer.
// One job: paint the whole frame from world state — shaded low-poly 3D valley,
// named wolves and beasts, HUD, banners, toasts, and the menu screens.
// The canvas is a fixed 1280x720 stage; world coordinates map 1:1 to it.
import { W, H, HORIZON, PAL, EVENTS, WOLF_DEFS, CRAFTABLES, UPGRADES } from './config.js';
import * as worldApi from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_SUMMARY = 'summary';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

// ---------------------------------------------------------------- helpers

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

function shade(hex, amt) {
  const n = parseInt(String(hex).slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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

function panel(ctx, x, y, w, h, fill = 'rgba(8,12,22,0.72)') {
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, str, x, y, font, color, align = 'left', baseline = 'alphabetic') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(String(str), x, y);
}

function isXY(v) {
  return v && typeof v === 'object' && typeof v.x === 'number' && typeof v.y === 'number'
    && v.x >= 0 && v.x <= W && v.y >= 150 && v.y <= H;
}

let campCache = null;
function campPos() {
  if (campCache) return campCache;
  for (const key of ['CAMP', 'CAMP_POS', 'CAMPFIRE_POS', 'CAMP_POSITION', 'CAMP_FIRE']) {
    if (isXY(worldApi[key])) { campCache = worldApi[key]; return campCache; }
  }
  for (const [key, v] of Object.entries(worldApi)) {
    if (/camp|fire/i.test(key) && isXY(v)) { campCache = v; return campCache; }
  }
  for (const v of Object.values(worldApi)) {
    if (isXY(v) && v.x > 400 && v.x < 900 && v.y > 350 && v.y < 620) { campCache = v; return campCache; }
  }
  campCache = { x: 640, y: 480 };
  return campCache;
}

function wolfDef(w, i) {
  if (w && w.id) { const d = WOLF_DEFS.find((d) => d.id === w.id); if (d) return d; }
  return WOLF_DEFS[i % WOLF_DEFS.length];
}

function num(v, dflt) { return typeof v === 'number' && Number.isFinite(v) ? v : dflt; }
function arr(v) { return Array.isArray(v) ? v : []; }
function pt(e) {
  if (!e) return null;
  if (typeof e.x === 'number' && typeof e.y === 'number') {
    return { x: e.x, y: e.y, s: num(e.s ?? e.scale ?? (typeof e.h === 'number' ? e.h / 120 : undefined), 1), berries: e.berries };
  }
  if (Array.isArray(e)) return { x: e[0] ?? 0, y: e[1] ?? 0, s: num(e[2], 1), berries: e[3] };
  return null;
}

// ---------------------------------------------------------------- scenery

function paintSky(ctx, s, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
  g.addColorStop(0, pal.sky[0]);
  g.addColorStop(0.55, pal.sky[1]);
  g.addColorStop(1, pal.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HORIZON + 40);
  // Sun / moon with halo.
  const halo = ctx.createRadialGradient(pal.sunX, pal.sunY, 4, pal.sunX, pal.sunY, 130);
  halo.addColorStop(0, pal.halo);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(pal.sunX - 140, pal.sunY - 140, 280, 280);
  const blood = s.event === 'bloodmoon' || s.banner === 'bloodmoon';
  ctx.beginPath();
  ctx.arc(pal.sunX, pal.sunY, blood ? 46 : 34, 0, Math.PI * 2);
  ctx.fillStyle = blood ? '#b3271e' : pal.sun;
  ctx.fill();
  if (blood) {
    ctx.fillStyle = 'rgba(90,10,10,0.55)';
    ctx.beginPath(); ctx.arc(pal.sunX - 14, pal.sunY - 8, 12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(pal.sunX + 12, pal.sunY + 12, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(pal.sunX + 16, pal.sunY - 16, 6, 0, Math.PI * 2); ctx.fill();
  } else if (s.phase === 'night' || s.phase === 'dawn') {
    ctx.fillStyle = 'rgba(180,190,220,0.5)';
    ctx.beginPath(); ctx.arc(pal.sunX - 10, pal.sunY - 6, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(pal.sunX + 9, pal.sunY + 8, 5, 0, Math.PI * 2); ctx.fill();
  }
  if (s.phase === 'night') {
    const rnd = mulberry32(99);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 110; i += 1) {
      const x = rnd() * W, y = rnd() * 260, r = rnd() * 1.4 + 0.4;
      ctx.globalAlpha = 0.25 + rnd() * 0.6;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Aurora shimmer on aurora nights.
  if (s.event === 'aurora') {
    ctx.save();
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i % 2 ? '#4ade80' : '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(120 + i * 320, 60);
      ctx.bezierCurveTo(300 + i * 300, 10, 520 + i * 260, 110, 760 + i * 200, 50);
      ctx.bezierCurveTo(560 + i * 260, 150, 300 + i * 300, 140, 120 + i * 320, 60);
      ctx.fill();
    }
    ctx.restore();
  }
  // Clouds.
  const rndC = mulberry32(7);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 6; i += 1) {
    const cx = 60 + rndC() * 1160, cy = 40 + rndC() * 150, cw = 70 + rndC() * 90;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, 13 + rndC() * 8, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.4, cy + 6, cw * 0.55, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintMountains(ctx, pal) {
  ctx.fillStyle = shade(pal.ground[0], 0.25);
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.moveTo(0, HORIZON);
  ctx.lineTo(180, 218); ctx.lineTo(360, HORIZON);
  ctx.lineTo(620, 196); ctx.lineTo(880, HORIZON);
  ctx.lineTo(1120, 224); ctx.lineTo(1280, HORIZON);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = pal.fogFar;
  ctx.fillRect(0, HORIZON - 26, W, 26);
}

function drawPine(ctx, x, y, sc, pal, haze) {
  const h = 118 * sc;
  const wdt = 62 * sc;
  ctx.save();
  if (haze) ctx.globalAlpha = 0.6;
  // Trunk: lit half / dark half.
  const tw = 7 * sc;
  ctx.fillStyle = pal.trunkLit; ctx.fillRect(x - tw, y - 16 * sc, tw, 16 * sc);
  ctx.fillStyle = pal.trunkDark; ctx.fillRect(x, y - 16 * sc, tw, 16 * sc);
  // Three faceted tiers; each tier is a lit left triangle and a dark right one.
  const tiers = [
    { top: y - h, base: y - h * 0.62, half: wdt * 0.42 },
    { top: y - h * 0.78, base: y - h * 0.34, half: wdt * 0.68 },
    { top: y - h * 0.52, base: y - h * 0.10, half: wdt * 0.92 },
  ];
  for (const t of tiers) {
    ctx.fillStyle = pal.pineLit;
    ctx.beginPath(); ctx.moveTo(x, t.top); ctx.lineTo(x - t.half, t.base); ctx.lineTo(x, t.base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.pineDark;
    ctx.beginPath(); ctx.moveTo(x, t.top); ctx.lineTo(x + t.half, t.base); ctx.lineTo(x, t.base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.pineMid;
    ctx.beginPath(); ctx.moveTo(x, t.top); ctx.lineTo(x - t.half * 0.28, t.base); ctx.lineTo(x + t.half * 0.28, t.base); ctx.closePath(); ctx.fill();
  }
  // Bright rim on the sun side.
  ctx.strokeStyle = shade(pal.pineLit, 0.35);
  ctx.lineWidth = Math.max(1, 2 * sc);
  ctx.beginPath();
  ctx.moveTo(x, tiers[0].top);
  ctx.lineTo(x - tiers[2].half, tiers[2].base);
  ctx.stroke();
  ctx.restore();
}

function paintFarTrees(ctx, pal) {
  const rnd = mulberry32(31);
  for (let i = 0; i < 34; i += 1) {
    const x = 10 + rnd() * 1260;
    const y = HORIZON + 2 + rnd() * 22;
    drawPine(ctx, x, y, 0.28 + rnd() * 0.3, pal, true);
  }
}

function paintGround(ctx, s, pal) {
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, pal.ground[0]);
  g.addColorStop(0.55, pal.ground[1]);
  g.addColorStop(1, pal.ground[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // River on the right edge.
  const rg = ctx.createLinearGradient(1140, 0, 1280, 0);
  rg.addColorStop(0, shade('#7fb8d8', s.phase === 'night' ? -0.55 : s.phase === 'dusk' ? -0.25 : 0));
  rg.addColorStop(1, shade('#a8d2e8', s.phase === 'night' ? -0.6 : s.phase === 'dusk' ? -0.3 : 0));
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(1152, 428); ctx.lineTo(1280, 428); ctx.lineTo(1280, H); ctx.lineTo(1136, H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (const [ry, rx0, rx1] of [[480, 1170, 1270], [540, 1160, 1255], [610, 1175, 1272], [672, 1155, 1260]]) {
    ctx.beginPath(); ctx.moveTo(rx0, ry); ctx.lineTo(rx1, ry); ctx.stroke();
  }
  // Worn path: cabin — camp — river.
  const camp = campPos();
  ctx.strokeStyle = 'rgba(214,186,138,0.5)';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(190, 430); ctx.quadraticCurveTo(380, 500, camp.x - 30, camp.y + 26);
  ctx.quadraticCurveTo(820, 560, 1150, 520);
  ctx.stroke();
  ctx.lineCap = 'butt';
  // Ground speckles: grass tufts, pebbles, fallen berries.
  const rnd = mulberry32(1234);
  for (let i = 0; i < 90; i += 1) {
    const x = 20 + rnd() * 1240, y = HORIZON + 30 + rnd() * (H - HORIZON - 60);
    if (x > 1120 && y > 420) continue;
    if (rnd() < 0.55) {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y - 7); ctx.moveTo(x + 2, y); ctx.lineTo(x + 5, y - 6); ctx.stroke();
    } else {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.10)';
      ctx.beginPath(); ctx.ellipse(x, y, 4 + rnd() * 6, 2.5 + rnd() * 2, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Faceted rocks.
  for (const [rx, ry, rs] of [[330, 560, 26], [760, 585, 20], [905, 470, 16]]) {
    ctx.fillStyle = '#8b8f96';
    ctx.beginPath();
    ctx.moveTo(rx - rs, ry); ctx.lineTo(rx - rs * 0.4, ry - rs * 0.7); ctx.lineTo(rx + rs * 0.5, ry - rs * 0.6);
    ctx.lineTo(rx + rs, ry); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6a6e75';
    ctx.beginPath();
    ctx.moveTo(rx - rs * 0.4, ry - rs * 0.7); ctx.lineTo(rx + rs * 0.5, ry - rs * 0.6); ctx.lineTo(rx + rs * 0.7, ry - rs * 0.1); ctx.lineTo(rx, ry);
    ctx.closePath(); ctx.fill();
  }
}

function drawBush(ctx, x, y, berries, pal) {
  ctx.fillStyle = pal.pineMid;
  ctx.beginPath(); ctx.ellipse(x, y - 12, 26, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.pineDark;
  ctx.beginPath(); ctx.ellipse(x + 10, y - 6, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.pineLit;
  ctx.beginPath(); ctx.ellipse(x - 9, y - 16, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
  if (berries !== 0) {
    ctx.fillStyle = '#d23b2e';
    const rnd = mulberry32(Math.round(x * 7 + y));
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath(); ctx.arc(x - 16 + rnd() * 32, y - 24 + rnd() * 16, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawCabin(ctx, pal, night) {
  const x = 150, y = 408;
  // Side wall (dark) then front wall (lit), roof split the same way.
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath(); ctx.moveTo(x + 30, y - 92); ctx.lineTo(x + 78, y - 92); ctx.lineTo(x + 78, y); ctx.lineTo(x + 30, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(x - 62, y - 92, 92, 92);
  ctx.fillStyle = '#3d2412';
  ctx.beginPath(); ctx.moveTo(x - 74, y - 90); ctx.lineTo(x + 8, y - 128); ctx.lineTo(x + 90, y - 90); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4423';
  ctx.beginPath(); ctx.moveTo(x + 8, y - 128); ctx.lineTo(x + 90, y - 90); ctx.lineTo(x + 78, y - 90); ctx.lineTo(x + 8, y - 118); ctx.closePath(); ctx.fill();
  ctx.fillStyle = night ? '#ffca6a' : '#2c1c10';
  ctx.fillRect(x - 44, y - 66, 22, 24);
  ctx.strokeStyle = '#3d2412'; ctx.lineWidth = 2; ctx.strokeRect(x - 44, y - 66, 22, 24);
  ctx.fillStyle = '#4a2c17'; ctx.fillRect(x - 6, y - 44, 24, 44);
}

function drawLeanTo(ctx, x, y, pal) {
  ctx.strokeStyle = '#7a4a2c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 52, y); ctx.lineTo(x, y - 62); ctx.lineTo(x + 52, y); ctx.stroke();
  ctx.strokeStyle = '#a4713f'; ctx.lineWidth = 5;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath(); ctx.moveTo(x + i * 20, y - 8 - Math.abs(i) * 2); ctx.lineTo(x + i * 14, y - 56); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(60,40,20,0.5)';
  ctx.beginPath(); ctx.moveTo(x - 44, y); ctx.lineTo(x, y - 52); ctx.lineTo(x + 44, y); ctx.closePath(); ctx.fill();
}

function drawSpikes(ctx, x0, x1, y, pal) {
  for (let x = x0; x <= x1; x += 16) {
    const h = 34 + ((x * 37) % 13);
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x, y - h); ctx.lineTo(x + 4, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + 4, y); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
  }
}

function drawPalisade(ctx, x0, x1, y, pal) {
  for (let x = x0; x <= x1; x += 18) {
    const h = 58 + ((x * 53) % 11);
    ctx.fillStyle = '#7a5230'; ctx.fillRect(x - 6, y - h, 12, h);
    ctx.fillStyle = '#4a2c17'; ctx.fillRect(x, y - h, 6, h);
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath(); ctx.moveTo(x - 6, y - h); ctx.lineTo(x, y - h - 9); ctx.lineTo(x + 6, y - h); ctx.closePath(); ctx.fill();
  }
}

function drawFire(ctx, s, pal) {
  const camp = campPos();
  const fx = camp.x, fy = camp.y + 10;
  const t = num(s.time, 0);
  const flick = 1 + 0.08 * Math.sin(t * 7) + 0.05 * Math.sin(t * 13 + 2);
  // Stone ring + logs.
  ctx.fillStyle = '#7d838c';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 26, fy + Math.sin(a) * 8 - 2, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx - 18, fy - 2); ctx.lineTo(fx + 18, fy - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(fx - 18, fy - 8); ctx.lineTo(fx + 18, fy - 2); ctx.stroke();
  // Flame: three layered teardrops.
  const flame = (scale, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 64 * scale * flick);
    ctx.bezierCurveTo(fx + 15 * scale, fy - 34 * scale, fx + 12 * scale, fy - 6, fx, fy - 2);
    ctx.bezierCurveTo(fx - 12 * scale, fy - 6, fx - 15 * scale, fy - 34 * scale, fx, fy - 64 * scale * flick);
    ctx.fill();
  };
  flame(1, '#e85d1f');
  flame(0.66, '#ffb02e');
  flame(0.36, '#fff3c4');
  // Embers.
  ctx.fillStyle = '#ffb02e';
  for (let i = 0; i < 5; i += 1) {
    const ex = fx - 14 + ((i * 11 + t * 9) % 28);
    const ey = fy - 30 - ((i * 17 + t * 26) % 44);
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(ex, ey, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function fireGlow(ctx, s) {
  const st = s.structures || {};
  if (!st.fire) return;
  const camp = campPos();
  const level = num(st.fireLevel, 80);
  const r = 190 + level * 1.6;
  const g = ctx.createRadialGradient(camp.x, camp.y, 10, camp.x, camp.y, r);
  g.addColorStop(0, 'rgba(255,150,50,0.42)');
  g.addColorStop(0.55, 'rgba(255,120,40,0.16)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(camp.x - r, camp.y - r, r * 2, r * 2);
}

function shadow(ctx, x, y, rx, pal, lift = 0) {
  ctx.fillStyle = `rgba(0,0,0,${pal.shadow.a})`;
  ctx.beginPath();
  ctx.ellipse(x + pal.shadow.dx * lift, y + 3, rx, Math.max(3, rx * 0.16), 0, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------- beasts

function drawWolf(ctx, w, def, pal, s, silhouette = false) {
  const camp = campPos();
  const scale = num(w.displayScale, 1);
  const dir = w.facing === 'left' || w.facing === -1 ? -1
    : w.facing === 'right' || w.facing === 1 ? 1
    : (w.x < camp.x ? 1 : -1);
  const pose = w.pose || (w.state === 'lunging' ? 'lunge' : w.state === 'stalking' ? 'stalk' : 'circle');
  const night = s.phase === 'night';
  const coat = silhouette ? '#1c2433' : def.coat;
  const belly = silhouette ? '#1c2433' : def.belly;
  const dark = silhouette ? '#141a26' : shade(def.coat, -0.35);
  const light = silhouette ? '#2a3547' : shade(def.coat, 0.25);

  shadow(ctx, w.x, w.y, 95 * scale, pal, 60 * scale);
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.scale(dir * scale, scale);
  if (silhouette) ctx.globalAlpha = 0.55;

  const leg = (x0, y0, x1, y1, x2, y2, color, lw = 11) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };

  if (pose === 'rear') {
    // Upright: hind legs planted, front paws raised at the spike wall, jaws open.
    leg(-12, -12, -18, -4, -26, 0, dark, 11);
    leg(10, -12, 16, -4, 24, 0, coat, 11);
    // Tail hanging behind.
    ctx.strokeStyle = dark; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, -16); ctx.quadraticCurveTo(-32, -6, -30, 4); ctx.stroke();
    // Vertical torso: lit front, dark back.
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(-16, -8);
    ctx.quadraticCurveTo(-20, -52, -6, -80);
    ctx.quadraticCurveTo(8, -90, 20, -76);
    ctx.quadraticCurveTo(28, -40, 22, -8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.moveTo(2, -78); ctx.quadraticCurveTo(20, -66, 20, -30); ctx.quadraticCurveTo(18, -10, 8, -8);
    ctx.closePath(); ctx.fill();
    // Raised front legs, paws up.
    leg(10, -66, 30, -58, 46, -50, coat, 9);
    leg(4, -60, 22, -48, 34, -38, dark, 9);
    // Hackles down the back.
    ctx.fillStyle = dark;
    for (let i = 0; i < 5; i += 1) {
      const hy = -78 + i * 13;
      ctx.beginPath(); ctx.moveTo(-16 - i, hy); ctx.lineTo(-26 - i, hy + 6); ctx.lineTo(-14 - i, hy + 9); ctx.closePath(); ctx.fill();
    }
    // Head high, jaws open.
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(10, -96); ctx.lineTo(34, -100); ctx.lineTo(44, -88); ctx.lineTo(36, -76); ctx.lineTo(14, -78);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.moveTo(38, -92); ctx.lineTo(62, -86); ctx.lineTo(58, -78); ctx.lineTo(38, -82); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1a1210';
    ctx.beginPath(); ctx.arc(60, -86, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a1620';
    ctx.beginPath(); ctx.moveTo(40, -82); ctx.lineTo(56, -78); ctx.lineTo(50, -70); ctx.lineTo(38, -74); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8b4b8';
    ctx.beginPath(); ctx.moveTo(44, -76); ctx.lineTo(54, -73); ctx.lineTo(48, -68); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    for (const tx of [46, 51, 56]) {
      ctx.beginPath(); ctx.moveTo(tx, -84); ctx.lineTo(tx + 3, -84); ctx.lineTo(tx + 1.5, -78); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(14, -98); ctx.lineTo(18, -112); ctx.lineTo(26, -98); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(26, -100); ctx.lineTo(32, -113); ctx.lineTo(38, -99); ctx.closePath(); ctx.fill();
    if (!silhouette) {
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath(); ctx.arc(26, -90, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a1210';
      ctx.beginPath(); ctx.arc(27, -90, 1.6, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    const lunge = pose === 'lunge';
    const stalk = pose === 'stalk';
    const tilt = lunge ? -0.06 : stalk ? 0.04 : 0;
    const drop = stalk ? 7 : lunge ? 2 : 0;
    ctx.rotate(tilt);
    ctx.translate(0, drop);
    // Far legs (darker), then near legs. Paws reach the ground; the belly
    // rides above them so all four legs stay visible at large scale.
    if (lunge) {
      leg(-40, -14, -62, -6, -82, -1, dark);
      leg(40, -16, 62, -8, 84, -1, dark);
      leg(-36, -12, -52, -4, -70, 0, coat);
      leg(44, -14, 66, -6, 92, -2, coat);
    } else if (stalk) {
      leg(-40, -14, -52, -6, -60, 0, dark);
      leg(40, -16, 30, -7, 26, 0, dark);
      leg(-36, -12, -28, -5, -18, 0, coat);
      leg(44, -14, 56, -6, 66, 0, coat);
    } else {
      leg(-40, -14, -50, -6, -56, 0, dark);
      leg(40, -16, 48, -7, 44, 0, dark);
      leg(-36, -12, -30, -5, -22, 0, coat);
      leg(44, -14, 52, -6, 62, 0, coat);
    }
    // Tail.
    ctx.strokeStyle = dark; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-54, -36);
    if (lunge) ctx.quadraticCurveTo(-78, -44, -98, -40);
    else if (stalk) ctx.quadraticCurveTo(-76, -30, -92, -18);
    else ctx.quadraticCurveTo(-80, -42, -94, -34);
    ctx.stroke();
    // Torso: long shaded body riding high on the legs, lit top, dark belly.
    // Shoulder hump up front, a slight dip before the neck, narrow rear.
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(-58, -34);
    ctx.quadraticCurveTo(-30, -46, 2, -47);
    ctx.quadraticCurveTo(24, -48, 34, -42);
    ctx.quadraticCurveTo(50, -36, 52, -26);
    ctx.quadraticCurveTo(50, -16, 30, -12);
    ctx.quadraticCurveTo(0, -10, -42, -12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.moveTo(-44, -18);
    ctx.quadraticCurveTo(0, -12, 46, -18);
    ctx.quadraticCurveTo(48, -12, 30, -10);
    ctx.quadraticCurveTo(0, -8, -42, -10);
    ctx.closePath(); ctx.fill();
    // Back ridge + hackles when lunging.
    ctx.strokeStyle = dark; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-56, -35); ctx.quadraticCurveTo(-20, -48, 30, -47); ctx.stroke();
    if (lunge) {
      ctx.fillStyle = dark;
      for (let i = 0; i < 6; i += 1) {
        const hx = -44 + i * 12;
        ctx.beginPath(); ctx.moveTo(hx, -45); ctx.lineTo(hx + 5, -55 - (i % 2) * 3); ctx.lineTo(hx + 10, -45); ctx.closePath(); ctx.fill();
      }
    }
    // Fur strokes on the flank.
    ctx.strokeStyle = dark; ctx.lineWidth = 1.6;
    for (const [fx, fy] of [[-30, -30], [-12, -34], [6, -32], [22, -30]]) {
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 7, fy + 3); ctx.stroke();
    }
    // Head.
    const hy = lunge || stalk ? -42 : -48;
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(44, hy - 10); ctx.lineTo(66, hy - 14); ctx.lineTo(80, hy - 4);
    ctx.lineTo(78, hy + 8); ctx.lineTo(58, hy + 12); ctx.lineTo(46, hy + 4);
    ctx.closePath(); ctx.fill();
    // Upper snout + nose.
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.moveTo(72, hy - 4); ctx.lineTo(100, hy + 2); ctx.lineTo(96, hy + 8); ctx.lineTo(74, hy + 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1a1210';
    ctx.beginPath(); ctx.arc(97, hy + 3, 4, 0, Math.PI * 2); ctx.fill();
    // Open mouth: dark interior, tongue, teeth.
    ctx.fillStyle = '#5a1620';
    ctx.beginPath(); ctx.moveTo(74, hy + 6); ctx.lineTo(96, hy + 8); ctx.lineTo(88, hy + 16); ctx.lineTo(70, hy + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8b4b8';
    ctx.beginPath(); ctx.moveTo(76, hy + 9); ctx.lineTo(90, hy + 11); ctx.lineTo(84, hy + 15); ctx.lineTo(74, hy + 13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    for (const tx of [80, 86, 92]) {
      ctx.beginPath(); ctx.moveTo(tx, hy + 6); ctx.lineTo(tx + 3, hy + 6); ctx.lineTo(tx + 1.5, hy + 12); ctx.closePath(); ctx.fill();
    }
    // Lower jaw.
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(70, hy + 10); ctx.lineTo(94, hy + 12); ctx.lineTo(88, hy + 18); ctx.lineTo(68, hy + 15); ctx.closePath(); ctx.fill();
    // Ears: swept back on a lunge, up otherwise.
    ctx.fillStyle = dark;
    if (lunge) {
      ctx.beginPath(); ctx.moveTo(48, hy - 10); ctx.lineTo(40, hy - 20); ctx.lineTo(56, hy - 14); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(60, hy - 13); ctx.lineTo(54, hy - 24); ctx.lineTo(68, hy - 15); ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(48, hy - 11); ctx.lineTo(52, hy - 26); ctx.lineTo(60, hy - 12); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(62, hy - 13); ctx.lineTo(68, hy - 27); ctx.lineTo(74, hy - 12); ctx.closePath(); ctx.fill();
    }
    // Eye: glowing amber at night, amber iris by day.
    if (!silhouette) {
      if (night) {
        const eg = ctx.createRadialGradient(64, hy - 4, 1, 64, hy - 4, 10);
        eg.addColorStop(0, 'rgba(255,176,46,0.95)');
        eg.addColorStop(1, 'rgba(255,176,46,0)');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.arc(64, hy - 4, 10, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath(); ctx.arc(64, hy - 4, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a1210';
      ctx.beginPath(); ctx.arc(65, hy - 4, 1.7, 0, Math.PI * 2); ctx.fill();
    }
    // Rim light: moonlight along the back, firelight on the fire-facing edge.
    if (!silhouette) {
      ctx.strokeStyle = night ? 'rgba(190,205,255,0.75)' : 'rgba(255,244,190,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-56, -36); ctx.quadraticCurveTo(-20, -48, 28, -48); ctx.stroke();
      if (s.structures && s.structures.fire) {
        ctx.strokeStyle = 'rgba(255,140,50,0.8)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(48, hy - 8); ctx.lineTo(66, hy - 12); ctx.lineTo(80, hy - 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(50, -28); ctx.quadraticCurveTo(52, -18, 48, -12); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawBear(ctx, b, pal, s) {
  const scale = num(b.scale, 1);
  const dir = b.facing === 'right' || b.facing === 1 ? 1 : -1;
  const night = s.phase === 'night';
  shadow(ctx, b.x, b.y, 80 * scale, pal, 40 * scale);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.scale(dir * scale, scale);
  const brown = '#6b4a2f', brownDark = '#4a2f1c', brownLight = '#8a6238';
  // Legs + heavy paws.
  ctx.fillStyle = brownDark;
  rr(ctx, -46, -58, 30, 58, 12); ctx.fill();
  rr(ctx, 14, -58, 30, 58, 12); ctx.fill();
  ctx.fillStyle = brown;
  ctx.beginPath(); ctx.ellipse(-30, -4, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(30, -4, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
  // Body: big rounded mass, lit side vs dark side.
  ctx.fillStyle = brown;
  ctx.beginPath();
  ctx.moveTo(-62, -10);
  ctx.bezierCurveTo(-78, -110, -58, -180, -18, -196);
  ctx.bezierCurveTo(28, -208, 62, -160, 58, -90);
  ctx.bezierCurveTo(56, -40, 40, -8, 0, -6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = brownLight;
  ctx.beginPath();
  ctx.moveTo(10, -196);
  ctx.bezierCurveTo(48, -180, 60, -130, 54, -80);
  ctx.bezierCurveTo(50, -44, 34, -14, 6, -8);
  ctx.bezierCurveTo(30, -70, 28, -140, 10, -196);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = brownDark;
  ctx.beginPath();
  ctx.moveTo(-62, -10);
  ctx.bezierCurveTo(-78, -110, -58, -180, -18, -196);
  ctx.bezierCurveTo(-38, -140, -44, -70, -34, -12);
  ctx.closePath(); ctx.fill();
  // Belly fur strokes.
  ctx.strokeStyle = brownDark; ctx.lineWidth = 2;
  for (const [fx, fy] of [[-20, -120], [-8, -90], [-24, -60], [4, -140]]) {
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + 10, fy + 8, fx + 4, fy + 16); ctx.stroke();
  }
  // Arms with heavy paws.
  ctx.fillStyle = brown;
  rr(ctx, -72, -150, 26, 84, 12); ctx.fill();
  rr(ctx, 40, -156, 26, 88, 12); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-58, -62, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(54, -64, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = brownDark;
  for (const cx of [-64, -52, 48, 60]) {
    ctx.beginPath(); ctx.arc(cx, -56, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // Head: round, snout + ears, small watchful eyes.
  ctx.fillStyle = brown;
  ctx.beginPath(); ctx.arc(-28, -212, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = brownDark;
  ctx.beginPath(); ctx.arc(-52, -240, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-12, -244, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = brownLight;
  ctx.beginPath(); ctx.arc(-52, -240, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-12, -244, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = brownLight;
  ctx.beginPath(); ctx.ellipse(-58, -200, 20, 13, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a1210';
  ctx.beginPath(); ctx.ellipse(-74, -204, 7, 5.5, -0.25, 0, Math.PI * 2); ctx.fill();
  if (!night) {
    ctx.fillStyle = '#1a1210';
    ctx.beginPath(); ctx.arc(-46, -218, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-45, -219, 1.2, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath(); ctx.arc(-46, -218, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Rim light on the sun side.
  ctx.strokeStyle = 'rgba(255,244,190,0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(56, -90); ctx.bezierCurveTo(60, -140, 40, -190, 8, -202); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- people

function drawPlayer(ctx, s, pal) {
  const p = s.player || { x: 640, y: 505 };
  const px = num(p.x, 640), py = num(p.y, 505);
  const faceLeft = p.facing === 'left' || (p.facing == null && p.dir === -1);
  const sc = num(p.scale, 1);
  const swing = clamp(num(p.swing, 0), 0, 1);
  const pose = p.pose || (swing > 0.05 ? 'chop' : 'guard');
  const night = s.phase === 'night' || s.phase === 'dusk';
  const flip = faceLeft ? -1 : 1;

  // Barbarian palette: sun-browned skin, grey-brown fur, bright steel.
  const SKIN_L = '#cf9061', SKIN = '#b57a4e', SKIN_D = '#7e4f2e';
  const FUR_D = '#5d4126', FUR = '#6e4f30', FUR_L = '#8a7458', CLOAK = '#6b5844';
  const LEATHER = '#3a2817', STEEL = '#b9c2cc', STEEL_D = '#7d8894', STEEL_B = '#eef3f8';
  const IVORY = '#e6d9b8', HAIR = '#2e2013', BEARD = '#3d2a18', HAFT = '#5a3d24';

  function poly(pts, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }
  function limb(x1, y1, x2, y2, w1, w2, fill) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    poly([x1 + nx * w1 / 2, y1 + ny * w1 / 2, x2 + nx * w2 / 2, y2 + ny * w2 / 2,
      x2 - nx * w2 / 2, y2 - ny * w2 / 2, x1 - nx * w1 / 2, y1 - ny * w1 / 2], fill);
  }
  function disc(x, y, r, fill) {
    ctx.beginPath(); ctx.ellipse(x, y, r, r, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
  }
  function horn(x0, y0, tx, ty, x1, y1) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + tx) / 2 + 4, (y0 + ty) / 2 - 4, tx, ty);
    ctx.quadraticCurveTo((x1 + tx) / 2 + 2, (y1 + ty) / 2 + 2, x1, y1);
    ctx.closePath();
    ctx.fillStyle = IVORY;
    ctx.fill();
  }

  ctx.save();
  ctx.translate(px, py);
  ctx.scale(flip * sc, sc);

  // ground shadow
  ctx.beginPath();
  ctx.ellipse(4, 3, 36, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();

  // ---- axe geometry per pose ----
  const RAD = Math.PI / 180;
  let bx, by, ang, nearT, farT, torchHand = null, twist = 0, lunge = 0;
  if (pose === 'raise') {
    bx = 2; by = -58; ang = -62; nearT = 0.55; farT = 0.22;
    if (p.carryingTorch) torchHand = { x: -32, y: -118 };
  } else if (pose === 'chop') {
    bx = 0; by = -56; ang = -58 + 92 * swing; nearT = 0.5; farT = 0.22;
    twist = 6 * swing; lunge = 10 * swing;
  } else { // guard — low ready stance, axe head forward at waist height
    bx = -8; by = -52; ang = 5; nearT = 0.45; farT = 0.2;
    if (p.carryingTorch) torchHand = { x: -36, y: -72 };
  }
  const dirx = Math.cos(ang * RAD), diry = Math.sin(ang * RAD);
  const hx = bx + 96 * dirx, hy = by + 96 * diry;
  const handAt = (t) => ({ x: bx + t * 96 * dirx, y: by + t * 96 * diry });
  const handN = handAt(nearT);
  const handF = torchHand || handAt(farT);

  // ---- back leg + fur boot ----
  limb(-4, -58, -12, -30, 10, 8, SKIN_D);
  limb(-12, -30, -17, -7, 8, 6.5, SKIN_D);
  poly([-27, -14, -8, -14, -6, 0, -29, 0], FUR_D, 'rgba(0,0,0,0.3)');
  poly([-27, -14, -23, -20, -19, -14, -15, -20, -11, -14, -8, -14], FUR_L);

  // ---- fur cloak draped down the back ----
  poly([-14, -102, -28, -98, -36, -72, -32, -44, -20, -40, -16, -66, -12, -88], CLOAK, 'rgba(0,0,0,0.3)');
  poly([-34, -66, -28, -58, -32, -52], FUR_L);
  poly([-31, -50, -25, -44, -29, -40], FUR_L);

  // ---- torso: bare, faceted muscle ----
  poly([-22, -96, 24, -96, 16, -62, -14, -62], SKIN, 'rgba(0,0,0,0.25)');
  poly([-1, -96, 24, -96, 16, -62, 1, -62], SKIN_L);
  poly([-22, -96, -1, -96, 1, -62, -14, -62], SKIN_D);
  poly([2, -87, 16, -87, 16, -84, 2, -84], 'rgba(0,0,0,0.25)');
  poly([1, -77, 13, -77, 13, -75, 1, -75], 'rgba(0,0,0,0.2)');
  poly([1, -70, 13, -70, 13, -68, 1, -68], 'rgba(0,0,0,0.2)');

  // ---- fur kilt + leather belt ----
  const kiltCols = [FUR_D, FUR, FUR_D, FUR];
  for (let i = 0; i < 4; i++) {
    const x0 = -16 + i * 9;
    poly([x0, -64, x0 + 8, -64, x0 + 7, -42, x0 + 1, -38], kiltCols[i], 'rgba(0,0,0,0.25)');
  }
  poly([-18, -66, 19, -66, 19, -57, -18, -57], LEATHER);
  poly([2, -66, 11, -66, 11, -57, 2, -57], STEEL);
  poly([4, -64, 9, -64, 9, -59, 4, -59], STEEL_D);

  // ---- front leg + fur boot (lunges in a chop) ----
  limb(6, -58, 12 + lunge * 0.5, -30, 10, 8, SKIN_L);
  limb(12 + lunge * 0.5, -30, 15 + lunge, -7, 8, 6.5, SKIN_L);
  poly([1, -48, 13, -46, 13, -42, 1, -44], 'rgba(0,0,0,0.3)');
  poly([9, -22, 17, -21, 17, -17, 9, -18], 'rgba(0,0,0,0.3)');
  poly([7 + lunge, -14, 24 + lunge, -14, 26 + lunge, 0, 5 + lunge, 0], FUR_D, 'rgba(0,0,0,0.3)');
  poly([7 + lunge, -14, 11 + lunge, -20, 15 + lunge, -14, 19 + lunge, -20, 24 + lunge, -14], FUR_L);

  // ---- shoulder fur tuft ----
  poly([-16, -100, 4, -104, 10, -96, 0, -92, -12, -92], FUR, 'rgba(0,0,0,0.3)');
  poly([-14, -101, -10, -107, -6, -101, -2, -107, 2, -102], FUR_L);

  // ---- head: horned helm, beard, glare ----
  poly([-2, -118, -8, -104, -4, -94, 2, -96, 2, -110], HAIR);
  poly([2, -98, 13, -98, 13, -106, 2, -106], SKIN_D);
  poly([1, -119, 19, -119, 21, -106, 17, -99, 7, -99, 1, -108], SKIN_L, 'rgba(0,0,0,0.25)');
  poly([1, -119, 8, -119, 8, -99, 1, -108], SKIN_D);
  poly([3, -108, 19, -108, 19, -99, 15, -95, 8, -95, 3, -100], BEARD);
  poly([19, -110, 23, -106, 19, -105], SKIN);
  disc(15, -111, 1.6, '#1a1210');
  disc(8, -111, 1.4, '#1a1210');
  poly([12, -115, 18, -115.5, 18, -113.5, 12, -113], HAIR);
  poly([5, -114.5, 10, -114.5, 10, -112.5, 5, -112.5], HAIR);
  // helm dome + band
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(2, -129, 10, -129);
  ctx.quadraticCurveTo(19, -129, 20, -118);
  ctx.closePath();
  ctx.fillStyle = STEEL_D;
  ctx.fill();
  poly([0, -120, 20, -120, 20, -113, 0, -113], STEEL);
  poly([0, -120, 20, -120, 20, -117, 0, -117], STEEL_B);
  horn(18, -117, 33, -140, 19, -124);
  horn(2, -117, -11, -139, 1, -123);
  disc(18, -117, 2.5, STEEL_D);
  disc(2, -117, 2.5, STEEL_D);

  // ---- far arm (torch or second hand on the haft) ----
  const shF = { x: -12, y: -92 };
  const elF = { x: (shF.x + handF.x) / 2 - 6, y: (shF.y + handF.y) / 2 - 2 };
  limb(shF.x, shF.y, elF.x, elF.y, 11, 9, SKIN_D);
  limb(elF.x, elF.y, handF.x, handF.y, 9, 7, SKIN_D);
  if (torchHand) {
    // burning torch gripped in the far hand
    poly([handF.x - 2, handF.y + 4, handF.x + 2, handF.y + 4, handF.x + 1, handF.y - 12, handF.x - 1, handF.y - 12], HAFT);
    ctx.beginPath();
    ctx.ellipse(handF.x, handF.y - 18, 11, 11, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,150,40,0.15)';
    ctx.fill();
    poly([handF.x - 4.5, handF.y - 12, handF.x + 4.5, handF.y - 12, handF.x, handF.y - 29], '#ff9a2a');
    poly([handF.x - 2, handF.y - 13, handF.x + 2, handF.y - 13, handF.x, handF.y - 22], '#ffd23a');
  }

  // ---- near arm: big bare arm reaching for the haft ----
  const shN = { x: 20 + twist, y: -92 };
  const elN = { x: (shN.x + handN.x) / 2 + 6, y: (shN.y + handN.y) / 2 - 4 };
  limb(shN.x, shN.y, elN.x, elN.y, 12, 9.5, SKIN_L);
  limb(elN.x, elN.y, handN.x, handN.y, 9.5, 7, SKIN_L);
  limb(elN.x, elN.y, (elN.x + handN.x) / 2, (elN.y + handN.y) / 2, 9.5, 8, 'rgba(0,0,0,0.15)');
  // fur bracer at the wrist
  disc(handN.x, handN.y, 5.5, FUR_D);

  // ---- the BIG double-headed axe ----
  limb(bx, by, hx, hy, 7, 5, HAFT);
  for (const t of [0.3, 0.55, 0.8]) {
    const rp = handAt(t);
    disc(rp.x, rp.y, 4, LEATHER);
  }
  // blades: two crescents either side of the haft head
  const nx = -diry, ny = dirx;
  function blade(sign) {
    const P = (d, n) => [hx + d * dirx + n * sign * nx, hy + d * diry + n * sign * ny];
    const a = P(6, 3), b = P(16, 26), c = P(2, 34), d2 = P(-14, 24), e = P(-8, 3);
    poly([a[0], a[1], b[0], b[1], c[0], c[1], d2[0], d2[1], e[0], e[1]], STEEL, 'rgba(0,0,0,0.3)');
    const a2 = P(4, 6), b2 = P(12, 20), c2 = P(2, 26), d3 = P(-10, 18), e2 = P(-6, 6);
    poly([a2[0], a2[1], b2[0], b2[1], c2[0], c2[1], d3[0], d3[1], e2[0], e2[1]], STEEL_D);
    ctx.beginPath();
    ctx.moveTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.lineTo(d2[0], d2[1]);
    ctx.strokeStyle = STEEL_B;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  blade(1);
  blade(-1);
  disc(hx, hy, 5, LEATHER);

  // ---- gripping hands over the haft ----
  disc(handN.x, handN.y, 4.5, SKIN_L);
  if (!torchHand) disc(handF.x, handF.y, 4, SKIN_D);

  // ---- rim light: fire at night/dusk, cold sky by day ----
  ctx.lineWidth = 2;
  if (night) {
    ctx.strokeStyle = 'rgba(255,150,50,0.9)';
    ctx.beginPath(); ctx.moveTo(24, -96); ctx.lineTo(16, -62); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(elN.x + 4, elN.y + 2); ctx.lineTo(handN.x + 3, handN.y + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + 3, by); ctx.lineTo(hx + 3, hy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(30, -132); ctx.lineTo(33, -140); ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(220,235,255,0.55)';
    ctx.beginPath(); ctx.moveTo(2, -129); ctx.lineTo(18, -129); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -102); ctx.lineTo(6, -104); ctx.stroke();
  }

  ctx.restore();
}
function drawTrader(ctx, s, pal) {
  const pos = s.traderPos || { x: 1060, y: 512 };
  const x = num(pos.x, 1060), y = num(pos.y, 512);
  shadow(ctx, x, y, 24, pal, 16);
  ctx.save();
  ctx.translate(x, y);
  // Purple robe, lit vs dark.
  ctx.fillStyle = '#6a4a8a';
  ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-12, -58); ctx.lineTo(12, -58); ctx.lineTo(16, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3d2a55';
  ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-12, -58); ctx.lineTo(-2, -58); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a6ab0'; ctx.fillRect(-12, -58, 24, 5);
  // Head, beard, wide hat.
  ctx.fillStyle = '#e8b88a';
  ctx.beginPath(); ctx.arc(0, -66, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8e8e8';
  ctx.beginPath(); ctx.moveTo(-9, -62); ctx.lineTo(9, -62); ctx.lineTo(0, -46); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3d2a55';
  ctx.beginPath(); ctx.moveTo(-18, -72); ctx.lineTo(18, -72); ctx.lineTo(0, -84); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c1c10';
  ctx.beginPath(); ctx.arc(-3, -67, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4, -67, 1.5, 0, Math.PI * 2); ctx.fill();
  // Staff.
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(16, -6); ctx.lineTo(20, -72); ctx.stroke();
  ctx.fillStyle = '#7dd3a8';
  ctx.beginPath(); ctx.arc(20, -76, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Speech bubble.
  const bubble = s.traderBubble || 'Fine pelts, friend. The night comes fast.';
  ctx.font = `italic 15px ${SERIF}`;
  const bw = ctx.measureText(bubble).width + 28;
  const bx = clamp(x - bw / 2 - 30, 700, 1280 - bw - 12);
  const by = y - 150;
  panel(ctx, bx, by, bw, 40, 'rgba(245,238,220,0.95)');
  ctx.beginPath();
  ctx.moveTo(bx + bw * 0.62, by + 40); ctx.lineTo(bx + bw * 0.58, by + 54); ctx.lineTo(bx + bw * 0.7, by + 40);
  ctx.closePath(); ctx.fillStyle = 'rgba(245,238,220,0.95)'; ctx.fill();
  text(ctx, bubble, bx + bw / 2, by + 26, `italic 15px ${SERIF}`, '#3a2c1a', 'center');
}

function drawRabbit(ctx, s) {
  const r = s.rabbit;
  if (!r || typeof r.x !== 'number') return;
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.fillStyle = '#e8e4da';
  ctx.beginPath(); ctx.ellipse(0, -8, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(9, -14, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8d2c4';
  ctx.beginPath(); ctx.ellipse(-2, -24, 2.6, 9, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(3, -24, 2.6, 9, 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c1c10';
  ctx.beginPath(); ctx.arc(11, -15, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- HUD

const INV_MAIN = [
  ['wood', 'Wood', '#d89a4a'], ['stone', 'Stone', '#b9bec6'], ['berries', 'Berries', '#d23b2e'],
  ['mushroom', 'Mushroom', '#e8a33d'], ['fiber', 'Fiber', '#e8d28a'], ['flint', 'Flint', '#7d838c'],
  ['fish', 'Fish', '#5ab8d8'], ['herbs', 'Herbs', '#58b368'],
];
const INV_EXTRA = [['resin', 'Resin'], ['bone', 'Bone'], ['pelts', 'Pelts'], ['meals', 'Meals']];

function bar(ctx, x, y, w, label, value, color) {
  text(ctx, label, x, y + 10, `700 12px ${FONT}`, '#f5f0e0');
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x + 62, y, w, 11, 5); ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, x + 62, y, Math.max(0, (w * clamp(value, 0, 100)) / 100), 11, 5); ctx.fill();
  text(ctx, String(Math.round(value)), x + 62 + w + 8, y + 10, `700 12px ${FONT}`, '#f5f0e0');
}

function drawDial(ctx, s, cx, cy) {
  ctx.fillStyle = '#0d1a3a';
  ctx.beginPath(); ctx.arc(cx, cy, 25, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  const phases = ['day', 'dusk', 'night', 'dawn'];
  const idx = Math.max(0, phases.indexOf(s.phase));
  const frac = (idx + num(s.phaseT, 0.5)) / 4;
  const a = Math.PI * (1.15 - frac * 1.3);
  const ox = cx + Math.cos(a) * 14, oy = cy + Math.sin(a) * 14;
  if (s.phase === 'night') {
    ctx.fillStyle = '#e8eefc';
    ctx.beginPath(); ctx.arc(ox, oy, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0d1a3a';
    ctx.beginPath(); ctx.arc(ox + 3, oy - 2, 7, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(ox, oy, 8, 0, Math.PI * 2); ctx.fill();
  }
}

function drawHud(ctx, s) {
  const inv = s.inv || {};
  const camp = campPos();
  // Top-left: day, score, vitals, dial.
  panel(ctx, 12, 12, 300, 128);
  const phaseName = String(s.phase || 'day').toUpperCase();
  text(ctx, `DAY ${num(s.day, 1)} · ${phaseName}`, 26, 38, `800 17px ${FONT}`, '#ffd98a');
  text(ctx, `SCORE ${num(s.score, 0).toLocaleString('en-US')}  ·  NIGHTS ${num(s.nightsSurvived, 0)}/5`, 26, 62, `700 14px ${FONT}`, '#f5f0e0');
  bar(ctx, 26, 72, 118, 'HEALTH', num(s.health, 100), '#e5484d');
  bar(ctx, 26, 90, 118, 'HUNGER', num(s.hunger, 82), '#f5a623');
  bar(ctx, 26, 108, 118, 'WARMTH', num(s.warmth, 90), '#4aa8e8');
  drawDial(ctx, s, 272, 76);
  // Top-right: objectives.
  panel(ctx, 968, 12, 300, 128);
  text(ctx, 'OBJECTIVES', 984, 36, `800 14px ${FONT}`, '#ffd98a');
  const objs = arr(s.objectives);
  const fallback = [
    ['Gather wood', 5, 8], ['Build campfire', 0, 1], ['Build shelter', 0, 1], ['Survive the night', 0, 1],
  ];
  for (let i = 0; i < 4; i += 1) {
    const o = objs[i] || {};
    const label = o.label || o.text || o.name || fallback[i][0];
    const cur = num(o.current ?? o.have ?? o.value, fallback[i][1]);
    const max = num(o.max ?? o.need, fallback[i][2]);
    const done = o.done != null ? !!o.done : cur >= max;
    const y = 60 + i * 20;
    text(ctx, done ? '✓' : '○', 984, y, `700 14px ${FONT}`, done ? '#58b368' : '#9aa0a6');
    text(ctx, `${label}  ${cur}/${max}`, 1004, y, `400 14px ${FONT}`, done ? '#8fd6a0' : '#f5f0e0');
  }
  // Wolves-near panel.
  const wolves = arr(s.wolves).filter((w) => !w.driven || w.displayScale != null);
  const wpH = s.phase === 'day' ? 78 : 30 + wolves.length * 20 + 12;
  panel(ctx, 968, 148, 300, wpH);
  text(ctx, 'WOLVES NEAR', 984, 172, `800 14px ${FONT}`, '#ffd98a');
  if (s.phase === 'day') {
    text(ctx, 'No wolves in daylight —', 984, 196, `400 14px ${FONT}`, '#f5f0e0');
    text(ctx, 'they return at night.', 984, 214, `400 14px ${FONT}`, '#f5f0e0');
  } else {
    wolves.forEach((w, i) => {
      const d = wolfDef(w, i);
      const st = String(w.state || 'circling').toUpperCase();
      const dist = num(w.dist ?? w.distance, 0);
      const y = 196 + i * 20;
      text(ctx, `${d.name} ${d.title} — ${st} · ${dist} m`, 984, y, `400 14px ${FONT}`, st === 'LUNGING' ? '#ff6b5e' : '#f5f0e0');
    });
  }
  // Toasts (most recent two, top centre).
  const toasts = arr(s.toasts).slice(-2);
  toasts.forEach((t, i) => {
    const msg = typeof t === 'string' ? t : (t.text || t.msg || '');
    if (!msg) return;
    ctx.font = `700 14px ${FONT}`;
    const tw = ctx.measureText(msg).width + 30;
    const tx = (W - tw) / 2, ty = 22 + i * 36;
    panel(ctx, tx, ty, tw, 28, 'rgba(8,12,22,0.78)');
    text(ctx, msg, tx + tw / 2, ty + 19, `700 14px ${FONT}`, '#ffe9a8', 'center');
  });
  // Event banner.
  const key = typeof s.banner === 'string' ? s.banner : (s.banner && s.banner.key) || s.event;
  const ev = key ? EVENTS[key] : null;
  const bannerObj = s.banner && typeof s.banner === 'object' ? s.banner : null;
  const bName = bannerObj?.name || ev?.name;
  const bLine = bannerObj?.line || ev?.line;
  if (bName && (s.bannerT == null || num(s.bannerT, 0) > 0)) {
    panel(ctx, 360, 118, 560, 54, 'rgba(60,12,10,0.82)');
    ctx.strokeStyle = 'rgba(255,180,120,0.5)';
    rr(ctx, 360, 118, 560, 54, 10); ctx.stroke();
    text(ctx, bName, 640, 142, `800 20px ${FONT}`, '#ffd98a', 'center');
    if (bLine) text(ctx, bLine, 640, 163, `400 14px ${FONT}`, '#f5f0e0', 'center');
  }
  // Fire level under the camp.
  const st = s.structures || {};
  if (st.fire) {
    text(ctx, `FIRE ${Math.round(num(st.fireLevel, 80))}%`, camp.x, 606, `700 15px ${FONT}`, '#ffca6a', 'center');
  }
  // Chop label.
  if (s.chopLabel && s.chopLabel.text) {
    const cl = s.chopLabel;
    ctx.font = `700 14px ${FONT}`;
    const cw = ctx.measureText(cl.text).width + 24;
    panel(ctx, cl.x - cw / 2, cl.y - 15, cw, 26, 'rgba(8,12,22,0.8)');
    text(ctx, cl.text, cl.x, cl.y + 3, `700 14px ${FONT}`, '#ffe9a8', 'center');
  }
  // Bottom inventory bar.
  panel(ctx, 12, 630, 1256, 78);
  INV_MAIN.forEach(([id, name, color], i) => {
    const sx = 20 + i * 124;
    const sel = num(s.selected, 0) === i;
    rr(ctx, sx, 640, 116, 36, 8);
    ctx.fillStyle = sel ? 'rgba(255,217,138,0.22)' : 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = sel ? '#ffd98a' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = sel ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(sx + 14, 652, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, name, sx + 26, 656, `600 13px ${FONT}`, '#f5f0e0');
    text(ctx, `×${num(inv[id], 0)}`, sx + 26, 672, `400 12px ${FONT}`, '#c8cdd6');
  });
  INV_EXTRA.forEach(([id, name], i) => {
    text(ctx, `${name} ×${num(inv[id], 0)}`, 1024 + i * 62, 662, `400 13px ${FONT}`, '#c8cdd6');
  });
  text(ctx, 'WASD move · Click chop/fight · E gather · Q eat · F campfire · B build · 1–8 select · P pause · M mute',
    640, 700, `400 13px ${FONT}`, '#c8cdd6', 'center');
}

function drawMenu(ctx, s, kind) {
  const items = kind === 'build' ? CRAFTABLES : UPGRADES;
  const sel = kind === 'build' ? num(s.buildSel, 0) : num(s.shopSel, 0);
  const title = kind === 'build' ? 'CRAFT  —  B to close' : 'OLD FEN’S GOODS  —  pelts buy upgrades';
  ctx.fillStyle = 'rgba(5,8,16,0.6)';
  ctx.fillRect(0, 0, W, H);
  const rows = items.length;
  const ph = 64 + rows * 26;
  const py = (H - ph) / 2;
  panel(ctx, 390, py, 500, ph, 'rgba(10,14,24,0.94)');
  text(ctx, title, 640, py + 34, `800 18px ${FONT}`, '#ffd98a', 'center');
  items.forEach((it, i) => {
    const y = py + 62 + i * 26;
    if (i === sel) { ctx.fillStyle = 'rgba(255,217,138,0.18)'; rr(ctx, 404, y - 17, 472, 24, 6); ctx.fill(); }
    const cost = kind === 'build'
      ? Object.entries(it.cost).map(([k, v]) => `${v} ${k}`).join(' + ')
      : `${it.cost} pelts`;
    text(ctx, it.name, 414, y, `700 14px ${FONT}`, i === sel ? '#ffd98a' : '#f5f0e0');
    text(ctx, it.desc, 640, y, `400 13px ${FONT}`, '#9aa0a6', 'center');
    text(ctx, cost, 866, y, `400 13px ${FONT}`, '#c8cdd6', 'right');
  });
}

// ---------------------------------------------------------------- screens

function drawTitle(ctx, s, best) {
  ctx.fillStyle = 'rgba(5,8,16,0.45)';
  ctx.fillRect(0, 0, W, 300);
  const g = ctx.createLinearGradient(0, 300, 0, 720);
  g.addColorStop(0, 'rgba(5,8,16,0)');
  g.addColorStop(1, 'rgba(5,8,16,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 300, W, 420);
  text(ctx, 'EMBERFALL VALE', 640, 190, `800 64px ${SERIF}`, '#ffd98a', 'center');
  text(ctx, 'Arka’s Five Nights in the Pine Valley', 640, 232, `italic 22px ${SERIF}`, '#f5f0e0', 'center');
  text(ctx, 'Survive five nights against Greymaw, Ash and Bramble.', 640, 268, `400 16px ${FONT}`, '#c8cdd6', 'center');
  if (num(best, 0) > 0) text(ctx, `Best score: ${num(best, 0).toLocaleString('en-US')} pts`, 640, 300, `700 15px ${FONT}`, '#ffd98a', 'center');
  text(ctx, 'Press Enter to start', 640, 560, `700 20px ${FONT}`, '#ffffff', 'center');
  text(ctx, 'WASD move · Click chop/fight · E gather · F campfire · B craft · P pause', 640, 592, `400 14px ${FONT}`, '#d8dce2', 'center');
}

function drawSummary(ctx, s) {
  const ns = s.nightStats || {};
  const night = Math.max(1, num(s.nightsSurvived, 1));
  const pal = PAL[s.phase] || PAL.dawn;
  // Retreating wolf silhouettes in the hazy treeline, behind the panel.
  if (s.retreatingWolf) {
    const rw = s.retreatingWolf;
    drawWolf(ctx, { ...rw, state: 'circling', displayScale: num(rw.scale, 0.8) }, WOLF_DEFS[0], pal, s, true);
  }
  if (s.retreatingWolf2) {
    const rw = s.retreatingWolf2;
    drawWolf(ctx, { ...rw, state: 'circling', displayScale: num(rw.scale, 0.7) }, WOLF_DEFS[1], pal, s, true);
  }
  ctx.fillStyle = 'rgba(5,8,16,0.35)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 108, 600, 504, 'rgba(10,14,24,0.92)');
  ctx.strokeStyle = 'rgba(255,217,138,0.6)';
  rr(ctx, 340, 108, 600, 504, 12); ctx.stroke();
  text(ctx, `SURVIVED NIGHT ${night}`, 640, 172, `800 34px ${SERIF}`, '#ffd98a', 'center');
  text(ctx, 'Dawn breaks over Emberfall Vale. The camp still stands.', 640, 204, `italic 16px ${SERIF}`, '#d8dce2', 'center');
  const rows = [
    ['Score this night', `${num(ns.score, num(s.nightScore, 0))} pts`],
    ['Total score', `${num(ns.total, num(s.totalScore, 0))} pts`],
    ['Wolves driven off', `${num(ns.driven, num(s.wolvesDriven, 0))}  ·  slain ${num(ns.slain, num(s.wolvesSlain, 0))}`],
    ['Wood gathered', `${num(ns.wood, num(s.woodGathered, 0))}  ·  Crafted ${num(ns.crafted, num(s.crafted, 0))}`],
    ['Structures standing', `${num(ns.standing, 5)}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 248 + i * 30;
    text(ctx, label, 400, y, `400 17px ${FONT}`, '#e8e4da');
    text(ctx, value, 880, y, `700 17px ${FONT}`, '#f5f0e0', 'right');
  });
  text(ctx, 'SCORE PER NIGHT', 400, 414, `800 14px ${FONT}`, '#ffd98a');
  const scores = Array.isArray(s.nightScores) ? s.nightScores : null;
  const barVal = scores ? num(scores[0], 0) : num(ns.score, num(s.nightScore, 0));
  const trackW = 480;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rr(ctx, 400, 428, trackW, 26, 6); ctx.fill();
  if (barVal > 0) {
    const bw = Math.max(60, (trackW * barVal) / 1000);
    ctx.fillStyle = '#f5a623';
    rr(ctx, 400, 428, bw, 26, 6); ctx.fill();
    text(ctx, `Night 1 — ${barVal}`, 412, 446, `700 14px ${FONT}`, '#1a1210');
  }
  text(ctx, `Night ${night + 1} comes at dusk — visit the shop first`, 640, 500, `400 16px ${FONT}`, '#ffd98a', 'center');
  text(ctx, 'Press Enter for the shop · S to save · Esc for title', 640, 528, `400 14px ${FONT}`, '#c8cdd6', 'center');
}

function drawOver(ctx, s, best) {
  ctx.fillStyle = 'rgba(5,8,16,0.62)';
  ctx.fillRect(0, 0, W, H);
  const won = num(s.day, 1) > 5;
  text(ctx, won ? 'FIVE NIGHTS SURVIVED' : 'GAME OVER', 640, 300, `800 52px ${SERIF}`, won ? '#ffd98a' : '#ff6b5e', 'center');
  text(ctx, won ? 'The vale is yours, Arka. The wolves keep their distance now.'
    : 'The wolves take the vale tonight.', 640, 344, `italic 18px ${SERIF}`, '#f5f0e0', 'center');
  text(ctx, `Score ${num(s.score, 0).toLocaleString('en-US')}  ·  Best ${num(best, 0).toLocaleString('en-US')}`, 640, 384, `700 17px ${FONT}`, '#ffd98a', 'center');
  text(ctx, 'Press Enter to try again', 640, 430, `700 16px ${FONT}`, '#ffffff', 'center');
}

// ---------------------------------------------------------------- factory

export function createRenderer(canvas) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  function drawWorld(s, pal) {
    paintSky(ctx, s, pal);
    paintMountains(ctx, pal);
    paintFarTrees(ctx, pal);
    paintGround(ctx, s, pal);
    fireGlow(ctx, s);
    // Pines: staged/live list, or a deterministic fallback stand.
    let pines = arr(s.pines).map((e) => pt(e)).filter(Boolean);
    if (pines.length === 0) {
      const rnd = mulberry32(2026);
      pines = [];
      for (let i = 0; i < 26; i += 1) {
        pines.push({ x: 30 + rnd() * 1220, y: 330 + rnd() * 290, s: 0.55 + rnd() * 0.85 });
      }
    }
    pines.sort((a, b) => a.y - b.y);
    // Bushes.
    let bushes = arr(s.bushes).map((e) => pt(e)).filter(Boolean);
    if (bushes.length === 0) {
      bushes = [{ x: 250, y: 560, berries: 1 }, { x: 900, y: 540, berries: 1 }, { x: 560, y: 610, berries: 1 }];
    }
    const camp = campPos();
    drawCabin(ctx, pal, s.phase === 'night');
    for (const p of pines) {
      if (p.y < 420) drawPine(ctx, p.x, p.y, p.s, pal, p.y < 350);
    }
    for (const b of bushes) drawBush(ctx, b.x, b.y, b.berries, pal);
    const st = s.structures || {};
    if (st.shelter) drawLeanTo(ctx, camp.x - 118, camp.y - 2, pal);
    if (st.spikes) drawSpikes(ctx, camp.x - 172, camp.x - 62, camp.y - 34, pal);
    if (st.palisade) drawPalisade(ctx, camp.x + 72, camp.x + 192, camp.y - 40, pal);
    for (const p of pines) {
      if (p.y >= 420) drawPine(ctx, p.x, p.y, p.s, pal, false);
    }
    // Actors sorted by ground height so nearer things overlap farther ones.
    const actors = [];
    if (s.rabbit) actors.push({ y: s.rabbit.y, fn: () => drawRabbit(ctx, s) });
    if (s.trader) actors.push({ y: (s.traderPos || {}).y || 512, fn: () => drawTrader(ctx, s, pal) });
    if (s.player) actors.push({ y: num(s.player.y, 505), fn: () => drawPlayer(ctx, s, pal) });
    arr(s.wolves).forEach((w, i) => {
      if (!w) return;
      if (w.driven && w.displayScale == null) return;
      if (s.phase === 'day' && !(num(w.dist ?? w.distance, 99) < 30) && w.displayScale == null) return;
      actors.push({ y: num(w.y, 480), fn: () => drawWolf(ctx, w, wolfDef(w, i), pal, s) });
    });
    if (s.bear) actors.push({ y: num(s.bear.y, 560), fn: () => drawBear(ctx, s.bear, pal, s) });
    if (st.fire) actors.push({ y: camp.y + 10, fn: () => drawFire(ctx, s, pal) });
    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) a.fn();
    // Light wash, night tint, fog, vignette.
    ctx.fillStyle = pal.wash;
    ctx.fillRect(0, 0, W, H);
    if (pal.nightTint && pal.nightTint !== 'rgba(0,0,0,0)') {
      ctx.fillStyle = pal.nightTint;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.fillStyle = pal.fog;
    ctx.fillRect(0, HORIZON - 10, W, 60);
    const vg = ctx.createRadialGradient(640, 360, 320, 640, 360, 780);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  function draw(state, screen, best) {
    const s = state || {};
    const pal = PAL[s.phase] || PAL.day;
    ctx.clearRect(0, 0, W, H);
    drawWorld(s, pal);
    if (screen === SCREEN_SUMMARY) {
      drawSummary(ctx, s);
      return;
    }
    if (screen === SCREEN_TITLE) {
      drawTitle(ctx, s, best);
      return;
    }
    if (screen === SCREEN_OVER) {
      drawOver(ctx, s, best);
      return;
    }
    // Play + paused share the HUD.
    drawHud(ctx, s);
    if (s.buildOpen) drawMenu(ctx, s, 'build');
    else if (s.shopOpen) drawMenu(ctx, s, 'shop');
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(5,8,16,0.55)';
      ctx.fillRect(0, 0, W, H);
      text(ctx, 'PAUSED', 640, 330, `800 52px ${SERIF}`, '#ffd98a', 'center');
      text(ctx, 'Press P to resume · Esc for title · S to save', 640, 372, `400 16px ${FONT}`, '#f5f0e0', 'center');
    }
  }

  return { draw };
}
