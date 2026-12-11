// Sunpatch Farm — world rendering. Everything is drawn with plain canvas
// shapes, no image files: a sky band over distant hills, then a full grass
// valley floor the farm actually stands on — tilled field with a scarecrow
// and sunflowers, farmhouse, red barn and silo, a turning windmill, a cow
// and pig pen, a duck pond, hens, a dog, and Pip with his tools. Each
// season repaints the whole valley.

import { CROPS } from './crops.js';
import {
  FIELD_X, FIELD_Y, FIELD_COLS, TILE, VIEW_W,
  seasonOf, plotCenter,
} from './state.js';

const PALETTES = {
  Spring: {
    sky: ['#6fc3f7', '#e3f7e4'], hillFar: '#9fd49a', hillNear: '#79bd6d',
    grass: '#7cc94f', grassDark: '#63b03c', stripe: 'rgba(255,255,255,0.07)',
    dirt: '#c9a06a', leaf: '#4c9a2e',
  },
  Summer: {
    sky: ['#4fb0f0', '#d8f4ff'], hillFar: '#8cc98a', hillNear: '#5da85c',
    grass: '#58b04a', grassDark: '#459a3a', stripe: 'rgba(255,255,255,0.08)',
    dirt: '#c79a5e', leaf: '#3f9448',
  },
  Autumn: {
    sky: ['#f2b879', '#ffedd0'], hillFar: '#dca860', hillNear: '#c98f3a',
    grass: '#cf9a3e', grassDark: '#b57f2c', stripe: 'rgba(255,240,200,0.10)',
    dirt: '#b98a52', leaf: '#e08a2e',
  },
  Winter: {
    sky: ['#a9c6ee', '#f2f7ff'], hillFar: '#c9dcee', hillNear: '#dceaf2',
    grass: '#e9f2f8', grassDark: '#cfdfec', stripe: 'rgba(160,190,220,0.12)',
    dirt: '#d8e2ea', leaf: '#cfe3d0',
  },
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// Deterministic scatter so the meadow texture never shimmers between frames.
function hash(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function shadow(ctx, x, y, rx, ry) {
  // Soft-edged contact shadow: a radial falloff instead of a hard ellipse,
  // so every building, tree and animal sits in the light rather than on a sticker.
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
  g.addColorStop(0, 'rgba(35,50,25,0.34)');
  g.addColorStop(0.65, 'rgba(35,50,25,0.20)');
  g.addColorStop(1, 'rgba(35,50,25,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Vertical gradient fill helper: stops is [[offset, colour], ...].
function vgrad(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

// Deterministic grain: tiny specks inside a box, for soil, dirt, stone, wood.
function speckle(ctx, x, y, w, h, n, colors, seed, rMax = 2.2) {
  for (let i = 0; i < n; i++) {
    const px = x + hash(seed + i * 3.1) * w;
    const py = y + hash(seed + i * 5.7 + 1) * h;
    ctx.fillStyle = colors[i % colors.length];
    ellipse(ctx, px, py, 0.8 + hash(seed + i) * rMax, 0.6 + hash(seed + i * 2) * rMax * 0.7);
  }
}

// A canopy built from dozens of small leaves: dark at the shaded underside,
// sunlit at the top-left, so trees and bushes read as volume, not lollipops.
function leafCluster(ctx, cx, cy, rx, ry, dark, mid, light, seed, n = 46) {
  for (let i = 0; i < n; i++) {
    const a = hash(seed + i * 1.37) * Math.PI * 2;
    const d = Math.sqrt(hash(seed + i * 2.91 + 4));
    const lx = cx + Math.cos(a) * rx * d;
    const ly = cy + Math.sin(a) * ry * d;
    const lit = (cy - ly) / (ry + 1) * 0.5 + (cx - lx) / (rx + 1) * 0.35 + hash(seed + i * 7) * 0.3;
    ctx.fillStyle = lit > 0.42 ? light : lit > 0.05 ? mid : dark;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(hash(seed + i * 3.3) * Math.PI);
    const s = 0.55 + hash(seed + i * 4.1) * 0.75;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.20 * s + 3, ry * 0.13 * s + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Rows of scalloped roof tiles inside the current clip path.
function tileRows(ctx, x0, x1, y0, y1, rowH, tileW, base, dark, light) {
  let row = 0;
  for (let y = y0; y < y1 + rowH; y += rowH, row++) {
    const off = (row % 2) * tileW * 0.5;
    for (let x = x0 - tileW + off; x < x1 + tileW; x += tileW) {
      ctx.fillStyle = (Math.round(x / tileW) + row) % 2 ? base : dark;
      ctx.beginPath();
      ctx.arc(x + tileW / 2, y, tileW / 2, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,40,20,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = light;
      ctx.beginPath();
      ctx.arc(x + tileW / 2, y + 1.5, tileW * 0.34, Math.PI * 0.15, Math.PI * 0.55);
      ctx.stroke();
    }
    // Shadow line under each course of tiles.
    ctx.fillStyle = 'rgba(70,30,15,0.18)';
    ctx.fillRect(x0, y + rowH * 0.72, x1 - x0, 2.5);
  }
}

// ---------------------------------------------------------------- sky & land

export function drawSky(ctx, state) {
  const season = seasonOf(state.day);
  const pal = PALETTES[season];
  const g = ctx.createLinearGradient(0, 0, 0, 210);
  g.addColorStop(0, pal.sky[0]);
  g.addColorStop(0.55, pal.sky[1]);
  g.addColorStop(1, season === 'Autumn' ? '#ffe3b8' : season === 'Winter' ? '#ffffff' : '#eaffea');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, 210);

  // Sun with a wide warm halo and slowly turning rays, upper left of the barn.
  const sx = 742, sy = 84;
  const halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 190);
  halo.addColorStop(0, season === 'Winter' ? 'rgba(255,240,190,0.75)' : 'rgba(255,236,160,0.85)');
  halo.addColorStop(0.35, 'rgba(255,230,150,0.32)');
  halo.addColorStop(1, 'rgba(255,230,150,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 200, sy - 200, 400, 400);
  ctx.fillStyle = season === 'Winter' ? '#ffe9a8' : '#ffd94a';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + state.time * 0.06;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * 26, sy + Math.sin(a) * 26);
    ctx.lineTo(sx + Math.cos(a) * 40, sy + Math.sin(a) * 40);
    ctx.lineTo(sx + Math.cos(a + 0.3) * 28, sy + Math.sin(a + 0.3) * 28);
    ctx.closePath();
    ctx.fill();
  }
  const sunG = ctx.createRadialGradient(sx - 7, sy - 8, 3, sx, sy, 25);
  sunG.addColorStop(0, '#fffbe0');
  sunG.addColorStop(0.55, season === 'Winter' ? '#ffe9a8' : '#ffd94a');
  sunG.addColorStop(1, '#f5b921');
  ctx.fillStyle = sunG;
  circle(ctx, sx, sy, 24);

  // Drifting clouds with shaded bellies and lit tops.
  for (const c of state.clouds) {
    const x = ((c.x + state.time * c.v) % 1420) - 70;
    const y = Math.min(c.y, 108);
    ctx.fillStyle = season === 'Autumn' ? 'rgba(232,196,168,0.85)' : 'rgba(196,218,238,0.85)';
    ellipse(ctx, x, y + 7 * c.s, 44 * c.s, 13 * c.s);
    ellipse(ctx, x + 28 * c.s, y + 9 * c.s, 32 * c.s, 10 * c.s);
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ellipse(ctx, x, y, 42 * c.s, 15 * c.s);
    ellipse(ctx, x + 28 * c.s, y + 4, 32 * c.s, 12 * c.s);
    ellipse(ctx, x - 30 * c.s, y + 5, 28 * c.s, 11 * c.s);
    ellipse(ctx, x - 8 * c.s, y - 9 * c.s, 26 * c.s, 12 * c.s);
    ctx.fillStyle = 'rgba(255,252,235,0.9)';
    ellipse(ctx, x - 12 * c.s, y - 12 * c.s, 17 * c.s, 7 * c.s);
  }

  // Birds.
  ctx.strokeStyle = '#3a5a78';
  ctx.lineWidth = 2;
  for (const b of state.birds) {
    const x = ((b.x + state.time * b.v) % 1400) - 60;
    const y = Math.min(b.y, 96) + Math.sin(state.time * 1.4 + b.ph) * 5;
    ctx.beginPath();
    ctx.moveTo(x - 9, y);
    ctx.quadraticCurveTo(x - 3, y - 6, x, y);
    ctx.quadraticCurveTo(x + 3, y - 6, x + 9, y);
    ctx.stroke();
  }

  // Far snow-capped peaks, pale with air perspective, behind the hills.
  const peak = season === 'Autumn' ? '#c9a189' : season === 'Winter' ? '#b9cfe6' : '#8fb4d8';
  const peakShade = season === 'Autumn' ? '#a97f68' : season === 'Winter' ? '#93b2d4' : '#6f97c4';
  for (const [px, pw, ph] of [[120, 300, 96], [470, 360, 118], [860, 330, 104], [1180, 300, 88]]) {
    ctx.fillStyle = peak;
    ctx.beginPath();
    ctx.moveTo(px - pw / 2, 198);
    ctx.lineTo(px - pw * 0.16, 198 - ph * 0.72);
    ctx.lineTo(px, 198 - ph);
    ctx.lineTo(px + pw * 0.22, 198 - ph * 0.6);
    ctx.lineTo(px + pw / 2, 198);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = peakShade;
    ctx.beginPath();
    ctx.moveTo(px, 198 - ph);
    ctx.lineTo(px + pw * 0.22, 198 - ph * 0.6);
    ctx.lineTo(px + pw / 2, 198);
    ctx.lineTo(px + pw * 0.08, 198);
    ctx.closePath();
    ctx.fill();
    // Snow cap with a jagged lower edge.
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.moveTo(px - pw * 0.085, 198 - ph * 0.8);
    ctx.lineTo(px, 198 - ph);
    ctx.lineTo(px + pw * 0.1, 198 - ph * 0.76);
    ctx.lineTo(px + pw * 0.045, 198 - ph * 0.83);
    ctx.lineTo(px, 198 - ph * 0.75);
    ctx.lineTo(px - pw * 0.04, 198 - ph * 0.84);
    ctx.closePath();
    ctx.fill();
  }
  // Haze band where the peaks meet the hills.
  ctx.fillStyle = vgrad(ctx, 150, 205, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0.38)']]);
  ctx.fillRect(0, 150, VIEW_W, 55);

  // Two ridges of hills with a tree line, so the valley has a horizon.
  ctx.fillStyle = vgrad(ctx, 104, 202, [[0, pal.hillFar], [1, pal.hillNear]]);
  ctx.beginPath();
  ctx.moveTo(0, 196);
  ctx.quadraticCurveTo(180, 118, 420, 168);
  ctx.quadraticCurveTo(640, 104, 880, 160);
  ctx.quadraticCurveTo(1080, 112, 1280, 158);
  ctx.lineTo(1280, 200);
  ctx.lineTo(0, 200);
  ctx.closePath();
  ctx.fill();
  if (season === 'Winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [x, y, w] of [[420, 160, 90], [880, 152, 100], [1280, 150, 70]]) {
      ellipse(ctx, x, y, w, 12);
    }
  }
  ctx.fillStyle = vgrad(ctx, 146, 218, [[0, pal.hillNear], [1, pal.grassDark]]);
  ctx.beginPath();
  ctx.moveTo(0, 212);
  ctx.quadraticCurveTo(260, 152, 560, 196);
  ctx.quadraticCurveTo(860, 146, 1280, 190);
  ctx.lineTo(1280, 216);
  ctx.lineTo(0, 216);
  ctx.closePath();
  ctx.fill();
  // Distant pines along the near ridge.
  for (let i = 0; i < 26; i++) {
    const x = 14 + i * 50 + hash(i) * 18;
    const y = 196 - Math.sin(i * 0.9) * 12 + hash(i + 40) * 8;
    const s = 0.32 + hash(i + 80) * 0.2;
    drawPine(ctx, x, y, s, season);
  }

  drawGround(ctx, state, pal, season);
}

function drawGround(ctx, state, pal, season) {
  // The valley floor: grass from the horizon to the bottom bar, paler with
  // distance at the horizon and richer in the foreground.
  ctx.fillStyle = vgrad(ctx, 196, 600, [
    [0, pal.hillNear], [0.25, pal.grass], [1, pal.grassDark],
  ]);
  ctx.fillRect(0, 196, VIEW_W, 404);
  // A pool of warm sunlight lying across the yard.
  const pool = ctx.createRadialGradient(860, 330, 40, 860, 330, 520);
  pool.addColorStop(0, season === 'Winter' ? 'rgba(255,250,230,0.20)' : 'rgba(255,244,180,0.22)');
  pool.addColorStop(1, 'rgba(255,244,180,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(300, 196, 980, 404);
  // Mown stripes running away from the viewer.
  ctx.fillStyle = pal.stripe;
  for (let i = 0; i < 9; i++) {
    if (i % 2) continue;
    ctx.beginPath();
    ctx.moveTo(i * 150 - 60, 600);
    ctx.lineTo(i * 150 + 90, 600);
    ctx.lineTo(i * 150 + 190, 196);
    ctx.lineTo(i * 150 + 120, 196);
    ctx.closePath();
    ctx.fill();
  }
  // Grass texture: thousands of little deterministic tufts and dots.
  for (let i = 0; i < 340; i++) {
    const x = hash(i * 3 + 1) * 1280;
    const y = 206 + hash(i * 3 + 2) * 388;
    if (season === 'Winter') {
      ctx.fillStyle = i % 3 ? 'rgba(255,255,255,0.8)' : 'rgba(170,200,225,0.5)';
      ellipse(ctx, x, y, 5 + hash(i) * 9, 2 + hash(i + 9) * 2.5);
    } else if (season === 'Autumn') {
      ctx.fillStyle = ['#e08a2e', '#c65b3c', '#e8b93b', '#a96a24'][i % 4];
      ellipse(ctx, x, y, 3.5, 2);
    } else {
      ctx.strokeStyle = pal.grassDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 2, y - 6);
      ctx.moveTo(x + 3, y);
      ctx.lineTo(x + 5, y - 7);
      ctx.stroke();
      if (i % 17 === 0) drawFlower(ctx, x + 8, y - 3, FLOWER_COLORS[i % FLOWER_COLORS.length], 0.75);
    }
  }
  // Worn dirt yard in front of the house and barn, and inside the pen:
  // gradient body, darker trodden rim, grit and small stones throughout.
  ctx.fillStyle = vgrad(ctx, 314, 400, [[0, pal.dirt], [1, season === 'Winter' ? '#c3d2de' : '#a97c48']]);
  ellipse(ctx, 940, 356, 300, 42);
  ctx.fillStyle = vgrad(ctx, 372, 504, [[0, pal.dirt], [1, season === 'Winter' ? '#c3d2de' : '#9c7140']]);
  ellipse(ctx, 815, 438, 138, 66);
  ctx.fillStyle = season === 'Winter' ? 'rgba(255,255,255,0.55)' : 'rgba(255,240,205,0.16)';
  ellipse(ctx, 940, 348, 272, 30);
  ellipse(ctx, 800, 424, 112, 48);
  if (season !== 'Winter') {
    speckle(ctx, 660, 322, 560, 62, 130, ['rgba(120,84,44,0.5)', 'rgba(230,205,160,0.55)', 'rgba(90,62,32,0.45)'], 7101, 2.4);
    speckle(ctx, 690, 384, 250, 104, 90, ['rgba(110,76,40,0.5)', 'rgba(225,198,150,0.5)'], 7202, 2.2);
  }

  // Rain streaks on rainy days.
  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(110,165,220,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 46; i++) {
      const x = ((i * 173 + state.time * 170) % 1300) - 10;
      const y = (i * 97 + state.time * 430) % 620;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 16);
      ctx.stroke();
    }
  }
  // Falling petals in spring, leaves in autumn, snow in winter.
  if (season !== 'Summer') {
    const colors = season === 'Spring'
      ? ['#ffc7dd', '#fff0f5', '#ffb7d1']
      : season === 'Autumn' ? ['#e08a2e', '#c65b3c', '#e8b93b'] : ['#ffffff'];
    for (let i = 0; i < 42; i++) {
      const x = ((i * 211 + Math.sin(state.time * 0.8 + i) * 26 + state.time * 14) % 1300) - 10;
      const y = (i * 83 + state.time * (season === 'Winter' ? 36 : 26)) % 630;
      ctx.fillStyle = colors[i % colors.length];
      if (season === 'Winter') circle(ctx, x, y, 2 + (i % 3));
      else ellipse(ctx, x, y, 4.5, 2.6);
    }
  }
  // Butterflies over the meadow on warm days.
  if (season === 'Spring' || season === 'Summer') {
    for (let i = 0; i < 4; i++) {
      const bx = 240 + i * 260 + Math.sin(state.time * 0.7 + i * 2) * 46;
      const by = 520 + Math.cos(state.time * 1.1 + i) * 26;
      const flap = Math.abs(Math.sin(state.time * 14 + i)) * 6;
      ctx.fillStyle = ['#ff8fb0', '#b388ff', '#ffd94a', '#7cc4f0'][i];
      ellipse(ctx, bx - 4 - flap * 0.4, by, 5, 3.4);
      ellipse(ctx, bx + 4 + flap * 0.4, by, 5, 3.4);
      ctx.fillStyle = '#3a2f00';
      ellipse(ctx, bx, by, 1.6, 4);
    }
  }
}

// ------------------------------------------------------------------ buildings

function drawFarmhouse(ctx, state) {
  const season = seasonOf(state.day);
  const x = 700, y = 132, w = 236, h = 168;
  shadow(ctx, x + w / 2 + 14, y + h + 14, 146, 16);
  // Stone foundation the house stands on.
  ctx.fillStyle = vgrad(ctx, y + h - 14, y + h + 6, [[0, '#a89c8c'], [1, '#7d7264']]);
  rr(ctx, x - 5, y + h - 14, w + 10, 20, 4);
  ctx.fill();
  speckle(ctx, x, y + h - 12, w, 14, 42, ['rgba(70,62,52,0.55)', 'rgba(220,210,195,0.6)'], 3301, 3);
  ctx.strokeStyle = 'rgba(80,70,58,0.6)';
  ctx.lineWidth = 1.6;
  for (let fx = x + 24; fx < x + w; fx += 34) {
    ctx.beginPath(); ctx.moveTo(fx, y + h - 13); ctx.lineTo(fx + 4, y + h + 4); ctx.stroke();
  }
  // Walls: warm plaster gradient, horizontal siding lines, shaded right side.
  ctx.fillStyle = vgrad(ctx, y + 58, y + h, [[0, '#fdf3da'], [0.6, '#f6e3bc'], [1, '#e8cf9e']]);
  rr(ctx, x, y + 58, w, h - 58, 6);
  ctx.fill();
  ctx.save();
  rr(ctx, x, y + 58, w, h - 58, 6);
  ctx.clip();
  ctx.strokeStyle = 'rgba(190,150,95,0.35)';
  ctx.lineWidth = 1.4;
  for (let sy = y + 72; sy < y + h; sy += 13) {
    ctx.beginPath(); ctx.moveTo(x, sy); ctx.lineTo(x + w, sy); ctx.stroke();
  }
  const sideShade = ctx.createLinearGradient(x, 0, x + w, 0);
  sideShade.addColorStop(0, 'rgba(255,255,255,0.14)');
  sideShade.addColorStop(0.7, 'rgba(160,110,60,0)');
  sideShade.addColorStop(1, 'rgba(150,100,55,0.22)');
  ctx.fillStyle = sideShade;
  ctx.fillRect(x, y + 58, w, h - 58);
  // Eave shadow cast down the top of the wall.
  ctx.fillStyle = vgrad(ctx, y + 58, y + 92, [[0, 'rgba(110,70,35,0.34)'], [1, 'rgba(110,70,35,0)']]);
  ctx.fillRect(x, y + 58, w, 34);
  ctx.restore();
  ctx.strokeStyle = '#b98d5a';
  ctx.lineWidth = 3;
  rr(ctx, x, y + 58, w, h - 58, 6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150,105,60,0.55)';
  ctx.lineWidth = 4;
  for (const fx of [x + 8, x + w - 8]) {
    ctx.beginPath(); ctx.moveTo(fx, y + 62); ctx.lineTo(fx, y + h - 4); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(x + 4, y + 96); ctx.lineTo(x + w - 4, y + 96); ctx.stroke();
  // Roof: scalloped clay tiles clipped to the gable, sunlit left slope,
  // shaded right slope, ridge cap along the top.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 66);
  ctx.lineTo(x + w / 2, y - 14);
  ctx.lineTo(x + w + 18, y + 66);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#b84e30';
  ctx.fillRect(x - 20, y - 16, w + 40, 84);
  tileRows(ctx, x - 20, x + w + 20, y - 8, y + 66, 13, 17, '#cd6240', '#ba5133', 'rgba(255,205,170,0.55)');
  const roofShade = ctx.createLinearGradient(x - 18, 0, x + w + 18, 0);
  roofShade.addColorStop(0, 'rgba(255,225,190,0.20)');
  roofShade.addColorStop(0.5, 'rgba(255,225,190,0)');
  roofShade.addColorStop(1, 'rgba(80,30,15,0.30)');
  ctx.fillStyle = roofShade;
  ctx.fillRect(x - 20, y - 16, w + 40, 84);
  ctx.restore();
  ctx.strokeStyle = '#e8a37c';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 26, y + 3);
  ctx.lineTo(x + w / 2, y - 14);
  ctx.lineTo(x + w / 2 + 26, y + 3);
  ctx.stroke();
  ctx.strokeStyle = '#8f3a22';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 66);
  ctx.lineTo(x + w / 2, y - 14);
  ctx.lineTo(x + w + 18, y + 66);
  ctx.stroke();
  // Chimney with brick courses and drifting smoke puffs.
  ctx.fillStyle = vgrad(ctx, y - 2, y + 46, [[0, '#b0825e'], [1, '#8a6242']]);
  ctx.fillRect(x + w - 52, y - 2, 26, 48);
  ctx.strokeStyle = 'rgba(90,55,30,0.55)';
  ctx.lineWidth = 1.4;
  for (let by = y + 6; by < y + 44; by += 8) {
    ctx.beginPath(); ctx.moveTo(x + w - 52, by); ctx.lineTo(x + w - 26, by); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + w - 39 + ((by / 8) % 2) * 6 - 3, by - 8);
    ctx.lineTo(x + w - 39 + ((by / 8) % 2) * 6 - 3, by);
    ctx.stroke();
  }
  ctx.fillStyle = '#6e4e30';
  ctx.fillRect(x + w - 56, y - 6, 34, 8);
  ctx.fillStyle = 'rgba(255,235,200,0.5)';
  ctx.fillRect(x + w - 56, y - 6, 34, 2.5);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 3; i++) {
    const t = ((state.time * 0.22 + i / 3) % 1);
    ellipse(ctx, x + w - 38 + t * 22, y - 16 - t * 44, 8 + t * 11, 6 + t * 7);
  }
  if (season === 'Winter') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 62);
    ctx.lineTo(x + w / 2, y - 12);
    ctx.lineTo(x + w + 12, y + 62);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + w - 56, y - 11, 34, 7);
  }
  // Porch roof over the door, hanging lantern.
  ctx.fillStyle = '#a34a2e';
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 44, y + 104);
  ctx.lineTo(x + w / 2, y + 84);
  ctx.lineTo(x + w / 2 + 44, y + 104);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd94a';
  circle(ctx, x + w / 2 + 34, y + 112, 5);
  ctx.strokeStyle = '#7a4a28';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + w / 2 + 34, y + 102); ctx.lineTo(x + w / 2 + 34, y + 107); ctx.stroke();
  // Door with a wreath.
  ctx.fillStyle = '#7a4a28';
  rr(ctx, x + w / 2 - 21, y + 108, 42, 60, 7);
  ctx.fill();
  ctx.strokeStyle = '#5d3a1e';
  ctx.lineWidth = 2;
  rr(ctx, x + w / 2 - 15, y + 114, 30, 48, 5);
  ctx.stroke();
  ctx.fillStyle = '#ffd94a';
  circle(ctx, x + w / 2 + 14, y + 140, 3);
  ctx.strokeStyle = season === 'Winter' ? '#2e7d46' : '#e26a8a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 124, 8, 0, Math.PI * 2);
  ctx.stroke();
  // Windows: warm glass, curtains, flower boxes.
  for (const wx of [x + 26, x + w - 66]) {
    ctx.fillStyle = '#7a4a28';
    rr(ctx, wx - 2, y + 82, 44, 44, 5);
    ctx.fill();
    ctx.fillStyle = vgrad(ctx, y + 84, y + 124, [[0, '#a9743f'], [1, '#6e4423']]);
    rr(ctx, wx, y + 84, 40, 40, 4);
    ctx.fill();
    // Glass: warm interior glow with a diagonal sky reflection.
    ctx.fillStyle = vgrad(ctx, y + 88, y + 120, [[0, '#fff3c4'], [0.55, '#ffe19a'], [1, '#f2b96a']]);
    ctx.fillRect(wx + 4, y + 88, 32, 32);
    ctx.save();
    ctx.beginPath(); ctx.rect(wx + 4, y + 88, 32, 32); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.moveTo(wx + 8, y + 120); ctx.lineTo(wx + 22, y + 88);
    ctx.lineTo(wx + 29, y + 88); ctx.lineTo(wx + 15, y + 120);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    // Curtains with soft folds.
    for (const cx0 of [wx + 4, wx + 27]) {
      ctx.fillStyle = vgrad(ctx, y + 88, y + 120, [[0, '#ef8fab'], [1, '#d65d84']]);
      ctx.fillRect(cx0, y + 88, 9, 32);
      ctx.strokeStyle = 'rgba(150,50,80,0.5)';
      ctx.lineWidth = 1.3;
      for (const fx of [2.5, 5.5]) {
        ctx.beginPath(); ctx.moveTo(cx0 + fx, y + 89); ctx.lineTo(cx0 + fx, y + 119); ctx.stroke();
      }
    }
    // Sill with a shadow beneath it.
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(wx - 3, y + 124, 46, 5);
    ctx.fillStyle = 'rgba(120,80,40,0.28)';
    ctx.fillRect(wx - 1, y + 129, 42, 4);
    ctx.strokeStyle = '#7a4a28';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx + 20, y + 88); ctx.lineTo(wx + 20, y + 120);
    ctx.moveTo(wx + 4, y + 104); ctx.lineTo(wx + 36, y + 104);
    ctx.stroke();
    ctx.fillStyle = '#5da83c';
    ctx.fillRect(wx - 2, y + 124, 44, 7);
    if (season !== 'Winter') {
      for (let i = 0; i < 4; i++) drawFlower(ctx, wx + 4 + i * 11, y + 123, FLOWER_COLORS[i % 6], 0.8);
    }
  }
  // Name sign on two posts by the door.
  ctx.fillStyle = '#7a4a28';
  ctx.fillRect(x + w / 2 - 52, y + h - 2, 5, 22);
  ctx.fillRect(x + w / 2 + 47, y + h - 2, 5, 22);
  ctx.fillStyle = '#fff8e0';
  rr(ctx, x + w / 2 - 62, y + h - 16, 124, 24, 8);
  ctx.fill();
  ctx.strokeStyle = '#b98d5a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#7a4a28';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUNPATCH FARM', x + w / 2, y + h);
}

function drawBarn(ctx, state) {
  const season = seasonOf(state.day);
  const x = 972, y = 168, w = 196, h = 150;
  // Silo behind the barn.
  shadow(ctx, x + w + 40, y + h + 12, 44, 11);
  // Silo as a lit cylinder: bright spine, dark edges, riveted bands.
  const siloG = ctx.createLinearGradient(x + w + 8, 0, x + w + 60, 0);
  siloG.addColorStop(0, '#8f979f');
  siloG.addColorStop(0.28, '#e6eaee');
  siloG.addColorStop(0.55, '#c3c9d0');
  siloG.addColorStop(1, '#79828c');
  ctx.fillStyle = siloG;
  ctx.fillRect(x + w + 8, y - 34, 52, h + 34);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = 'rgba(90,100,110,0.55)';
    ctx.fillRect(x + w + 8, y - 6 + i * 34, 52, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(x + w + 8, y - 3 + i * 34, 52, 1.6);
    ctx.fillStyle = 'rgba(80,90,100,0.7)';
    for (let rx = x + w + 14; rx < x + w + 58; rx += 9) circle(ctx, rx, y - 4.5 + i * 34, 1.1);
  }
  ctx.fillStyle = vgrad(ctx, y - 62, y - 30, [[0, '#c9d1d8'], [1, '#828c96']]);
  ctx.beginPath();
  ctx.arc(x + w + 34, y - 34, 26, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  if (season === 'Winter') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + w + 34, y - 38, 24, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  }
  shadow(ctx, x + w / 2 + 12, y + h + 14, 128, 15);
  // Stone footing, then red plank walls with per-board shading and grain.
  ctx.fillStyle = vgrad(ctx, y + h - 12, y + h + 6, [[0, '#a89c8c'], [1, '#776c5e']]);
  rr(ctx, x - 4, y + h - 12, w + 8, 18, 4);
  ctx.fill();
  speckle(ctx, x, y + h - 10, w, 12, 36, ['rgba(70,62,52,0.5)', 'rgba(220,210,195,0.55)'], 4401, 3);
  ctx.save();
  rr(ctx, x, y + 52, w, h - 52, 5);
  ctx.clip();
  for (let px = x, i = 0; px < x + w; px += 18, i++) {
    ctx.fillStyle = vgrad(ctx, y + 52, y + h, [
      [0, i % 2 ? '#c14a36' : '#b8402f'], [1, i % 2 ? '#9c3527' : '#8f2f22'],
    ]);
    ctx.fillRect(px, y + 52, 18, h - 52);
    ctx.fillStyle = 'rgba(255,205,180,0.20)';
    ctx.fillRect(px + 1.5, y + 52, 2.5, h - 52);
    ctx.strokeStyle = 'rgba(110,30,20,0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(px, y + 52); ctx.lineTo(px, y + h); ctx.stroke();
    ctx.strokeStyle = 'rgba(130,40,28,0.35)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(px + 9 + hash(i * 7) * 4, y + 58);
    ctx.quadraticCurveTo(px + 7, y + 100, px + 10, y + h - 8);
    ctx.stroke();
  }
  const barnShade = ctx.createLinearGradient(x, 0, x + w, 0);
  barnShade.addColorStop(0, 'rgba(255,220,190,0.13)');
  barnShade.addColorStop(1, 'rgba(70,15,10,0.26)');
  ctx.fillStyle = barnShade;
  ctx.fillRect(x, y + 52, w, h - 52);
  ctx.fillStyle = vgrad(ctx, y + 52, y + 84, [[0, 'rgba(70,20,12,0.36)'], [1, 'rgba(70,20,12,0)']]);
  ctx.fillRect(x, y + 52, w, 32);
  ctx.restore();
  // Gambrel roof with wooden shingle courses.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 58);
  ctx.lineTo(x + 34, y + 8);
  ctx.lineTo(x + w - 34, y + 8);
  ctx.lineTo(x + w + 12, y + 58);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#6e4232';
  ctx.fillRect(x - 14, y + 4, w + 28, 58);
  tileRows(ctx, x - 14, x + w + 14, y + 10, y + 58, 11, 15, '#84503c', '#74452f', 'rgba(255,220,190,0.35)');
  const gambrelShade = ctx.createLinearGradient(x - 12, 0, x + w + 12, 0);
  gambrelShade.addColorStop(0, 'rgba(255,230,200,0.18)');
  gambrelShade.addColorStop(1, 'rgba(40,18,10,0.32)');
  ctx.fillStyle = gambrelShade;
  ctx.fillRect(x - 14, y + 4, w + 28, 58);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 58);
  ctx.lineTo(x + 34, y + 8);
  ctx.lineTo(x + w - 34, y + 8);
  ctx.lineTo(x + w + 12, y + 58);
  ctx.closePath();
  ctx.strokeStyle = '#5d3628';
  ctx.lineWidth = 3;
  ctx.stroke();
  if (season === 'Winter') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 34, y + 8);
    ctx.lineTo(x + w - 34, y + 8);
    ctx.stroke();
  }
  // Hayloft window.
  ctx.fillStyle = '#fff8e0';
  rr(ctx, x + w / 2 - 17, y + 20, 34, 30, 3);
  ctx.fill();
  ctx.strokeStyle = '#7a2a1e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 17, y + 20); ctx.lineTo(x + w / 2 + 17, y + 50);
  ctx.moveTo(x + w / 2 + 17, y + 20); ctx.lineTo(x + w / 2 - 17, y + 50);
  ctx.stroke();
  // Big double doors with white X braces.
  for (const dx of [x + w / 2 - 46, x + w / 2 + 2]) {
    ctx.fillStyle = '#9c3527';
    rr(ctx, dx, y + 72, 44, h - 74, 3);
    ctx.fill();
    ctx.strokeStyle = '#fff3e0';
    ctx.lineWidth = 4;
    rr(ctx, dx + 3, y + 75, 38, h - 80, 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(dx + 3, y + 75); ctx.lineTo(dx + 41, y + h - 5);
    ctx.moveTo(dx + 41, y + 75); ctx.lineTo(dx + 3, y + h - 5);
    ctx.stroke();
  }
  // Side window.
  ctx.fillStyle = '#ffe9a8';
  rr(ctx, x + 16, y + 78, 26, 26, 3);
  ctx.fill();
  ctx.strokeStyle = '#fff3e0';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawWindmill(ctx, state) {
  const season = seasonOf(state.day);
  const cx = 952, cy = 116;
  // Lattice tower rising between the farmhouse and the barn roofs.
  ctx.strokeStyle = '#8a8f96';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 24, 226); ctx.lineTo(cx - 6, cy + 8);
  ctx.moveTo(cx + 24, 226); ctx.lineTo(cx + 6, cy + 8);
  ctx.moveTo(cx - 17, 182); ctx.lineTo(cx + 17, 182);
  ctx.moveTo(cx - 17, 182); ctx.lineTo(cx + 10, 140);
  ctx.moveTo(cx + 17, 182); ctx.lineTo(cx - 10, 140);
  ctx.stroke();
  // Turning blades.
  const a0 = state.time * 0.55;
  for (let i = 0; i < 4; i++) {
    const a = a0 + (i * Math.PI) / 2;
    const tx = cx + Math.cos(a) * 46;
    const ty = cy + Math.sin(a) * 46;
    ctx.strokeStyle = '#6e747c';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = season === 'Autumn' ? '#e8dcc0' : '#fff8e0';
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(a + Math.PI / 2);
    rr(ctx, -3, -26, 17, 30, 3);
    ctx.fill();
    ctx.strokeStyle = '#b98d5a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#c65b3c';
  circle(ctx, cx, cy, 8);
  ctx.fillStyle = '#ffe9a8';
  circle(ctx, cx, cy, 3.5);
}

function drawWell(ctx, x, y, season) {
  shadow(ctx, x, y + 34, 36, 8);
  ctx.fillStyle = '#8a8f96';
  rr(ctx, x - 27, y - 6, 54, 40, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,95,105,0.7)';
  ctx.lineWidth = 2;
  for (const [bx, by] of [[-14, 8], [8, 8], [-4, 20], [16, 20]]) {
    ctx.strokeRect(x + bx - 8, y + by - 5, 16, 10);
  }
  ctx.fillStyle = '#3f6d8e';
  ellipse(ctx, x, y - 4, 19, 6.5);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ellipse(ctx, x - 5, y - 5, 8, 2.4);
  ctx.fillStyle = '#7a4a28';
  ctx.fillRect(x - 31, y - 38, 7, 38);
  ctx.fillRect(x + 24, y - 38, 7, 38);
  ctx.fillRect(x - 28, y - 36, 56, 5);
  // Rope and bucket.
  ctx.strokeStyle = '#5d3a1e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.lineTo(x, y - 16); ctx.stroke();
  ctx.fillStyle = '#a9804f';
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 16); ctx.lineTo(x + 8, y - 16);
  ctx.lineTo(x + 6, y - 4); ctx.lineTo(x - 6, y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c65b3c';
  ctx.beginPath();
  ctx.moveTo(x - 38, y - 32);
  ctx.lineTo(x, y - 56);
  ctx.lineTo(x + 38, y - 32);
  ctx.closePath();
  ctx.fill();
  if (season === 'Winter') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 34, y - 35);
    ctx.lineTo(x, y - 57);
    ctx.lineTo(x + 34, y - 35);
    ctx.stroke();
  }
}

function drawPond(ctx, x, y, season, state) {
  // Sandy rim.
  ctx.fillStyle = season === 'Winter' ? '#eef4fa' : '#e3cf9e';
  ellipse(ctx, x, y + 4, 128, 50);
  if (season === 'Winter') {
    ctx.fillStyle = '#cfe8f7';
    ellipse(ctx, x, y, 118, 44);
    ctx.fillStyle = '#eaf7ff';
    ellipse(ctx, x - 18, y - 6, 76, 26);
    ctx.strokeStyle = 'rgba(120,160,190,0.7)';
    ctx.lineWidth = 1.5;
    for (const [x0, y0, x1, y1, x2, y2] of [[-80, 8, -30, 0, 10, 12], [16, -18, 44, -4, 84, 4], [-14, 20, 24, 14, 58, 22]]) {
      ctx.beginPath();
      ctx.moveTo(x + x0, y + y0);
      ctx.lineTo(x + x1, y + y1);
      ctx.lineTo(x + x2, y + y2);
      ctx.stroke();
    }
  } else {
    const g = ctx.createLinearGradient(x, y - 44, x, y + 44);
    g.addColorStop(0, '#6fc0ee');
    g.addColorStop(1, '#3f8fc9');
    ctx.fillStyle = g;
    ellipse(ctx, x, y, 118, 44);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = y - 14 + i * 16 + Math.sin(state.time * 1.6 + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(x - 66 + i * 18, wy);
      ctx.quadraticCurveTo(x - 26 + i * 18, wy - 5, x + 16 + i * 18, wy);
      ctx.stroke();
    }
    // Lily pads with a pink bloom.
    for (const [dx, dy, r] of [[-58, 12, 13], [52, 16, 11], [78, -8, 9]]) {
      ctx.fillStyle = '#3f9a4e';
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, r, r * 0.55, 0, 0.5, Math.PI * 2 - 0.5);
      ctx.lineTo(x + dx, y + dy);
      ctx.closePath();
      ctx.fill();
    }
    drawFlower(ctx, x - 58, y + 8, '#ff8fb0', 1.1);
    // A duck paddling in slow circles.
    const dx = x + Math.cos(state.time * 0.35) * 44;
    const dy = y - 6 + Math.sin(state.time * 0.35) * 12;
    const dir = Math.sin(state.time * 0.35) > 0 ? -1 : 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(dx, dy + 8, 20, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ellipse(ctx, dx, dy, 15, 9);
    circle(ctx, dx + 12 * dir, dy - 8, 6.5);
    ctx.fillStyle = '#f2a007';
    ctx.beginPath();
    ctx.moveTo(dx + 17 * dir, dy - 9);
    ctx.lineTo(dx + 24 * dir, dy - 6.5);
    ctx.lineTo(dx + 17 * dir, dy - 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1c1c1c';
    circle(ctx, dx + 13 * dir, dy - 9, 1.3);
    ctx.fillStyle = '#dfe6ea';
    ellipse(ctx, dx - 3 * dir, dy - 1, 8, 4.5);
  }
  // Reeds and cattails around the rim.
  for (const [rx, ry, h] of [[x - 112, y - 10, 30], [x - 102, y - 16, 38], [x + 108, y - 12, 32], [x + 96, y + 22, 24]]) {
    ctx.strokeStyle = season === 'Winter' ? '#a9804f' : '#3f8f2f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rx, ry + 12);
    ctx.quadraticCurveTo(rx + 2, ry - h / 2, rx + 5, ry - h);
    ctx.stroke();
    ctx.fillStyle = '#7a4a28';
    ellipse(ctx, rx + 5, ry - h - 3, 3, 7);
  }
  // Stepping stones across the near edge.
  ctx.fillStyle = '#b9b3a4';
  for (const [dx, dy] of [[-38, 34], [-6, 40], [28, 36]]) ellipse(ctx, x + dx, y + dy, 15, 6);
}

// ---------------------------------------------------------------------- trees

function drawTree(ctx, x, y, s, season) {
  shadow(ctx, x + 10 * s, y + 36 * s, 44 * s, 10 * s);
  // Trunk with bark grooves, a lit left edge and root flare.
  ctx.fillStyle = vgrad(ctx, y - 14 * s, y + 38 * s, [[0, '#84562e'], [1, '#5d3a1e']]);
  ctx.beginPath();
  ctx.moveTo(x - 10 * s, y + 38 * s);
  ctx.quadraticCurveTo(x - 5 * s, y + 8 * s, x - 17 * s, y - 8 * s);
  ctx.lineTo(x - 8 * s, y - 13 * s);
  ctx.quadraticCurveTo(x, y + 2 * s, x + 10 * s, y - 15 * s);
  ctx.lineTo(x + 18 * s, y - 8 * s);
  ctx.quadraticCurveTo(x + 6 * s, y + 10 * s, x + 10 * s, y + 38 * s);
  ctx.quadraticCurveTo(x, y + 33 * s, x - 10 * s, y + 38 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,36,16,0.6)';
  ctx.lineWidth = 1.8 * s;
  for (const dx of [-4, 1, 5]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * s, y + 34 * s);
    ctx.quadraticCurveTo(x + (dx - 1) * s, y + 14 * s, x + (dx + 1) * s, y - 2 * s);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,220,180,0.45)';
  ctx.beginPath();
  ctx.moveTo(x - 7 * s, y + 34 * s);
  ctx.quadraticCurveTo(x - 4 * s, y + 12 * s, x - 9 * s, y - 4 * s);
  ctx.stroke();
  const leaf = season === 'Autumn' ? '#e08a2e' : season === 'Winter' ? '#dfeae2' : '#4c9a2e';
  const leafDark = season === 'Autumn' ? '#b45f16' : season === 'Winter' ? '#b9cdbd' : '#2f6d1e';
  const leafLight = season === 'Autumn' ? '#f5b04a' : season === 'Winter' ? '#ffffff' : '#79c24e';
  // Solid shaded core first, then dozens of individual leaves over it.
  ctx.fillStyle = leafDark;
  circle(ctx, x, y - 16 * s, 38 * s);
  circle(ctx, x - 27 * s, y - 1 * s, 24 * s);
  circle(ctx, x + 27 * s, y - 1 * s, 24 * s);
  ctx.fillStyle = leaf;
  circle(ctx, x - 8 * s, y - 30 * s, 27 * s);
  leafCluster(ctx, x, y - 18 * s, 46 * s, 36 * s, leafDark, leaf, leafLight, x * 3 + y, 64);
  leafCluster(ctx, x - 26 * s, y - 2 * s, 24 * s, 19 * s, leafDark, leaf, leafLight, x + y * 2, 30);
  leafCluster(ctx, x + 27 * s, y - 3 * s, 23 * s, 18 * s, leafDark, leaf, leafLight, x * 2 + y, 30);
  if (season === 'Winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ellipse(ctx, x - 8 * s, y - 52 * s, 20 * s, 7 * s);
    ellipse(ctx, x + 24 * s, y - 20 * s, 15 * s, 5 * s);
  } else {
    ctx.fillStyle = season === 'Autumn' ? '#ffd94a' : '#e23b2e';
    for (const [dx, dy] of [[-18, -30], [12, -40], [26, -12], [-30, -8], [2, -18], [-6, -48]]) {
      circle(ctx, x + dx * s, y + dy * s, 4.5 * s);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      circle(ctx, x + dx * s - 1.5 * s, y + dy * s - 1.5 * s, 1.4 * s);
      ctx.fillStyle = season === 'Autumn' ? '#ffd94a' : '#e23b2e';
    }
  }
}

function drawPine(ctx, x, y, s, season) {
  ctx.fillStyle = '#5d3a1e';
  ctx.fillRect(x - 5 * s, y, 10 * s, 30 * s);
  const green = season === 'Winter' ? '#3f7d5a' : season === 'Autumn' ? '#4a7d46' : '#2e7d46';
  const greenDark = season === 'Winter' ? '#2c5c40' : '#1f5c33';
  const greenLight = season === 'Autumn' ? '#6fae5e' : '#4da86a';
  for (let i = 0; i < 3; i++) {
    const w = (48 - i * 11) * s;
    const top = y - (14 + i * 20) * s;
    // Shaded right half, lit left half, drooping needle fringe.
    ctx.fillStyle = greenDark;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, top + 27 * s);
    ctx.quadraticCurveTo(x, top + 18 * s, x + w / 2, top + 27 * s);
    ctx.lineTo(x, top);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = green;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, top + 27 * s);
    ctx.quadraticCurveTo(x - w * 0.12, top + 16 * s, x, top);
    ctx.lineTo(x, top + 24 * s);
    ctx.quadraticCurveTo(x - w * 0.25, top + 20 * s, x - w / 2, top + 27 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = greenLight;
    ctx.lineWidth = 1.6 * s;
    for (let k = 0; k < 5; k++) {
      const fx = x - w / 2 + (k + 0.5) * (w / 5);
      ctx.beginPath();
      ctx.moveTo(fx, top + 24 * s);
      ctx.lineTo(fx - 2 * s, top + 30 * s);
      ctx.stroke();
    }
  }
  if (season === 'Winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 3; i++) {
      const w = (48 - i * 11) * s;
      const top = y - (14 + i * 20) * s;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.2, top + 10 * s);
      ctx.lineTo(x, top);
      ctx.lineTo(x + w * 0.2, top + 10 * s);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawBlossomTree(ctx, x, y, s, season) {
  shadow(ctx, x, y + 34 * s, 38 * s, 8 * s);
  ctx.fillStyle = '#6e4423';
  ctx.fillRect(x - 6 * s, y, 12 * s, 36 * s);
  const canopy = season === 'Spring' ? '#f2a7c3' : season === 'Autumn' ? '#e08a2e'
    : season === 'Winter' ? '#e6efe4' : '#57ab3e';
  const canopyDark = season === 'Spring' ? '#e58bb0' : season === 'Autumn' ? '#c96f1e'
    : season === 'Winter' ? '#cfdfd2' : '#478f30';
  ctx.fillStyle = canopyDark;
  circle(ctx, x, y - 16 * s, 37 * s);
  circle(ctx, x - 26 * s, y - 1 * s, 23 * s);
  circle(ctx, x + 26 * s, y - 1 * s, 23 * s);
  const canopyLight = season === 'Spring' ? '#ffd3e2' : season === 'Autumn' ? '#f5b04a'
    : season === 'Winter' ? '#ffffff' : '#79c24e';
  leafCluster(ctx, x, y - 18 * s, 44 * s, 35 * s, canopyDark, canopy, canopyLight, x * 5 + y * 3, 60);
  leafCluster(ctx, x - 25 * s, y - 2 * s, 23 * s, 18 * s, canopyDark, canopy, canopyLight, x + y, 28);
  leafCluster(ctx, x + 26 * s, y - 2 * s, 22 * s, 17 * s, canopyDark, canopy, canopyLight, x * 2 + y * 5, 28);
  const dot = season === 'Spring' ? '#fff0f5' : season === 'Summer' ? '#e23b2e'
    : season === 'Autumn' ? '#ffd94a' : '#ffffff';
  ctx.fillStyle = dot;
  for (const [dx, dy] of [[-18, -30], [10, -40], [26, -14], [-30, -8], [0, -18], [18, -26]]) {
    circle(ctx, x + dx * s, y + dy * s, 4 * s);
  }
}

const FLOWER_COLORS = ['#ff8fb0', '#ffd94a', '#ffffff', '#b388ff', '#ff6b6b', '#ffa94a'];

function drawFlower(ctx, x, y, color, s = 1) {
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    circle(ctx, x + Math.cos(a) * 4 * s, y + Math.sin(a) * 4 * s, 3 * s);
  }
  ctx.fillStyle = '#fff3b0';
  circle(ctx, x, y, 2.2 * s);
}

function drawSunflower(ctx, x, y, s, season) {
  ctx.strokeStyle = '#3f8f2f';
  ctx.lineWidth = 3.5 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 3 * s, y - 22 * s, x, y - 42 * s);
  ctx.stroke();
  ctx.fillStyle = '#4c9a2e';
  ellipse(ctx, x - 8 * s, y - 18 * s, 8 * s, 3.5 * s);
  ellipse(ctx, x + 9 * s, y - 28 * s, 8 * s, 3.5 * s);
  if (season === 'Winter') return;
  ctx.fillStyle = '#ffd94a';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ellipse(ctx, x + Math.cos(a) * 10 * s, y - 46 * s + Math.sin(a) * 10 * s, 5.5 * s, 3 * s);
  }
  ctx.fillStyle = '#7a4a1e';
  circle(ctx, x, y - 46 * s, 7.5 * s);
  ctx.fillStyle = '#5d3a1e';
  for (const [dx, dy] of [[-3, -3], [3, -2], [0, 3], [-2, 1]]) circle(ctx, x + dx * s, y - 46 * s + dy * s, 1.3 * s);
}

// Stone path: house door down to the yard, across to the field gate and the
// pond, so the buildings connect instead of floating.
function drawStonePath(ctx) {
  const stones = [];
  for (let i = 0; i < 5; i++) stones.push([818 + Math.sin(i * 2.1) * 8, 330 + i * 26]);
  for (let i = 0; i < 6; i++) stones.push([800 - i * 27, 452 + Math.sin(i * 1.6) * 6]);
  for (let i = 0; i < 5; i++) stones.push([862 + i * 40, 404 + Math.cos(i * 1.9) * 6]);
  for (let i = 0; i < 4; i++) stones.push([1032 + i * 8, 434 + i * 22]);
  for (const [x, y] of stones) {
    ctx.fillStyle = '#a89f8d';
    ellipse(ctx, x, y + 2, 18, 8.5);
    ctx.fillStyle = '#c9c2b2';
    ellipse(ctx, x, y, 17, 8);
    ctx.fillStyle = '#d9d3c4';
    ellipse(ctx, x - 3, y - 2, 10, 4.5);
  }
}

function drawFlowerBeds(ctx, season) {
  if (season === 'Winter') {
    ctx.fillStyle = '#c22f2f';
    for (const [x, y] of [[712, 312], [924, 312], [986, 332], [1150, 332], [700, 500]]) {
      circle(ctx, x, y, 3.5);
      circle(ctx, x + 8, y + 3, 3);
      circle(ctx, x + 4, y - 5, 3);
    }
    return;
  }
  let k = 0;
  const bed = (x0, x1, y, step) => {
    for (let x = x0; x <= x1; x += step) {
      drawFlower(ctx, x, y + Math.sin(k * 3.7) * 3, FLOWER_COLORS[k % FLOWER_COLORS.length], 0.95 + (k % 3) * 0.16);
      k++;
    }
  };
  bed(706, 772, 312, 22);
  bed(868, 930, 312, 22);
  bed(982, 1156, 334, 26);
  bed(700, 760, 512, 24);
  bed(118, 300, 540, 30);
  bed(1010, 1120, 566, 26);
}

// ------------------------------------------------------------- yard dressing

function drawCratesAndBarrels(ctx, season) {
  // Crates of produce by the barn door.
  const crate = (x, y, fill) => {
    shadow(ctx, x + 20, y + 34, 24, 6);
    ctx.fillStyle = '#b98d5a';
    rr(ctx, x, y, 40, 32, 3);
    ctx.fill();
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y + 11); ctx.lineTo(x + 40, y + 11);
    ctx.moveTo(x, y + 21); ctx.lineTo(x + 40, y + 21);
    ctx.stroke();
    ctx.fillStyle = fill;
    for (const dx of [8, 20, 32]) circle(ctx, x + dx, y - 2, 6.5);
  };
  crate(954, 316, '#f07f13');
  crate(998, 324, '#e23b2e');
  crate(976, 288, '#e8b93b');
  // Barrels by the house wall.
  for (const [x, y] of [[682, 286], [682, 322]]) {
    shadow(ctx, x + 15, y + 38, 18, 5);
    ctx.fillStyle = '#9a6a42';
    rr(ctx, x, y, 30, 36, 7);
    ctx.fill();
    ctx.fillStyle = '#6e4a2a';
    ctx.fillRect(x, y + 8, 30, 4);
    ctx.fillRect(x, y + 24, 30, 4);
    if (season === 'Winter') {
      ctx.fillStyle = '#ffffff';
      ellipse(ctx, x + 15, y + 1, 15, 4);
    }
  }
  // Hay bales near the pen.
  for (const [x, y, r] of [[948, 470, 21], [982, 486, 17]]) {
    shadow(ctx, x, y + r - 2, r, 6);
    ctx.fillStyle = '#e8c95a';
    circle(ctx, x, y, r);
    ctx.strokeStyle = '#c9a83a';
    ctx.lineWidth = 2.5;
    for (const rr2 of [r * 0.68, r * 0.4]) {
      ctx.beginPath();
      ctx.arc(x, y, rr2, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (season === 'Winter') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ellipse(ctx, x, y - r + 4, r * 0.8, 6);
    }
  }
}

function drawWheelbarrow(ctx, x, y, season) {
  shadow(ctx, x, y + 22, 44, 8);
  ctx.fillStyle = '#3f8f5a';
  ctx.beginPath();
  ctx.moveTo(x - 38, y - 14);
  ctx.lineTo(x + 38, y - 14);
  ctx.lineTo(x + 26, y + 8);
  ctx.lineTo(x - 26, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2e6d44';
  ctx.fillRect(x - 40, y - 18, 80, 7);
  // Pumpkins heaped in the barrow.
  for (const [dx, dy, r] of [[-20, -24, 13], [2, -30, 15], [22, -23, 12]]) {
    ctx.fillStyle = '#f07f13';
    ellipse(ctx, x + dx, y + dy, r, r * 0.82);
    ctx.strokeStyle = '#b85a05';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x + dx, y + dy - r * 0.8);
    ctx.lineTo(x + dx, y + dy + r * 0.8);
    ctx.stroke();
    ctx.strokeStyle = '#3d7d2a';
    ctx.beginPath();
    ctx.moveTo(x + dx, y + dy - r * 0.8);
    ctx.quadraticCurveTo(x + dx + 4, y + dy - r - 4, x + dx + 8, y + dy - r - 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#5d3a1e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 30, y + 6); ctx.lineTo(x - 48, y - 2);
  ctx.moveTo(x - 18, y + 8); ctx.lineTo(x - 18, y + 20);
  ctx.stroke();
  ctx.fillStyle = '#3a3a3a';
  circle(ctx, x + 30, y + 16, 9);
  ctx.fillStyle = '#c8ccd2';
  circle(ctx, x + 30, y + 16, 3.5);
}

function drawScarecrow(ctx, x, y, season) {
  shadow(ctx, x, y + 46, 26, 7);
  ctx.strokeStyle = '#7a4a28';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y - 34); ctx.lineTo(x, y + 46);
  ctx.moveTo(x - 34, y - 18); ctx.lineTo(x + 34, y - 22);
  ctx.stroke();
  // Plaid shirt and straw stuffing.
  ctx.fillStyle = vgrad(ctx, y - 28, y + 16, [[0, '#d96a4a'], [1, '#a34a2e']]);
  ctx.beginPath();
  ctx.moveTo(x - 34, y - 24);
  ctx.lineTo(x + 34, y - 28);
  ctx.lineTo(x + 20, y + 16);
  ctx.lineTo(x - 20, y + 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,200,0.6)';
  ctx.lineWidth = 2;
  for (const dx of [-16, 0, 16]) {
    ctx.beginPath(); ctx.moveTo(x + dx, y - 24); ctx.lineTo(x + dx * 0.7, y + 16); ctx.stroke();
  }
  ctx.strokeStyle = '#e8c95a';
  ctx.lineWidth = 3;
  for (const [hx, hy] of [[x - 36, y - 20], [x + 36, y - 24], [x - 12, y + 18], [x + 10, y + 18]]) {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + i * 5, hy + 10);
      ctx.stroke();
    }
  }
  // Head with a stitched smile and a floppy hat.
  ctx.fillStyle = '#f2d8a8';
  circle(ctx, x, y - 44, 15);
  ctx.fillStyle = '#3a2f00';
  circle(ctx, x - 5, y - 47, 1.8);
  circle(ctx, x + 5, y - 47, 1.8);
  ctx.strokeStyle = '#3a2f00';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y - 42, 6, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = '#e8c95a';
  ellipse(ctx, x, y - 56, 22, 6);
  ctx.beginPath();
  ctx.arc(x, y - 56, 12, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  if (season === 'Winter') {
    ctx.fillStyle = '#ffffff';
    ellipse(ctx, x, y - 64, 14, 5);
  }
  // A crow perched on one arm.
  ctx.fillStyle = '#2e3440';
  ellipse(ctx, x + 30, y - 32, 9, 6);
  circle(ctx, x + 37, y - 38, 4.5);
  ctx.fillStyle = '#f2a007';
  ctx.beginPath();
  ctx.moveTo(x + 41, y - 39); ctx.lineTo(x + 47, y - 37); ctx.lineTo(x + 41, y - 35);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2e3440';
  ctx.beginPath();
  ctx.moveTo(x + 22, y - 30); ctx.lineTo(x + 12, y - 24); ctx.lineTo(x + 23, y - 25);
  ctx.closePath();
  ctx.fill();
}

// Cow and pig in a fenced pen with a feed trough — the yard's big animals.
function drawPen(ctx, state) {
  const season = seasonOf(state.day);
  const x0 = 692, x1 = 938, y0 = 382, y1 = 498;
  // Animals first, fence rails over them at the front.
  drawCow(ctx, 766, 436, state);
  drawPig(ctx, 892, 466, state);
  // Trough with hay.
  ctx.fillStyle = '#8a6a42';
  rr(ctx, 706, 470, 70, 15, 4);
  ctx.fill();
  ctx.fillStyle = '#e8c95a';
  ellipse(ctx, 741, 470, 32, 7);
  // Fence: posts and two rails all round.
  ctx.strokeStyle = '#a9804f';
  ctx.lineCap = 'round';
  const rail = (ax, ay, bx, by) => {
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  };
  for (const dy of [0, 16]) {
    rail(x0, y0 + dy, x1, y0 + dy);
    rail(x0, y1 - 18 + dy, x1, y1 - 18 + dy);
    rail(x0, y0 + dy, x0, y1 - 18 + dy);
    rail(x1, y0 + dy, x1, y1 - 18 + dy);
  }
  ctx.lineWidth = 6;
  for (let x = x0; x <= x1; x += 41) {
    ctx.beginPath(); ctx.moveTo(x, y0 - 8); ctx.lineTo(x, y0 + 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y1 - 26); ctx.lineTo(x, y1 + 4); ctx.stroke();
  }
  for (let y = y0; y <= y1; y += 38) {
    ctx.beginPath(); ctx.moveTo(x0, y - 6); ctx.lineTo(x0, y + 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y - 6); ctx.lineTo(x1, y + 18); ctx.stroke();
  }
  if (season === 'Winter') {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0, y0 - 2); ctx.lineTo(x1, y0 - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0, y1 - 20); ctx.lineTo(x1, y1 - 20); ctx.stroke();
  }
}

function drawCow(ctx, x, y, state) {
  const graze = Math.sin(state.time * 0.7) > 0.55;
  shadow(ctx, x, y + 30, 52, 10);
  // Legs and hooves.
  ctx.fillStyle = '#f5f0e8';
  for (const dx of [-34, -18, 22, 38]) ctx.fillRect(x + dx - 5, y + 8, 10, 24);
  ctx.fillStyle = '#5d4a3a';
  for (const dx of [-34, -18, 22, 38]) ctx.fillRect(x + dx - 5, y + 28, 10, 5);
  // Body with patches, belly shade and a sunlit back.
  ctx.fillStyle = vgrad(ctx, y - 33, y + 21, [[0, '#fffdf6'], [0.65, '#f3ead9'], [1, '#d9c9ae']]);
  ellipse(ctx, x, y - 6, 52, 27);
  ctx.save();
  ctx.beginPath(); ctx.ellipse(x, y - 6, 52, 27, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = vgrad(ctx, y - 26, y + 12, [[0, '#a06a42'], [1, '#7a4e2c']]);
  ellipse(ctx, x - 22, y - 14, 17, 12);
  ellipse(ctx, x + 18, y + 2, 14, 10);
  ellipse(ctx, x + 34, y - 18, 10, 8);
  ctx.fillStyle = 'rgba(255,252,240,0.75)';
  ellipse(ctx, x - 14, y - 27, 30, 7);
  ctx.restore();
  // Udder and tail.
  ctx.fillStyle = '#f2b8c6';
  ellipse(ctx, x + 26, y + 18, 12, 8);
  ctx.strokeStyle = '#e8e0d2';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 50, y - 18);
  ctx.quadraticCurveTo(x - 60, y + 4, x - 56 + Math.sin(state.time * 2.4) * 4, y + 20);
  ctx.stroke();
  ctx.fillStyle = '#5d4a3a';
  ellipse(ctx, x - 56 + Math.sin(state.time * 2.4) * 4, y + 24, 4, 7);
  // Head, lowered when grazing.
  const hy = graze ? y + 16 : y - 22;
  const hx = x + 58;
  ctx.fillStyle = '#fdfaf4';
  ellipse(ctx, hx, hy, 17, 14);
  ctx.fillStyle = '#f2b8c6';
  ellipse(ctx, hx + 10, hy + 6, 10, 7.5);
  ctx.fillStyle = '#c97f95';
  circle(ctx, hx + 6, hy + 6, 1.8);
  circle(ctx, hx + 14, hy + 6, 1.8);
  ctx.fillStyle = '#1c1c1c';
  circle(ctx, hx + 2, hy - 4, 2.2);
  // Ears and horns.
  ctx.fillStyle = '#f2d8dc';
  ellipse(ctx, hx - 14, hy - 8, 8, 4);
  ellipse(ctx, hx + 12, hy - 12, 8, 4);
  ctx.strokeStyle = '#e8dcc0';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(hx - 8, hy - 12); ctx.quadraticCurveTo(hx - 14, hy - 20, hx - 10, hy - 24);
  ctx.moveTo(hx + 8, hy - 13); ctx.quadraticCurveTo(hx + 12, hy - 21, hx + 16, hy - 23);
  ctx.stroke();
  // Bell.
  if (!graze) {
    ctx.fillStyle = '#f2c531';
    circle(ctx, hx - 8, hy + 16, 5);
  }
}

function drawPig(ctx, x, y, state) {
  shadow(ctx, x, y + 22, 36, 8);
  ctx.fillStyle = '#e58ba0';
  for (const dx of [-20, -8, 14, 24]) ctx.fillRect(x + dx - 4, y + 8, 8, 14);
  ctx.fillStyle = vgrad(ctx, y - 22, y + 18, [[0, '#f9c9d4'], [0.6, '#f2a7b8'], [1, '#dd8299']]);
  ellipse(ctx, x, y - 2, 34, 20);
  ctx.fillStyle = 'rgba(255,240,245,0.8)';
  ellipse(ctx, x - 8, y - 15, 19, 6.5);
  // Head and snout.
  ctx.fillStyle = '#f2a7b8';
  circle(ctx, x + 32, y - 6, 14);
  ctx.fillStyle = '#e58ba0';
  ellipse(ctx, x + 43, y - 2, 7, 6);
  ctx.fillStyle = '#b85a72';
  circle(ctx, x + 41, y - 2, 1.6);
  circle(ctx, x + 46, y - 2, 1.6);
  ctx.fillStyle = '#1c1c1c';
  circle(ctx, x + 34, y - 11, 2);
  ctx.fillStyle = '#e58ba0';
  ctx.beginPath();
  ctx.moveTo(x + 22, y - 18); ctx.lineTo(x + 28, y - 24); ctx.lineTo(x + 30, y - 15);
  ctx.closePath();
  ctx.fill();
  // Curly tail.
  ctx.strokeStyle = '#e58ba0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x - 36, y - 10, 5, 0, Math.PI * 1.7);
  ctx.stroke();
}

// Festival dressing: bunting swags, lantern strings and balloons.
function drawBunting(ctx, state) {
  const swag = (x0, y0, x1, y1, sag) => {
    ctx.strokeStyle = 'rgba(90,60,30,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag, x1, y1);
    ctx.stroke();
    const n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / 32);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1;
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (Math.max(y0, y1) + sag) + t * t * y1;
      ctx.fillStyle = FLOWER_COLORS[i % FLOWER_COLORS.length];
      ctx.beginPath();
      ctx.moveTo(x - 9, y);
      ctx.lineTo(x + 9, y);
      ctx.lineTo(x, y + 20);
      ctx.closePath();
      ctx.fill();
    }
  };
  swag(FIELD_X - 8, FIELD_Y - 26, FIELD_X + FIELD_COLS * TILE + 8, FIELD_Y - 26, 34);
  swag(694, 150, 1174, 150, 40);
  swag(692, 382, 938, 382, 26);
  // Paper lanterns along the house-to-barn swag.
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    const x = 694 + (1174 - 694) * t;
    const y = (1 - t) * (1 - t) * 150 + 2 * (1 - t) * t * 190 + t * t * 150;
    ctx.fillStyle = FLOWER_COLORS[(i + 2) % FLOWER_COLORS.length];
    ellipse(ctx, x, y + 14, 9, 11);
    ctx.fillStyle = 'rgba(255,240,180,0.85)';
    ellipse(ctx, x, y + 14, 4.5, 7);
  }
  // Balloons bobbing by the gate.
  for (const [bx, by, color] of [[650, 446, '#e23b2e'], [670, 420, '#ffd94a'], [634, 418, '#5fb2e8']]) {
    const bob = Math.sin(state.time * 1.8 + bx) * 4;
    ctx.strokeStyle = 'rgba(90,60,30,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(668, 504);
    ctx.quadraticCurveTo(bx, by + 46 + bob, bx, by + 20 + bob);
    ctx.stroke();
    ctx.fillStyle = color;
    ellipse(ctx, bx, by + bob, 15, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ellipse(ctx, bx - 5, by - 6 + bob, 4.5, 7);
  }
}

// ---------------------------------------------------------------------- field

function drawFence(ctx, state) {
  const season = seasonOf(state.day);
  const top = FIELD_Y - 18;
  const bottom = FIELD_Y + state.fieldRows * TILE + 14;
  const left = FIELD_X - 18;
  const right = FIELD_X + FIELD_COLS * TILE + 18;
  // Soft shadow the whole field casts on the grass.
  ctx.fillStyle = 'rgba(40,60,30,0.16)';
  rr(ctx, left - 4, top + 6, right - left + 8, bottom - top + 8, 16);
  ctx.fill();
  ctx.lineCap = 'round';
  for (const y of [top + 4, top + 18, bottom - 18, bottom - 4]) {
    ctx.strokeStyle = '#7a5a34';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(left, y + 1.6); ctx.lineTo(right, y + 1.6); ctx.stroke();
    ctx.strokeStyle = '#b9905c';
    ctx.lineWidth = 4.6;
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,230,190,0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(left, y - 1.8); ctx.lineTo(right, y - 1.8); ctx.stroke();
  }
  ctx.strokeStyle = '#a9804f';
  for (const x of [left + 4, right - 4]) {
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
  }
  ctx.lineWidth = 6;
  for (let x = left; x <= right; x += 76) {
    ctx.beginPath(); ctx.moveTo(x, top - 7); ctx.lineTo(x, top + 27); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, bottom - 27); ctx.lineTo(x, bottom + 7); ctx.stroke();
    ctx.fillStyle = '#8a6a42';
    circle(ctx, x, top - 8, 4);
    circle(ctx, x, bottom + 8, 4);
  }
  for (let y = top + 38; y < bottom; y += 76) {
    ctx.strokeStyle = '#a9804f';
    ctx.beginPath(); ctx.moveTo(left - 2, y); ctx.lineTo(left + 10, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(right - 10, y); ctx.lineTo(right + 2, y); ctx.stroke();
  }
  if (season === 'Winter') {
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(left, top + 2); ctx.lineTo(right, top + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(left, bottom - 20); ctx.lineTo(right, bottom - 20); ctx.stroke();
  }
  // Sunflowers standing guard along the right fence.
  for (let i = 0; i < 4; i++) {
    drawSunflower(ctx, right + 22, top + 128 + i * 92, 0.95, season);
  }
}

function leafShape(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Two faces: the upper half catches the light, the lower half is shaded,
  // with a pale midrib running to the tip.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.36, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.36, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,230,0.28)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.36, len, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.08, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(20,60,20,0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.36, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.1, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,255,220,0.65)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.03, len - 1, 0);
  ctx.stroke();
  ctx.restore();
}

// Crops are drawn larger than the tile grid suggests, scaled up from the
// soil line, so every stage reads at a glance even in a thumbnail.
function drawCrop(ctx, cropId, stage, cx, cy, state) {
  // Cast shadow on the soil, offset away from the sun.
  shadow(ctx, cx + 7, cy + 19, stage === 0 ? 20 : 30, 6.5);
  ctx.save();
  ctx.translate(cx, cy + 16);
  ctx.scale(1.42, 1.42);
  ctx.translate(-cx, -(cy + 16));
  drawCropArt(ctx, cropId, stage, cx, cy, state);
  ctx.restore();
  // Winter: snow settled on the crop's shoulders and fruit, sparkle on top.
  if (seasonOf(state.day) === 'Winter' && stage >= 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ellipse(ctx, cx - 13, cy - 16 - stage * 3, 13, 4.6);
    ellipse(ctx, cx + 12, cy - 11 - stage * 3, 11, 4);
    ellipse(ctx, cx, cy - 24 - stage * 4, 9, 3.6);
    ctx.fillStyle = 'rgba(190,215,240,0.7)';
    ellipse(ctx, cx + 4, cy - 6, 14, 3.4);
    ctx.fillStyle = '#ffffff';
    drawStar(ctx, cx - 8, cy - 26 - stage * 4, 3.2);
    drawStar(ctx, cx + 16, cy - 18 - stage * 3, 2.6);
  }
}

function drawCropArt(ctx, cropId, stage, cx, cy, state) {
  const crop = CROPS[cropId];
  const sway = Math.sin(state.time * 1.7 + cx * 0.05 + cy * 0.03) * 1.6;
  if (stage === 0) {
    // Three sprout clusters, each a stem with two round seed leaves.
    for (const dx of [-17, 0, 17]) {
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + 16);
      ctx.quadraticCurveTo(cx + dx + sway * 0.4, cy + 6, cx + dx + sway * 0.6, cy - 2);
      ctx.stroke();
      leafShape(ctx, cx + dx + sway * 0.6, cy - 2, 13, -2.5, crop.sprout);
      leafShape(ctx, cx + dx + sway * 0.6, cy - 2, 13, -0.65, crop.sprout);
    }
    return;
  }
  if (cropId === 'wheat') {
    const h = stage === 1 ? 24 : stage === 2 ? 40 : 52;
    for (const dx of [-20, -10, 0, 10, 20]) {
      const lean = (dx % 7) - 3 + sway;
      ctx.strokeStyle = stage === 3 ? crop.ripeDark : crop.leaf;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + 16);
      ctx.quadraticCurveTo(cx + dx + lean * 0.4, cy + 16 - h * 0.6, cx + dx + lean, cy + 16 - h);
      ctx.stroke();
      leafShape(ctx, cx + dx, cy + 8, 15, dx < 0 ? -2.7 : -0.45, stage === 3 ? '#d9b23a' : crop.leaf);
      if (stage >= 2) {
        // Grain head: stacked kernels, green-gold then ripe gold.
        const hx = cx + dx + lean, hy = cy + 14 - h;
        for (let k = 0; k < 4; k++) {
          for (const [kx, ky] of [[-3.4, -k * 5.5], [3.4, -2.6 - k * 5.5]]) {
            ctx.fillStyle = stage === 3 ? crop.ripeDark : '#93b04e';
            ellipse(ctx, hx + kx, hy + ky + 1.2, 3.6, 5.4);
            ctx.fillStyle = stage === 3 ? crop.ripe : '#b9cf6a';
            ellipse(ctx, hx + kx - 0.7, hy + ky - 0.7, 3.1, 4.8);
            ctx.fillStyle = 'rgba(255,250,215,0.75)';
            ellipse(ctx, hx + kx - 1.4, hy + ky - 2.4, 1.2, 2.2);
          }
        }
        ctx.strokeStyle = stage === 3 ? crop.ripe : crop.leaf;
        ctx.lineWidth = 1.4;
        for (const awn of [-4, 0, 4]) {
          ctx.beginPath();
          ctx.moveTo(hx, hy - 20);
          ctx.lineTo(hx + awn, hy - 30);
          ctx.stroke();
        }
      }
    }
    return;
  }
  if (cropId === 'tomato') {
    // A trellis of stakes and string the vine climbs.
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 3.5;
    for (const dx of [-20, 20]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + 16);
      ctx.lineTo(cx + dx * 0.82, cy - 34);
      ctx.stroke();
    }
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(138,106,66,0.8)';
    for (const sy of [-24, -8, 6]) {
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy + sy);
      ctx.lineTo(cx + 18, cy + sy);
      ctx.stroke();
    }
    const r = stage === 1 ? 15 : stage === 2 ? 23 : 28;
    ctx.fillStyle = '#2f6d1e';
    circle(ctx, cx, cy - 3, r);
    circle(ctx, cx - 16, cy + 7, r * 0.72);
    circle(ctx, cx + 16, cy + 7, r * 0.72);
    leafCluster(ctx, cx, cy - 6, r * 1.08, r * 0.92, '#2f6d1e', crop.leaf, '#7cc24e', cx * 3 + cy, 42);
    // Serrated leaflets around the bush.
    for (let i = 0; i < 7; i++) {
      const a = -2.8 + i * 0.45;
      leafShape(ctx, cx + Math.cos(a) * r * 0.8, cy - 2 + Math.sin(a) * r * 0.8, 14, a, '#3f8f2f');
    }
    if (stage === 2) {
      for (const [dx, dy] of [[-12, -12], [10, -16], [0, 2], [16, 4]]) {
        drawFlower(ctx, cx + dx, cy + dy, '#ffd94a', 0.85);
      }
      ctx.fillStyle = '#8ed35a';
      circle(ctx, cx - 4, cy - 20, 5);
      circle(ctx, cx + 14, cy - 4, 4.5);
    }
    if (stage === 3) {
      for (const [dx, dy, tr] of [[-15, -8, 8], [12, -14, 9], [1, 5, 8.5], [-3, -24, 7.5], [18, 6, 7]]) {
        const tg = ctx.createRadialGradient(cx + dx - tr * 0.35, cy + dy - tr * 0.4, tr * 0.15, cx + dx, cy + dy, tr * 1.05);
        tg.addColorStop(0, '#ff9a7a');
        tg.addColorStop(0.45, crop.ripe);
        tg.addColorStop(1, crop.ripeDark);
        ctx.fillStyle = tg;
        circle(ctx, cx + dx, cy + dy, tr);
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ellipse(ctx, cx + dx - tr * 0.38, cy + dy - tr * 0.42, tr * 0.3, tr * 0.18);
        leafShape(ctx, cx + dx, cy + dy - tr, 9, -1.9, '#3f8f2f');
        leafShape(ctx, cx + dx, cy + dy - tr, 9, -1.2, '#3f8f2f');
      }
    }
    return;
  }
  if (cropId === 'corn') {
    const h = stage === 1 ? 30 : stage === 2 ? 52 : 66;
    for (const dx of [-14, 12]) {
      const topX = cx + dx + sway;
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + 16);
      ctx.quadraticCurveTo(cx + dx + sway * 0.4, cy + 16 - h * 0.55, topX, cy + 16 - h);
      ctx.stroke();
      // Long arching leaves.
      for (const [fy, side, len] of [[0.35, -1, 26], [0.55, 1, 28], [0.75, -1, 24], [0.9, 1, 20]]) {
        leafShape(ctx, cx + dx + sway * fy, cy + 16 - h * fy, len, side < 0 ? -2.85 : -0.3, fy > 0.6 ? '#57ab3e' : crop.leaf);
      }
      if (stage >= 2) {
        // Tassel at the top.
        ctx.strokeStyle = '#e8c95a';
        ctx.lineWidth = 2;
        for (const ta of [-0.6, -0.25, 0.1, 0.45]) {
          ctx.beginPath();
          ctx.moveTo(topX, cy + 16 - h);
          ctx.quadraticCurveTo(topX + Math.sin(ta) * 8, cy + 4 - h, topX + Math.sin(ta) * 13, cy - 2 - h);
          ctx.stroke();
        }
      }
      if (stage === 3) {
        // Two fat cobs with kernel rows, husk peeled back.
        for (const [ox, oy, tilt] of [[-9, -26, -0.35], [8, -16, 0.3]]) {
          ctx.save();
          ctx.translate(cx + dx + ox, cy + oy);
          ctx.rotate(tilt);
          const cg = ctx.createLinearGradient(-6.5, 0, 6.5, 0);
          cg.addColorStop(0, crop.ripeDark);
          cg.addColorStop(0.35, '#ffe066');
          cg.addColorStop(0.65, crop.ripe);
          cg.addColorStop(1, crop.ripeDark);
          ctx.fillStyle = cg;
          rr(ctx, -6.5, -15, 13, 30, 6);
          ctx.fill();
          for (let ky = -10; ky <= 10; ky += 5) {
            for (const kx of [-3.5, 0, 3.5]) {
              ctx.fillStyle = 'rgba(180,120,20,0.55)';
              circle(ctx, kx, ky + 0.8, 1.6);
              ctx.fillStyle = 'rgba(255,250,210,0.85)';
              circle(ctx, kx - 0.5, ky - 0.5, 1.1);
            }
          }
          ctx.fillStyle = '#57ab3e';
          ctx.beginPath();
          ctx.moveTo(-6, 4); ctx.quadraticCurveTo(-14, 14, -10, 22); ctx.quadraticCurveTo(-4, 14, -2, 8);
          ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(6, 4); ctx.quadraticCurveTo(14, 14, 10, 22); ctx.quadraticCurveTo(4, 14, 2, 8);
          ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
    }
    return;
  }
  // Pumpkin: sprawling vine, big lobed leaves, ribbed fruit.
  const r = stage === 1 ? 15 : stage === 2 ? 23 : 27;
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy + 14);
  ctx.quadraticCurveTo(cx, cy + 4, cx + 27, cy + 13);
  ctx.stroke();
  ctx.fillStyle = '#2c631c';
  circle(ctx, cx, cy + 3, r);
  circle(ctx, cx - 18, cy + 10, r * 0.68);
  circle(ctx, cx + 18, cy + 10, r * 0.68);
  leafCluster(ctx, cx, cy, r * 1.12, r * 0.85, '#2c631c', crop.leaf, '#7cc24e', cx + cy * 3, 42);
  for (let i = 0; i < 6; i++) {
    const a = -2.9 + i * 0.55;
    leafShape(ctx, cx + Math.cos(a) * r * 0.85, cy + 2 + Math.sin(a) * r * 0.8, 16, a, '#3d7d2a');
  }
  // Curling tendrils.
  ctx.strokeStyle = '#7cc24e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx + 26, cy - 8, 5, 0, Math.PI * 1.6);
  ctx.stroke();
  if (stage === 2) {
    drawFlower(ctx, cx + 8, cy - 14, '#ffb52e', 1.5);
    drawFlower(ctx, cx - 15, cy - 4, '#ffb52e', 1.2);
    ctx.fillStyle = '#8ed35a';
    ellipse(ctx, cx + 14, cy + 12, 8, 6.5);
  }
  if (stage === 3) {
    for (const [dx, dy, pr] of [[-13, 9, 17], [15, 12, 14]]) {
      const pg = ctx.createRadialGradient(cx + dx - pr * 0.35, cy + dy - pr * 0.45, pr * 0.2, cx + dx, cy + dy, pr * 1.1);
      pg.addColorStop(0, '#ffb35c');
      pg.addColorStop(0.5, crop.ripe);
      pg.addColorStop(1, crop.ripeDark);
      ctx.fillStyle = pg;
      ellipse(ctx, cx + dx, cy + dy, pr, pr * 0.84);
      ctx.strokeStyle = crop.ripeDark;
      ctx.lineWidth = 2;
      for (const rib of [-0.55, 0, 0.55]) {
        ctx.beginPath();
        ctx.ellipse(cx + dx + rib * pr * 0.7, cy + dy, pr * (1 - Math.abs(rib) * 0.75), pr * 0.84, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ellipse(ctx, cx + dx - pr * 0.4, cy + dy - pr * 0.4, pr * 0.28, pr * 0.18);
      ctx.strokeStyle = '#3d7d2a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + dy - pr * 0.84);
      ctx.quadraticCurveTo(cx + dx + 3, cy + dy - pr - 5, cx + dx + 9, cy + dy - pr - 3);
      ctx.stroke();
    }
  }
}

export function drawField(ctx, state) {
  const season = seasonOf(state.day);
  const pal = PALETTES[season];
  const rows = state.fieldRows;
  // Wooden bed frame under the whole field: shadowed base, plank boards with
  // grain and nail heads, corner posts, a lit top edge.
  shadow(ctx, FIELD_X + FIELD_COLS * TILE / 2 + 8, FIELD_Y + rows * TILE + 14, FIELD_COLS * TILE / 2, 14);
  ctx.fillStyle = vgrad(ctx, FIELD_Y - 10, FIELD_Y + rows * TILE + 10, [[0, '#9c7847'], [1, '#6e4f2a']]);
  rr(ctx, FIELD_X - 10, FIELD_Y - 10, FIELD_COLS * TILE + 20, rows * TILE + 20, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,48,22,0.55)';
  ctx.lineWidth = 1.6;
  for (let px = FIELD_X + 30; px < FIELD_X + FIELD_COLS * TILE; px += 62) {
    ctx.beginPath(); ctx.moveTo(px, FIELD_Y - 9); ctx.lineTo(px, FIELD_Y - 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px, FIELD_Y + rows * TILE + 1); ctx.lineTo(px, FIELD_Y + rows * TILE + 9); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,225,180,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(FIELD_X - 6, FIELD_Y - 9);
  ctx.lineTo(FIELD_X + FIELD_COLS * TILE + 6, FIELD_Y - 9);
  ctx.stroke();
  ctx.fillStyle = '#5d3f20';
  for (const [px, py] of [[FIELD_X - 10, FIELD_Y - 10], [FIELD_X + FIELD_COLS * TILE - 2, FIELD_Y - 10],
    [FIELD_X - 10, FIELD_Y + rows * TILE - 2], [FIELD_X + FIELD_COLS * TILE - 2, FIELD_Y + rows * TILE - 2]]) {
    rr(ctx, px, py, 12, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#c9a86a';
    circle(ctx, px + 6, py + 6, 1.8);
    ctx.fillStyle = '#5d3f20';
  }
  ctx.fillStyle = '#75582f';
  rr(ctx, FIELD_X - 3, FIELD_Y - 3, FIELD_COLS * TILE + 6, rows * TILE + 6, 9);
  ctx.fill();
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < FIELD_COLS; col++) {
      const plot = state.field[row * FIELD_COLS + col];
      const x = FIELD_X + col * TILE;
      const y = FIELD_Y + row * TILE;
      const cx = x + TILE / 2, cy = y + TILE / 2;
      if (!plot.tilled) {
        const winter = season === 'Winter';
        const even = (col + row) % 2 === 0;
        ctx.fillStyle = vgrad(ctx, y, y + TILE, winter
          ? (even ? [[0, '#f7fbff'], [1, '#d9e7f2']] : [[0, '#e8f1f8'], [1, '#c9dae9']])
          : season === 'Autumn'
            ? (even ? [[0, '#e3ae4c'], [1, '#c68c30']] : [[0, '#d69c3c'], [1, '#b57d2a']])
            : (even ? [[0, pal.grass], [1, pal.grassDark]] : [[0, pal.grassDark], [1, pal.grass]]));
        rr(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 8);
        ctx.fill();
        speckle(ctx, x + 6, y + 6, TILE - 12, TILE - 12, 14,
          winter ? ['rgba(255,255,255,0.8)', 'rgba(170,200,225,0.5)']
            : season === 'Autumn' ? ['rgba(160,95,30,0.5)', 'rgba(245,200,110,0.5)']
              : ['rgba(40,110,35,0.45)', 'rgba(190,240,150,0.45)'],
          col * 71 + row * 113, 2);
        // Tufts and the odd wildflower.
        ctx.strokeStyle = winter ? '#b9cddd' : pal.grassDark;
        ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
          const tx = x + 10 + hash(col * 31 + row * 17 + i * 7) * (TILE - 20);
          const ty = y + 14 + hash(col * 13 + row * 29 + i * 11) * (TILE - 24);
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx - 2, ty - 7);
          ctx.moveTo(tx + 3, ty);
          ctx.lineTo(tx + 5, ty - 8);
          ctx.stroke();
        }
        if (winter) {
          // Snow mounds and sparkle so an unworked plot is not a blank card.
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ellipse(ctx, cx - 12, cy - 14, 19, 6);
          ellipse(ctx, cx + 16, cy + 18, 15, 5);
          ctx.fillStyle = 'rgba(160,195,230,0.65)';
          ellipse(ctx, cx + 10, cy - 2, 12, 3.6);
          ctx.fillStyle = '#ffffff';
          for (const [dx, dy] of [[-22, 8], [4, -24], [24, 10]]) drawStar(ctx, cx + dx, cy + dy, 3);
        }
        if (!winter && (col * 5 + row * 7) % 6 === 0) {
          drawFlower(ctx, cx - 18, cy + 14, FLOWER_COLORS[(col + row) % FLOWER_COLORS.length], 0.9);
          drawFlower(ctx, cx + 20, cy - 16, FLOWER_COLORS[(col + row + 2) % FLOWER_COLORS.length], 0.8);
        }
        continue;
      }
      // Tilled soil: gradient body, rounded furrow ridges each with a lit
      // crest and a shadowed groove, clods and grit scattered through.
      // Watered plots go darker with a wet sheen along the crests.
      ctx.fillStyle = vgrad(ctx, y, y + TILE, plot.watered
        ? [[0, '#66401f'], [1, '#4a2c14']]
        : [[0, '#96653a'], [1, '#7a4e28']]);
      rr(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 8);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        const fy = y + 13 + i * 17;
        ctx.fillStyle = vgrad(ctx, fy - 6, fy + 6, plot.watered
          ? [[0, '#7d5028'], [0.45, '#5d3a1c'], [1, '#3c2410']]
          : [[0, '#b07c46'], [0.45, '#96653a'], [1, '#6e4423']]);
        rr(ctx, x + 5, fy - 6, TILE - 10, 11, 5.5);
        ctx.fill();
        ctx.strokeStyle = plot.watered ? 'rgba(190,225,255,0.5)' : 'rgba(255,220,170,0.55)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x + 10, fy - 4.5);
        ctx.quadraticCurveTo(cx, fy - 6.5, x + TILE - 10, fy - 4.5);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(40,22,8,0.5)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x + 8, fy + 7);
        ctx.quadraticCurveTo(cx, fy + 8.5, x + TILE - 8, fy + 7);
        ctx.stroke();
      }
      // Soil clods, grit and the odd pebble.
      speckle(ctx, x + 6, y + 6, TILE - 12, TILE - 12, 26,
        plot.watered
          ? ['rgba(30,18,8,0.55)', 'rgba(150,105,60,0.5)', 'rgba(210,190,160,0.45)']
          : ['rgba(90,58,30,0.55)', 'rgba(205,165,110,0.55)', 'rgba(230,210,175,0.5)'],
        col * 131 + row * 197, 2.6);
      // Inner bevel: light from the top-left, shade at the bottom-right.
      ctx.strokeStyle = 'rgba(255,225,180,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + TILE - 6); ctx.lineTo(x + 4, y + 6); ctx.lineTo(x + TILE - 6, y + 4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(35,20,8,0.4)';
      ctx.beginPath();
      ctx.moveTo(x + TILE - 4, y + 6); ctx.lineTo(x + TILE - 4, y + TILE - 6); ctx.lineTo(x + 6, y + TILE - 4);
      ctx.stroke();
      if (plot.watered) {
        ctx.fillStyle = 'rgba(140,205,250,0.55)';
        for (const [dx, dy] of [[-24, -22], [18, -12], [-8, 20], [26, 24]]) {
          ellipse(ctx, cx + dx, cy + dy, 5, 2.6);
        }
      }
      if (season === 'Winter' && !plot.crop) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ellipse(ctx, cx - 14, cy - 20, 20, 6);
        ellipse(ctx, cx + 18, cy + 22, 16, 5);
      }
      if (plot.crop) {
        drawCrop(ctx, plot.crop, plot.stage, cx, cy, state);
        if (plot.stage >= 3) {
          // Ripe glow: a warm halo breathing over the plot and fat sparkles,
          // no hard frame — the crop itself should look ready to pick.
          const tw = 0.5 + 0.5 * Math.sin(state.time * 4 + col + row * 2);
          const halo = ctx.createRadialGradient(cx, cy - 6, 6, cx, cy - 6, TILE * 0.62);
          halo.addColorStop(0, `rgba(255,226,120,${0.20 + tw * 0.14})`);
          halo.addColorStop(0.65, `rgba(255,205,80,${0.08 + tw * 0.06})`);
          halo.addColorStop(1, 'rgba(255,205,80,0)');
          ctx.fillStyle = halo;
          rr(ctx, x + 1, y + 1, TILE - 2, TILE - 2, 9);
          ctx.fill();
          ctx.fillStyle = `rgba(255,244,170,${0.55 + tw * 0.45})`;
          for (const [dx, dy] of [[-27, -26], [27, -24], [0, 28], [-30, 12], [30, 14]]) {
            drawStar(ctx, cx + dx, cy + dy, 5 + tw * 2.6);
          }
        }
      }
    }
  }
}

function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    ctx[i === 0 ? 'moveTo' : 'lineTo'](x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
}

// -------------------------------------------------------------------- animals

function drawChicken(ctx, ch, state) {
  const bob = Math.sin(state.time * 6 + ch.x) * 1.6;
  const peck = Math.sin(state.time * 2.2 + ch.x * 0.1) > 0.82;
  const x = ch.x, y = ch.y + bob;
  shadow(ctx, x, ch.y + 16, 17, 5);
  // Tail feathers.
  ctx.fillStyle = '#e8e0d2';
  for (const a of [-0.7, -0.35, 0]) {
    ctx.save();
    ctx.translate(x - 13 * ch.dir, y - 6);
    ctx.rotate(ch.dir * a - ch.dir * 0.5);
    ellipse(ctx, -7 * ch.dir, 0, 9, 3.6);
    ctx.restore();
  }
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, x, y, 16, 12);
  ctx.fillStyle = '#f0e8da';
  ellipse(ctx, x - 2 * ch.dir, y + 1, 10, 7);
  const hx = x + 13 * ch.dir;
  const hy = peck ? y + 4 : y - 12;
  ctx.fillStyle = '#ffffff';
  circle(ctx, hx, hy, 8);
  // Comb and wattle.
  ctx.fillStyle = '#e23b2e';
  circle(ctx, hx - 3 * ch.dir, hy - 8, 3.4);
  circle(ctx, hx + 1 * ch.dir, hy - 9.5, 3.8);
  circle(ctx, hx + 5 * ch.dir, hy - 7.5, 3.2);
  ellipse(ctx, hx + 5 * ch.dir, hy + 6, 3, 4.5);
  ctx.fillStyle = '#f2a007';
  ctx.beginPath();
  ctx.moveTo(hx + 7 * ch.dir, hy - 2);
  ctx.lineTo(hx + 14 * ch.dir, hy + 0.5);
  ctx.lineTo(hx + 7 * ch.dir, hy + 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1c1c1c';
  circle(ctx, hx + 3 * ch.dir, hy - 2, 1.6);
  ctx.strokeStyle = '#f2a007';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 11); ctx.lineTo(x - 5, y + 17);
  ctx.moveTo(x + 5, y + 11); ctx.lineTo(x + 5, y + 17);
  ctx.stroke();
  if (ch.egg) {
    ctx.fillStyle = '#fff8e0';
    ellipse(ctx, x - 24, y + 10, 6.5, 8.5);
    ctx.strokeStyle = '#d9c48a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x - 24, y + 10, 6.5, 8.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    // A little nest of straw under the egg.
    ctx.strokeStyle = '#e8c95a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x - 24, y + 17, 11, 3.5, 0, 0, Math.PI);
    ctx.stroke();
  }
}

// Biscuit the farm dog, trotting at Pip's heel.
function drawDog(ctx, state) {
  const f = state.farmer;
  const x = f.x - 60 * f.dir;
  const y = f.y + 18 + (f.moving ? Math.abs(Math.sin(state.time * 11)) * -3 : 0);
  shadow(ctx, x, f.y + 30, 24, 6);
  const wag = Math.sin(state.time * 9) * 0.5;
  ctx.strokeStyle = '#c98f4e';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 20 * f.dir, y - 8);
  ctx.quadraticCurveTo(x - 30 * f.dir, y - 18, x - 28 * f.dir + wag * 6, y - 26);
  ctx.stroke();
  ctx.fillStyle = '#d9a05e';
  for (const dx of [-13, 12]) ctx.fillRect(x + dx - 3.5, y + 4, 7, 13);
  ellipse(ctx, x, y - 4, 23, 13);
  ctx.fillStyle = '#f5e6cc';
  ellipse(ctx, x + 4 * f.dir, y + 1, 13, 8);
  circle(ctx, x + 24 * f.dir, y - 14, 11);
  ellipse(ctx, x + 33 * f.dir, y - 9, 7, 5);
  ctx.fillStyle = '#3a2f00';
  circle(ctx, x + 38 * f.dir, y - 11, 2.6);
  circle(ctx, x + 26 * f.dir, y - 17, 1.9);
  // Floppy ear and red collar.
  ctx.fillStyle = '#a96a32';
  ellipse(ctx, x + 17 * f.dir, y - 16, 5, 9);
  ctx.strokeStyle = '#e23b2e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 15 * f.dir, y - 6);
  ctx.lineTo(x + 20 * f.dir, y + 3);
  ctx.stroke();
  ctx.fillStyle = '#ffd94a';
  circle(ctx, x + 19 * f.dir, y + 5, 3);
}

// ---------------------------------------------------------------------- farmer

export function drawToolInHand(ctx, tool, x, y, dir, swing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir * (swing > 0 ? -0.95 * Math.sin(swing * Math.PI) : -0.15));
  ctx.scale(dir, 1);
  if (tool === 'hoe') {
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(17, -28); ctx.stroke();
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath();
    ctx.moveTo(17, -28); ctx.lineTo(32, -21); ctx.lineTo(28, -12); ctx.lineTo(15, -19);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(17, -28); ctx.lineTo(32, -21); ctx.lineTo(29, -17); ctx.lineTo(16, -23);
    ctx.closePath(); ctx.fill();
  } else if (tool === 'water') {
    ctx.fillStyle = '#3f8fc9';
    rr(ctx, -7, -21, 24, 17, 4);
    ctx.fill();
    ctx.fillStyle = '#7cc4f0';
    ellipse(ctx, 5, -21, 10, 3);
    ctx.fillStyle = '#2f6da3';
    ctx.beginPath();
    ctx.moveTo(15, -18); ctx.lineTo(30, -24); ctx.lineTo(32, -18); ctx.lineTo(17, -12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2f6da3';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-7, -19); ctx.quadraticCurveTo(-16, -23, -13, -9); ctx.stroke();
    if (swing > 0) {
      ctx.fillStyle = 'rgba(90,170,230,0.85)';
      for (let i = 0; i < 6; i++) circle(ctx, 32 + i * 5, -14 + (i % 3) * 6, 2.6);
    }
  } else if (tool === 'sickle') {
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, -21); ctx.stroke();
    ctx.strokeStyle = '#c8ccd2';
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(10, -21); ctx.quadraticCurveTo(30, -27, 28, -7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(12, -22); ctx.quadraticCurveTo(28, -26, 27, -10); ctx.stroke();
  } else {
    // Seed pouch with sprouts poking out.
    ctx.fillStyle = '#b98d5a';
    rr(ctx, -5, -19, 22, 19, 6);
    ctx.fill();
    ctx.strokeStyle = '#7a4a28';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-3, -19); ctx.lineTo(6, -26); ctx.lineTo(15, -19); ctx.stroke();
    leafShape(ctx, 3, -24, 10, -2.2, '#7ed957');
    leafShape(ctx, 9, -25, 10, -0.9, '#7ed957');
    ctx.fillStyle = '#e8c95a';
    circle(ctx, 6, -9, 3);
  }
  ctx.restore();
}

export function drawFarmer(ctx, state) {
  const f = state.farmer;
  const bob = f.moving ? Math.abs(Math.sin(state.time * 10)) * 3 : Math.sin(state.time * 2) * 1;
  const x = f.x, y = f.y - bob;
  ctx.save();
  ctx.translate(x, y + 18);
  ctx.scale(1.98, 1.98);
  ctx.translate(-x, -(y + 18));
  shadow(ctx, f.x + 3, f.y + 18, 22, 6.5);
  // Legs in denim overalls with stitched seams and turned-up cuffs, worn
  // leather boots with a toe highlight; one leg steps when walking.
  const step = f.moving ? Math.sin(state.time * 10) * 4 : 0;
  for (const lx of [x - 10 + step * 0.5, x + 2 - step * 0.5]) {
    ctx.fillStyle = vgrad(ctx, y + 2, y + 16, [[0, '#4a7ab0'], [1, '#33587f']]);
    rr(ctx, lx, y + 2, 8.5, 13, 2.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,120,0.75)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 1.6]);
    ctx.beginPath(); ctx.moveTo(lx + 6.8, y + 3); ctx.lineTo(lx + 6.8, y + 13); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#6b93bd';
    ctx.fillRect(lx, y + 12.5, 8.5, 2.8);
  }
  for (const bx of [x - 11 + step * 0.5, x + 1 - step * 0.5]) {
    ctx.fillStyle = vgrad(ctx, y + 14, y + 19.5, [[0, '#7a4e28'], [1, '#4c2f14']]);
    rr(ctx, bx, y + 14, 11.5, 5.5, 2.2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,225,190,0.55)';
    ellipse(ctx, bx + 3.4, y + 15.8, 2.6, 1.1);
    ctx.fillStyle = '#2e1c0a';
    ctx.fillRect(bx, y + 18.6, 11.5, 1.4);
  }
  // Harvest basket on his back.
  ctx.fillStyle = '#b98d5a';
  rr(ctx, x - 19 * f.dir - 7, y - 14, 15, 17, 4);
  ctx.fill();
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 19 * f.dir - 7, y - 8); ctx.lineTo(x - 19 * f.dir + 8, y - 8);
  ctx.moveTo(x - 19 * f.dir - 7, y - 2); ctx.lineTo(x - 19 * f.dir + 8, y - 2);
  ctx.stroke();
  ctx.fillStyle = '#f07f13';
  circle(ctx, x - 19 * f.dir - 2, y - 16, 5);
  ctx.fillStyle = '#e23b2e';
  circle(ctx, x - 19 * f.dir + 4, y - 15, 4.2);
  // Body: red plaid shirt with cloth shading and folds under blue denim
  // overalls — bib pocket, stitched straps, brass buttons.
  ctx.fillStyle = vgrad(ctx, y - 17, y + 4, [[0, '#e8604a'], [0.6, '#d94f3d'], [1, '#b53a2a']]);
  rr(ctx, x - 13, y - 17, 26, 21, 7);
  ctx.fill();
  ctx.save();
  rr(ctx, x - 13, y - 17, 26, 21, 7);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,220,200,0.5)';
  ctx.lineWidth = 1.6;
  for (const dx of [-7, 0, 7]) {
    ctx.beginPath(); ctx.moveTo(x + dx, y - 17); ctx.lineTo(x + dx, y + 4); ctx.stroke();
  }
  for (const dy of [-12, -5, 1]) {
    ctx.beginPath(); ctx.moveTo(x - 13, y + dy); ctx.lineTo(x + 13, y + dy); ctx.stroke();
  }
  const shirtShade = ctx.createLinearGradient(x - 13, 0, x + 13, 0);
  shirtShade.addColorStop(0, 'rgba(255,235,215,0.22)');
  shirtShade.addColorStop(0.75, 'rgba(120,25,15,0)');
  shirtShade.addColorStop(1, 'rgba(120,25,15,0.30)');
  ctx.fillStyle = shirtShade;
  ctx.fillRect(x - 13, y - 17, 26, 21);
  ctx.strokeStyle = 'rgba(130,30,20,0.45)';
  ctx.lineWidth = 1.3;
  for (const fx of [-9.5, 9.5]) {
    ctx.beginPath();
    ctx.moveTo(x + fx, y - 14);
    ctx.quadraticCurveTo(x + fx * 0.8, y - 6, x + fx, y + 2);
    ctx.stroke();
  }
  ctx.restore();
  // Overall bib and straps.
  ctx.fillStyle = vgrad(ctx, y - 15, y + 6, [[0, '#4a7ab0'], [1, '#33587f']]);
  ctx.fillRect(x - 10, y - 5, 20, 11);
  ctx.fillRect(x - 10, y - 15, 5, 11);
  ctx.fillRect(x + 5, y - 15, 5, 11);
  ctx.strokeStyle = 'rgba(255,200,120,0.8)';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 1.6]);
  ctx.strokeRect(x - 8.6, y - 3.6, 17.2, 8.2);
  ctx.beginPath();
  ctx.moveTo(x - 7.5, y - 15); ctx.lineTo(x - 7.5, y - 5);
  ctx.moveTo(x + 7.5, y - 15); ctx.lineTo(x + 7.5, y - 5);
  ctx.stroke();
  ctx.setLineDash([]);
  // Bib pocket.
  ctx.fillStyle = 'rgba(30,55,85,0.55)';
  rr(ctx, x - 4.5, y - 2.5, 9, 6.5, 1.6);
  ctx.fill();
  ctx.fillStyle = '#ffd94a';
  circle(ctx, x - 7.5, y - 6, 1.9);
  circle(ctx, x + 7.5, y - 6, 1.9);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  circle(ctx, x - 8.1, y - 6.6, 0.7);
  circle(ctx, x + 6.9, y - 6.6, 0.7);
  // Arms: rolled plaid sleeves with a shaded underside, skin forearms and
  // hands; the back arm swings, the front arm holds the tool.
  ctx.lineCap = 'round';
  const arm = (sx, sy, ex, ey) => {
    ctx.strokeStyle = '#b53a2a';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(sx, sy + 1.2); ctx.lineTo((sx + ex) / 2, (sy + ey) / 2 + 1.2); ctx.stroke();
    ctx.strokeStyle = '#e8604a';
    ctx.lineWidth = 7.4;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo((sx + ex) / 2, (sy + ey) / 2); ctx.stroke();
    ctx.strokeStyle = '#f2c89b';
    ctx.lineWidth = 5.6;
    ctx.beginPath(); ctx.moveTo((sx + ex) / 2, (sy + ey) / 2); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,200,0.6)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(sx - 1, sy - 2); ctx.lineTo((sx + ex) / 2 - 1, (sy + ey) / 2 - 2); ctx.stroke();
  };
  arm(x - 12 * f.dir, y - 11, x - 17 * f.dir, y - 1 + step * 0.4);
  ctx.fillStyle = '#f2c89b';
  circle(ctx, x - 17 * f.dir, y - 1 + step * 0.4, 3.9);
  arm(x + 12 * f.dir, y - 11, x + 16 * f.dir, y - 5);
  circle(ctx, x + 16 * f.dir, y - 5, 4.1);
  ctx.fillStyle = 'rgba(190,130,85,0.55)';
  circle(ctx, x + 17.4 * f.dir, y - 3.6, 1.7);
  // Head: skin gradient, ears, brown hair under the hat, brows, nose,
  // rosy cheeks and a smile; the straw hat casts a soft shadow over the brow.
  ctx.fillStyle = '#eebd8d';
  circle(ctx, x - 10.6, y - 24.5, 2.7);
  circle(ctx, x + 10.6, y - 24.5, 2.7);
  const skin = ctx.createRadialGradient(x - 3.5, y - 29, 2.5, x, y - 25, 12);
  skin.addColorStop(0, '#fbe0bc');
  skin.addColorStop(0.6, '#f2c89b');
  skin.addColorStop(1, '#e0a878');
  ctx.fillStyle = skin;
  circle(ctx, x, y - 25, 11);
  // Hair peeking out at the sides and fringe.
  ctx.fillStyle = '#6e4423';
  ellipse(ctx, x - 9.6, y - 28.5, 2.6, 4.6);
  ellipse(ctx, x + 9.6, y - 28.5, 2.6, 4.6);
  ctx.beginPath();
  ctx.arc(x, y - 27.5, 10.4, Math.PI * 1.12, Math.PI * 1.88);
  ctx.quadraticCurveTo(x, y - 33.5, x - 9.8, y - 30.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(240,140,120,0.6)';
  ellipse(ctx, x - 6.8 + f.dir, y - 20, 3.1, 2.2);
  ellipse(ctx, x + 6.8 + f.dir, y - 20, 3.1, 2.2);
  // Brows, eyes with highlights, nose.
  ctx.strokeStyle = '#6e4423';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  for (const ex of [-3.8, 3.8]) {
    ctx.beginPath();
    ctx.moveTo(x + ex - 1.9 + f.dir * 1.6, y - 29.2);
    ctx.quadraticCurveTo(x + ex + f.dir * 1.6, y - 30.1, x + ex + 1.9 + f.dir * 1.6, y - 29.2);
    ctx.stroke();
  }
  ctx.fillStyle = '#2a1c10';
  ellipse(ctx, x - 3.8 + f.dir * 1.6, y - 26.2, 1.45, 1.85);
  ellipse(ctx, x + 3.8 + f.dir * 1.6, y - 26.2, 1.45, 1.85);
  ctx.fillStyle = '#ffffff';
  circle(ctx, x - 4.3 + f.dir * 1.6, y - 27, 0.55);
  circle(ctx, x + 3.3 + f.dir * 1.6, y - 27, 0.55);
  ctx.strokeStyle = 'rgba(180,115,70,0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + f.dir * 1.7, y - 24.6);
  ctx.quadraticCurveTo(x + f.dir * 2.6, y - 22.6, x + f.dir * 1.5, y - 22);
  ctx.stroke();
  ctx.strokeStyle = '#9c5a34';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(x + f.dir * 1.6, y - 21.6, 3.7, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();
  // Hat shadow across the forehead, then the woven straw hat itself.
  ctx.fillStyle = 'rgba(150,95,55,0.30)';
  ctx.beginPath();
  ctx.ellipse(x, y - 31.5, 10.6, 4.4, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = vgrad(ctx, y - 38.5, y - 27.5, [[0, '#f2d878'], [1, '#d9ae3e']]);
  ellipse(ctx, x, y - 33, 19.5, 5.8);
  ctx.strokeStyle = 'rgba(160,120,40,0.55)';
  ctx.lineWidth = 1;
  for (const rr2 of [15.5, 12]) {
    ctx.beginPath();
    ctx.ellipse(x, y - 33, rr2, rr2 * 0.3, 0, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.fillStyle = vgrad(ctx, y - 43.5, y - 32.5, [[0, '#f2d878'], [1, '#cfa232']]);
  ctx.beginPath();
  ctx.arc(x, y - 33, 10.2, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,120,40,0.5)';
  for (const hx of [-6, -2, 2, 6]) {
    ctx.beginPath();
    ctx.moveTo(x + hx, y - 33);
    ctx.quadraticCurveTo(x + hx * 0.8, y - 38.5, x + hx * 0.45, y - 42.4);
    ctx.stroke();
  }
  ctx.fillStyle = vgrad(ctx, y - 36, y - 32.4, [[0, '#d96a4a'], [1, '#b34a2e']]);
  ctx.fillRect(x - 10.2, y - 36, 20.4, 3.6);
  ctx.fillStyle = '#8a5a33';
  circle(ctx, x + 10.4, y - 34.2, 1.6);
  drawToolInHand(ctx, state.selectedTool, x + 16 * f.dir, y - 5, f.dir, f.swing);
  ctx.restore();
}

// ---------------------------------------------------------------------- world

export function drawWorld(ctx, state) {
  const season = seasonOf(state.day);
  drawSky(ctx, state);
  // Back row: windmill, barn, house, trees behind the buildings.
  drawPine(ctx, 668, 210, 1.05, season);
  drawWindmill(ctx, state);
  drawBarn(ctx, state);
  drawFarmhouse(ctx, state);
  drawStonePath(ctx);
  drawFlowerBeds(ctx, season);
  drawCratesAndBarrels(ctx, season);
  // Field and its fence, scarecrow watching over the top corner.
  drawFence(ctx, state);
  drawField(ctx, state);
  drawScarecrow(ctx, FIELD_X + 36, FIELD_Y + 70, season);
  // Yard life.
  drawPen(ctx, state);
  drawWell(ctx, 976, 392, season);
  drawPond(ctx, 1112, 500, season, state);
  drawWheelbarrow(ctx, 430, 548, season);
  drawTree(ctx, 64, 520, 1.12, season);
  drawBlossomTree(ctx, 578, 542, 0.92, season);
  drawPine(ctx, 1252, 356, 0.85, season);
  // Signpost at the field gate.
  ctx.fillStyle = '#7a4a28';
  ctx.fillRect(668, 506, 6, 48);
  ctx.fillStyle = '#a9804f';
  rr(ctx, 644, 504, 62, 17, 4);
  ctx.fill();
  ctx.fillStyle = '#fff8e0';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MARKET →', 675, 516);
  rr(ctx, 640, 524, 58, 17, 4);
  ctx.fillStyle = '#a9804f';
  ctx.fill();
  ctx.fillStyle = '#fff8e0';
  ctx.fillText('← FIELD', 669, 536);
  for (const ch of state.chickens) drawChicken(ctx, ch, state);
  drawDog(ctx, state);
  drawFarmer(ctx, state);
  if (state.festival) {
    drawBunting(ctx, state);
    // Hero title for the festival cover: a wooden ribbon sign hung across
    // the sky, big carved letters, subtitle underneath.
    const tx = 738, ty = 102;
    ctx.strokeStyle = 'rgba(90,60,30,0.8)';
    ctx.lineWidth = 2.4;
    for (const sx of [-228, 228]) {
      ctx.beginPath();
      ctx.moveTo(tx + sx, ty - 40);
      ctx.lineTo(tx + sx * 1.14, 56);
      ctx.stroke();
    }
    shadow(ctx, tx, ty + 46, 242, 12);
    ctx.fillStyle = vgrad(ctx, ty - 42, ty + 42, [[0, '#a9743f'], [0.5, '#8a5a33'], [1, '#6e4423']]);
    rr(ctx, tx - 252, ty - 42, 504, 84, 14);
    ctx.fill();
    ctx.strokeStyle = '#54371a';
    ctx.lineWidth = 3;
    rr(ctx, tx - 252, ty - 42, 504, 84, 14);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,225,170,0.55)';
    ctx.lineWidth = 1.6;
    rr(ctx, tx - 244, ty - 35, 488, 70, 10);
    ctx.stroke();
    for (const nx of [-232, 232]) {
      ctx.fillStyle = '#e8c87a';
      circle(ctx, tx + nx, ty, 4.4);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      circle(ctx, tx + nx - 1.4, ty - 1.6, 1.5);
    }
    ctx.textAlign = 'center';
    ctx.font = '900 45px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(60,35,10,0.85)';
    ctx.fillText('SUNPATCH FARM', tx + 2, ty + 5);
    const titleGrad = ctx.createLinearGradient(0, ty - 34, 0, ty + 4);
    titleGrad.addColorStop(0, '#fff6cf');
    titleGrad.addColorStop(0.55, '#ffe066');
    titleGrad.addColorStop(1, '#f5a623');
    ctx.fillStyle = titleGrad;
    ctx.fillText('SUNPATCH FARM', tx, ty + 2);
    ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fff3cf';
    ctx.fillText('~ Harvest Festival ~', tx, ty + 30);
    // Confetti drifting over the whole farm and a warm glow behind the sign.
    const signGlow = ctx.createRadialGradient(tx, ty, 40, tx, ty, 340);
    signGlow.addColorStop(0, 'rgba(255,205,110,0.35)');
    signGlow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = signGlow;
    ctx.fillRect(tx - 340, 56, 680, 300);
    for (let i = 0; i < 130; i++) {
      const cxp = hash(i * 3.7 + 11) * VIEW_W;
      const fall = (hash(i * 7.9) * 560 + state.time * (14 + hash(i) * 22)) % 560;
      const cyp = 62 + fall;
      const rot = hash(i * 5.3) * Math.PI + state.time * (0.6 + hash(i * 2.1));
      ctx.save();
      ctx.translate(cxp + Math.sin(state.time * 1.4 + i) * 7, cyp);
      ctx.rotate(rot);
      ctx.fillStyle = FLOWER_COLORS[i % FLOWER_COLORS.length];
      ctx.globalAlpha = 0.88;
      ctx.fillRect(-4.5, -2.2, 9, 4.4);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  // Painterly finish: sunlight falling from the upper right, a gentle warm
  // grade, softened corners, and tall foreground grass for depth of field.
  const sunwash = ctx.createRadialGradient(760, 70, 60, 760, 70, 980);
  sunwash.addColorStop(0, season === 'Winter' ? 'rgba(255,246,220,0.13)' : 'rgba(255,240,190,0.17)');
  sunwash.addColorStop(0.6, 'rgba(255,240,190,0.04)');
  sunwash.addColorStop(1, 'rgba(90,60,30,0.10)');
  ctx.fillStyle = sunwash;
  ctx.fillRect(0, 56, VIEW_W, 544);
  // Golden-hour grade: warm overlay lifts saturation and ties the palette
  // together; the festival gets a deeper sunset wash.
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = state.festival ? 'rgba(255,150,60,0.34)' : 'rgba(255,170,80,0.20)';
  ctx.fillRect(0, 56, VIEW_W, 544);
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = 'rgba(255,120,40,0.35)';
  ctx.fillRect(0, 56, VIEW_W, 544);
  ctx.restore();
  const vig = ctx.createRadialGradient(640, 340, 380, 640, 340, 840);
  vig.addColorStop(0, 'rgba(40,30,15,0)');
  vig.addColorStop(1, 'rgba(40,26,10,0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 56, VIEW_W, 544);
  // Foreground framing: big soft leaves and sunflowers in the bottom
  // corners, slightly out of focus, so the farm sits inside a picture.
  const cornerLeaf = (x, y, s, flip, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip * s, s);
    ctx.fillStyle = color;
    for (const [ang, len] of [[-0.5, 92], [-0.15, 118], [0.25, 96], [0.6, 74]]) {
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.45, -len * 0.30, len, 0);
      ctx.quadraticCurveTo(len * 0.45, len * 0.22, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };
  const leafTone = season === 'Winter' ? 'rgba(120,160,150,0.85)'
    : season === 'Autumn' ? 'rgba(150,90,35,0.88)' : 'rgba(38,105,42,0.88)';
  cornerLeaf(-14, 612, 1.15, 1, leafTone);
  cornerLeaf(1294, 612, 1.15, -1, leafTone);
  cornerLeaf(-30, 560, 0.8, 1, leafTone);
  cornerLeaf(1310, 560, 0.8, -1, leafTone);
  if (season !== 'Winter') {
    drawSunflower(ctx, 34, 596, 1.5, season);
    drawSunflower(ctx, 1246, 596, 1.5, season);
    drawSunflower(ctx, 86, 606, 1.05, season);
    drawSunflower(ctx, 1194, 606, 1.05, season);
  }
  if (season !== 'Winter') {
    for (let i = 0; i < 90; i++) {
      const gx = hash(i * 9.3 + 2) * 1280;
      const gh = 14 + hash(i * 4.7) * 22;
      const sway = Math.sin(state.time * 1.3 + i) * 2.5;
      ctx.strokeStyle = season === 'Autumn'
        ? (i % 2 ? 'rgba(180,120,40,0.75)' : 'rgba(140,90,30,0.75)')
        : (i % 2 ? 'rgba(45,120,40,0.8)' : 'rgba(70,155,55,0.8)');
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx, 602);
      ctx.quadraticCurveTo(gx + sway, 602 - gh * 0.6, gx + sway * 1.8 + (hash(i) - 0.5) * 8, 602 - gh);
      ctx.stroke();
    }
  }
  // Particles: dust puffs, sparkles, floating +1 texts.
  for (const p of state.parts) {
    if (p.kind === 'puff') {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.color;
      circle(ctx, p.x, p.y, p.r);
      ctx.globalAlpha = 1;
    } else if (p.kind === 'star') {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = '#ffe066';
      drawStar(ctx, p.x, p.y, p.r);
      ctx.globalAlpha = 1;
    } else if (p.kind === 'float') {
      ctx.globalAlpha = Math.max(0, 1 - p.t / 1.1);
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = p.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 3;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillText(p.text, p.x, p.y);
      ctx.globalAlpha = 1;
    }
  }
  // Day banner.
  if (state.banner && state.bannerT < 2.2) {
    const a = state.bannerT < 0.25 ? state.bannerT / 0.25 : state.bannerT > 1.8 ? Math.max(0, (2.2 - state.bannerT) / 0.4) : 1;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(30,50,30,0.85)';
    rr(ctx, VIEW_W / 2 - 260, 250, 520, 92, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.title, VIEW_W / 2, 292);
    ctx.fillStyle = '#fff';
    ctx.font = '18px sans-serif';
    ctx.fillText(state.banner.sub, VIEW_W / 2, 322);
    ctx.globalAlpha = 1;
  }
}
