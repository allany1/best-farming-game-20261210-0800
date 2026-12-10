// Sunpatch Farm — world rendering. Everything on the farm is drawn with plain
// canvas shapes: the sky and hills, the farmhouse, the tilled field, every
// growth stage of every crop, the hens and Pip the farmer with his tools.

import { CROPS } from './crops.js';
import {
  FIELD_X, FIELD_Y, FIELD_COLS, TILE, VIEW_W, VIEW_H,
  seasonOf, seasonDay, plotCenter,
} from './state.js';

const PALETTES = {
  Spring: { sky: ['#7ecdf5', '#dff6e8'], grass: '#79c94f', grassDark: '#5da83c', hill: '#8fd07a', field: '#8a5a33' },
  Summer: { sky: ['#5fb8f2', '#cfeeff'], grass: '#54b45e', grassDark: '#3f9448', hill: '#6fbf62', field: '#7a4a28' },
  Autumn: { sky: ['#f7c489', '#ffedd0'], grass: '#d9a441', grassDark: '#b9822f', hill: '#e0aa52', field: '#6e4423' },
  Winter: { sky: ['#a9c6ee', '#eef4ff'], grass: '#cfe3d0', grassDark: '#a9c4ab', hill: '#dcead9', field: '#5d3f2a' },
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

export function drawSky(ctx, state) {
  const pal = PALETTES[seasonOf(state.day)];
  const g = ctx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, pal.sky[0]);
  g.addColorStop(1, pal.sky[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, 600);

  // Sun with rays, top right.
  const sx = 1120, sy = 74;
  ctx.fillStyle = '#ffd94a';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + state.time * 0.05;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * 34, sy + Math.sin(a) * 34);
    ctx.lineTo(sx + Math.cos(a) * 50, sy + Math.sin(a) * 50);
    ctx.lineTo(sx + Math.cos(a + 0.25) * 36, sy + Math.sin(a + 0.25) * 36);
    ctx.closePath();
    ctx.fill();
  }
  circle(ctx, sx, sy, 30);
  ctx.fillStyle = '#fff3b0';
  circle(ctx, sx - 8, sy - 8, 16);

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (const c of state.clouds) {
    const x = ((c.x + state.time * c.v) % 1400) - 100;
    ellipse(ctx, x, c.y, 44 * c.s, 16 * c.s);
    ellipse(ctx, x + 30 * c.s, c.y + 4, 34 * c.s, 13 * c.s);
    ellipse(ctx, x - 32 * c.s, c.y + 5, 30 * c.s, 12 * c.s);
  }

  // Birds.
  ctx.strokeStyle = '#3a5a78';
  ctx.lineWidth = 2;
  for (const b of state.birds) {
    const x = ((b.x + state.time * b.v) % 1400) - 60;
    const y = b.y + Math.sin(state.time * 1.4 + b.ph) * 6;
    ctx.beginPath();
    ctx.moveTo(x - 9, y);
    ctx.quadraticCurveTo(x - 3, y - 6, x, y);
    ctx.quadraticCurveTo(x + 3, y - 6, x + 9, y);
    ctx.stroke();
  }

  // Rolling hills.
  ctx.fillStyle = pal.hill;
  ctx.beginPath();
  ctx.moveTo(0, 600);
  ctx.quadraticCurveTo(320, 470, 640, 585);
  ctx.quadraticCurveTo(960, 690, 1280, 560);
  ctx.lineTo(1280, 600);
  ctx.lineTo(0, 600);
  ctx.closePath();
  ctx.fill();

  // Grass ground.
  ctx.fillStyle = pal.grass;
  ctx.fillRect(0, 596, VIEW_W, 124);
  ctx.fillStyle = pal.grassDark;
  for (let i = 0; i < 46; i++) {
    const x = (i * 97 + 31) % 1280;
    const y = 606 + ((i * 53) % 104);
    ctx.fillRect(x, y, 3, 7);
    ctx.fillRect(x + 4, y + 1, 3, 6);
  }

  // Rain streaks on rainy days.
  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(120,170,220,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 40; i++) {
      const x = (i * 173 + state.time * 160) % 1300 - 10;
      const y = (i * 97 + state.time * 420) % 620;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 16);
      ctx.stroke();
    }
  }

  // In winter the whole valley sits under a soft blanket of snow.
  if (seasonOf(state.day) === 'Winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(0, 596, VIEW_W, 10);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 70; i++) {
      const x = (i * 173 + Math.sin(state.time * 0.7 + i) * 22 + state.time * 9) % 1300 - 10;
      const y = (i * 89 + state.time * 34) % 640;
      circle(ctx, x, y, 2 + (i % 3));
    }
  }
}

function drawFarmhouse(ctx, state) {
  const x = 838, y = 118;
  // Walls.
  ctx.fillStyle = '#f7e8c8';
  rr(ctx, x, y + 62, 220, 130, 6);
  ctx.fill();
  ctx.strokeStyle = '#b98d5a';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Roof.
  ctx.fillStyle = '#c65b3c';
  ctx.beginPath();
  ctx.moveTo(x - 16, y + 70);
  ctx.lineTo(x + 110, y - 6);
  ctx.lineTo(x + 236, y + 70);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8f3a22';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (seasonOf(state.day) === 'Winter') {
    // Snow piled along both roof slopes and on the chimney top.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 66);
    ctx.lineTo(x + 110, y + 2);
    ctx.lineTo(x + 230, y + 66);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 166, y - 2, 28, 7);
  }
  // Chimney + smoke.
  ctx.fillStyle = '#9a7a5a';
  ctx.fillRect(x + 168, y + 2, 24, 44);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  const puffY = y - 14 - ((state.time * 12) % 40);
  ellipse(ctx, x + 180, puffY, 10, 7);
  ellipse(ctx, x + 186, puffY - 12, 13, 8);
  // Door.
  ctx.fillStyle = '#7a4a28';
  rr(ctx, x + 92, y + 118, 38, 74, 6);
  ctx.fill();
  circle(ctx, x + 122, y + 158, 3);
  ctx.fillStyle = '#ffd94a';
  // Windows with warm light.
  for (const wx of [x + 22, x + 168]) {
    ctx.fillStyle = '#7a4a28';
    rr(ctx, wx, y + 92, 36, 34, 4);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(wx + 4, y + 96, 28, 26);
    ctx.strokeStyle = '#7a4a28';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx + 18, y + 96); ctx.lineTo(wx + 18, y + 122);
    ctx.moveTo(wx + 4, y + 109); ctx.lineTo(wx + 32, y + 109);
    ctx.stroke();
  }
  // Flower boxes under the windows.
  ctx.fillStyle = '#e26a8a';
  for (const wx of [x + 26, x + 172]) {
    circle(ctx, wx + 4, y + 130, 4);
    circle(ctx, wx + 14, y + 132, 4);
    circle(ctx, wx + 24, y + 130, 4);
  }
  ctx.fillStyle = '#5da83c';
  ctx.fillRect(x + 20, y + 128, 40, 5);
  ctx.fillRect(x + 166, y + 128, 40, 5);
  // Sign.
  ctx.fillStyle = '#fff8e0';
  rr(ctx, x + 58, y + 196, 104, 22, 8);
  ctx.fill();
  ctx.fillStyle = '#7a4a28';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUNPATCH FARM', x + 110, y + 211);
}

function drawTree(ctx, x, y, s, season) {
  ctx.fillStyle = '#6e4423';
  ctx.fillRect(x - 6 * s, y, 12 * s, 34 * s);
  const leaf = season === 'Autumn' ? '#e08a2e' : season === 'Winter' ? '#cfe3d0' : '#4c9a2e';
  ctx.fillStyle = leaf;
  circle(ctx, x, y - 18 * s, 34 * s);
  circle(ctx, x - 24 * s, y - 2 * s, 22 * s);
  circle(ctx, x + 24 * s, y - 2 * s, 22 * s);
  if (season !== 'Winter') {
    ctx.fillStyle = '#e23b2e';
    for (const [dx, dy] of [[-14, -26], [10, -34], [22, -10], [-26, -6]]) {
      circle(ctx, x + dx * s, y + dy * s, 4.5 * s);
    }
  }
}

function drawPine(ctx, x, y, s, season) {
  ctx.fillStyle = '#5d3a1e';
  ctx.fillRect(x - 5 * s, y, 10 * s, 30 * s);
  const green = season === 'Winter' ? '#3f7d5a' : '#2e7d46';
  ctx.fillStyle = green;
  for (let i = 0; i < 3; i++) {
    const w = (46 - i * 11) * s;
    const top = y - (14 + i * 20) * s;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, top + 26 * s);
    ctx.lineTo(x, top);
    ctx.lineTo(x + w / 2, top + 26 * s);
    ctx.closePath();
    ctx.fill();
  }
  if (season === 'Winter') {
    // Snow resting on the branches.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 3; i++) {
      const w = (46 - i * 11) * s;
      const top = y - (14 + i * 20) * s;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.22, top + 11 * s);
      ctx.lineTo(x, top);
      ctx.lineTo(x + w * 0.22, top + 11 * s);
      ctx.closePath();
      ctx.fill();
    }
  } else if (season === 'Autumn') {
    ctx.fillStyle = '#e8b93b';
    for (const [dx, dy] of [[-12, -30], [10, -48], [4, -18]]) circle(ctx, x + dx * s, y + dy * s, 3 * s);
  }
}

function drawBlossomTree(ctx, x, y, s, season) {
  ctx.fillStyle = '#6e4423';
  ctx.fillRect(x - 6 * s, y, 12 * s, 34 * s);
  const canopy = season === 'Spring' ? '#f2a7c3' : season === 'Autumn' ? '#e08a2e' : season === 'Winter' ? '#e6efe4' : '#57ab3e';
  ctx.fillStyle = canopy;
  circle(ctx, x, y - 18 * s, 34 * s);
  circle(ctx, x - 24 * s, y - 2 * s, 22 * s);
  circle(ctx, x + 24 * s, y - 2 * s, 22 * s);
  const dot = season === 'Spring' ? '#fff0f5' : season === 'Summer' ? '#e23b2e' : season === 'Autumn' ? '#ffd94a' : '#ffffff';
  ctx.fillStyle = dot;
  for (const [dx, dy] of [[-16, -28], [8, -36], [24, -12], [-28, -8], [0, -14]]) {
    circle(ctx, x + dx * s, y + dy * s, 4 * s);
  }
}

// A worn stone path from the farmhouse door down through the yard to the
// field gate, with a spur to the well: flat grey stones, slightly jittered.
function drawStonePath(ctx) {
  const stones = [];
  for (let i = 0; i < 7; i++) stones.push([948 + Math.sin(i * 2.3) * 7, 348 + i * 24]);
  for (let i = 0; i < 6; i++) stones.push([932 - i * 30, 492 + Math.sin(i * 1.7) * 6]);
  for (let i = 0; i < 4; i++) stones.push([990 + i * 44, 358 + Math.cos(i * 2.1) * 5]);
  for (const [x, y] of stones) {
    ctx.fillStyle = '#b9b3a4';
    ellipse(ctx, x, y, 17, 8);
    ctx.fillStyle = '#cfc9ba';
    ellipse(ctx, x - 2, y - 2, 12, 5);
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

// Flower beds: along the farmhouse front, around the well and pond, and in a
// drift at the yard's edge — the farm should look tended, not just planted.
function drawFlowerBeds(ctx, season) {
  if (season === 'Winter') {
    // Only holly-red berries brave the snow.
    ctx.fillStyle = '#c22f2f';
    for (const [x, y] of [[856, 350], [1050, 350], [1150, 452], [796, 470]]) {
      circle(ctx, x, y, 3.5);
      circle(ctx, x + 8, y + 3, 3);
    }
    return;
  }
  let k = 0;
  const bed = (x0, x1, y, step) => {
    for (let x = x0; x <= x1; x += step) {
      drawFlower(ctx, x, y + Math.sin(k * 3.7) * 3, FLOWER_COLORS[k % FLOWER_COLORS.length], 0.9 + (k % 3) * 0.15);
      k++;
    }
  };
  bed(850, 922, 350, 24);
  bed(982, 1062, 350, 24);
  bed(1108, 1212, 452, 26);
  bed(1052, 1120, 596, 24);
  bed(782, 800, 470, 18);
  bed(70, 160, 592, 30);
}

// Festival bunting: two swags of pennant flags, one over the field gate and
// one across the farmhouse front, strung when the Harvest Festival is on.
function drawBunting(ctx, state) {
  const swag = (x0, y0, x1, y1, sag) => {
    ctx.strokeStyle = 'rgba(90,60,30,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag, x1, y1);
    ctx.stroke();
    const n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / 34);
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
  swag(52, 96, 772, 96, 30);
  swag(826, 138, 1078, 138, 24);
  swag(1080, 250, 1246, 300, 18);
}

function drawWell(ctx, x, y, season) {
  ctx.fillStyle = '#8a8f96';
  rr(ctx, x - 26, y - 8, 52, 40, 6);
  ctx.fill();
  ctx.fillStyle = '#6e747c';
  ctx.fillRect(x - 26, y + 22, 52, 10);
  ctx.fillStyle = '#7a4a28';
  ctx.fillRect(x - 30, y - 34, 6, 34);
  ctx.fillRect(x + 24, y - 34, 6, 34);
  ctx.fillStyle = '#c65b3c';
  ctx.beginPath();
  ctx.moveTo(x - 36, y - 30);
  ctx.lineTo(x, y - 52);
  ctx.lineTo(x + 36, y - 30);
  ctx.closePath();
  ctx.fill();
  if (season === 'Winter') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 32, y - 33);
    ctx.lineTo(x, y - 53);
    ctx.lineTo(x + 32, y - 33);
    ctx.stroke();
  }
  ctx.fillStyle = '#3f6d8e';
  ellipse(ctx, x, y - 4, 18, 6);
}

function drawPond(ctx, x, y, season) {
  if (season === 'Winter') {
    // Frozen over: pale ice with crack lines, reeds gone brown.
    ctx.fillStyle = '#cfe8f7';
    ellipse(ctx, x, y, 78, 30);
    ctx.fillStyle = '#eaf7ff';
    ellipse(ctx, x - 12, y - 4, 52, 18);
    ctx.strokeStyle = 'rgba(120,160,190,0.7)';
    ctx.lineWidth = 1.5;
    for (const [x0, y0, x1, y1, x2, y2] of [[-50, 4, -20, 0, 6, 8], [10, -12, 28, -2, 52, 2], [-8, 12, 14, 8, 34, 14]]) {
      ctx.beginPath();
      ctx.moveTo(x + x0, y + y0);
      ctx.lineTo(x + x1, y + y1);
      ctx.lineTo(x + x2, y + y2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#a9804f';
    ctx.lineWidth = 3;
    for (const [rx, ry, h] of [[x - 70, y - 8, 20], [x + 66, y - 10, 22]]) {
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + 3, ry - h);
      ctx.stroke();
    }
    return;
  }
  ctx.fillStyle = '#5fb2e8';
  ellipse(ctx, x, y, 78, 30);
  ctx.fillStyle = '#7cc4f0';
  ellipse(ctx, x - 12, y - 4, 52, 18);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 40, y + 6);
  ctx.quadraticCurveTo(x - 10, y + 2, x + 20, y + 8);
  ctx.stroke();
  // Reeds.
  ctx.strokeStyle = '#3f8f2f';
  ctx.lineWidth = 3;
  for (const [rx, ry, h] of [[x - 70, y - 8, 22], [x - 62, y - 12, 28], [x + 66, y - 10, 24]]) {
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + 3, ry - h);
    ctx.stroke();
  }
}

function drawFence(ctx, state) {
  ctx.strokeStyle = '#a9804f';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const top = FIELD_Y - 16;
  const bottom = FIELD_Y + state.fieldRows * TILE + 12;
  const left = FIELD_X - 16;
  const right = FIELD_X + FIELD_COLS * TILE + 16;
  for (const y of [top + 4, top + 18]) {
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
  }
  for (const y of [bottom - 18, bottom - 4]) {
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
  }
  for (let x = left; x <= right; x += 84) {
    ctx.beginPath(); ctx.moveTo(x, top - 6); ctx.lineTo(x, top + 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, bottom - 26); ctx.lineTo(x, bottom + 6); ctx.stroke();
  }
  if (seasonOf(state.day) === 'Winter') {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(left, top + 2); ctx.lineTo(right, top + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(left, bottom - 20); ctx.lineTo(right, bottom - 20); ctx.stroke();
  }
}

// Crops are drawn a touch larger than the tile grid suggests, scaled up from
// the soil line, so each growth stage reads at a glance even in a thumbnail.
function drawCrop(ctx, cropId, stage, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy + 14);
  ctx.scale(1.24, 1.24);
  ctx.translate(-cx, -(cy + 14));
  drawCropArt(ctx, cropId, stage, cx, cy);
  ctx.restore();
}

function drawCropArt(ctx, cropId, stage, cx, cy) {
  const crop = CROPS[cropId];
  const s = TILE / 84;
  if (stage === 0) {
    // Fresh sprouts.
    ctx.strokeStyle = crop.sprout;
    ctx.lineWidth = 3;
    for (const dx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + 12);
      ctx.quadraticCurveTo(cx + dx - 3, cy + 2, cx + dx, cy - 6);
      ctx.quadraticCurveTo(cx + dx + 3, cy + 2, cx + dx, cy + 12);
      ctx.stroke();
    }
    return;
  }
  if (cropId === 'wheat') {
    const h = stage === 1 ? 16 : stage === 2 ? 30 : 40;
    for (const dx of [-16, -5, 6, 16]) {
      const lean = (dx % 7) - 3;
      ctx.strokeStyle = stage === 3 ? crop.ripeDark : crop.leaf;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + 14);
      ctx.lineTo(cx + dx + lean, cy + 14 - h);
      ctx.stroke();
      if (stage === 3) {
        ctx.fillStyle = crop.ripe;
        ellipse(ctx, cx + dx + lean, cy + 14 - h - 4, 4, 9);
      }
    }
    return;
  }
  if (cropId === 'tomato') {
    ctx.fillStyle = crop.leaf;
    const r = stage === 1 ? 12 : stage === 2 ? 20 : 26;
    circle(ctx, cx, cy + 2, r);
    circle(ctx, cx - 14, cy + 8, r * 0.7);
    circle(ctx, cx + 14, cy + 8, r * 0.7);
    if (stage === 2) {
      ctx.fillStyle = '#ffd94a';
      for (const [dx, dy] of [[-10, -8], [8, -12], [0, 4]]) circle(ctx, cx + dx, cy + dy, 3.5);
    }
    if (stage === 3) {
      ctx.fillStyle = crop.ripe;
      for (const [dx, dy] of [[-12, -6], [10, -10], [2, 6], [-2, -14]]) circle(ctx, cx + dx, cy + dy, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      circle(ctx, cx - 14, cy - 8, 2);
    }
    return;
  }
  if (cropId === 'corn') {
    const h = stage === 1 ? 18 : stage === 2 ? 34 : 48;
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 14);
    ctx.lineTo(cx, cy + 14 - h);
    ctx.stroke();
    ctx.fillStyle = crop.leaf;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + 14 - h * 0.55);
      ctx.quadraticCurveTo(cx + side * 20, cy - h * 0.3, cx + side * 26, cy + 4);
      ctx.quadraticCurveTo(cx + side * 10, cy + 2, cx, cy + 14 - h * 0.4);
      ctx.closePath();
      ctx.fill();
    }
    if (stage === 3) {
      ctx.fillStyle = crop.ripe;
      rr(ctx, cx - 14, cy - 16, 10, 22, 5);
      ctx.fill();
      rr(ctx, cx + 4, cy - 10, 10, 22, 5);
      ctx.fill();
      ctx.fillStyle = crop.leaf;
      ctx.fillRect(cx - 16, cy - 18, 14, 6);
      ctx.fillRect(cx + 2, cy - 12, 14, 6);
    }
    return;
  }
  // Pumpkin.
  ctx.fillStyle = crop.leaf;
  const r = stage === 1 ? 12 : stage === 2 ? 20 : 24;
  circle(ctx, cx, cy + 4, r);
  circle(ctx, cx - 16, cy + 10, r * 0.65);
  circle(ctx, cx + 16, cy + 10, r * 0.65);
  if (stage === 2) {
    ctx.fillStyle = '#ffd94a';
    circle(ctx, cx + 6, cy - 8, 5);
    circle(ctx, cx - 12, cy - 2, 4);
  }
  if (stage === 3) {
    ctx.fillStyle = crop.ripe;
    ellipse(ctx, cx - 10, cy + 8, 15, 12);
    ellipse(ctx, cx + 12, cy + 10, 12, 10);
    ctx.strokeStyle = crop.ripeDark;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - 10, cy - 2); ctx.lineTo(cx - 10, cy + 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 12, cy + 2); ctx.lineTo(cx + 12, cy + 18); ctx.stroke();
    ctx.strokeStyle = crop.leaf;
    ctx.beginPath(); ctx.moveTo(cx - 10, cy - 4); ctx.quadraticCurveTo(cx - 6, cy - 14, cx + 2, cy - 12); ctx.stroke();
  }
}

export function drawField(ctx, state) {
  const rows = state.fieldRows;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < FIELD_COLS; col++) {
      const plot = state.field[row * FIELD_COLS + col];
      const x = FIELD_X + col * TILE;
      const y = FIELD_Y + row * TILE;
      const cx = x + TILE / 2, cy = y + TILE / 2;
      if (!plot.tilled) {
        // Unworked plot: green grass most of the year, snow-covered in winter.
        const winter = seasonOf(state.day) === 'Winter';
        ctx.fillStyle = winter
          ? ((col + row) % 2 === 0 ? '#e2eee0' : '#d4e4d2')
          : ((col + row) % 2 === 0 ? '#69bd45' : '#5fb43d');
        rr(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 8);
        ctx.fill();
        ctx.strokeStyle = winter ? '#a9bd9f' : '#4c9a2e';
        ctx.lineWidth = 2;
        for (const [dx, dy] of [[-18, -10], [14, 12], [20, -14]]) {
          ctx.beginPath();
          ctx.moveTo(x + TILE / 2 + dx, y + TILE / 2 + dy);
          ctx.lineTo(x + TILE / 2 + dx + 2, y + TILE / 2 + dy - 7);
          ctx.stroke();
        }
        if (!winter && (col * 7 + row * 3) % 11 === 0) {
          ctx.fillStyle = '#ff8fb0';
          circle(ctx, cx + 18, cy - 16, 4);
          circle(ctx, cx + 24, cy - 10, 3);
        }
        if (!winter && (col * 5 + row * 7) % 9 === 0) {
          drawFlower(ctx, cx - 20, cy + 14, FLOWER_COLORS[(col + row) % FLOWER_COLORS.length], 0.8);
        }
        continue;
      }
      // Tilled soil, darker when watered.
      ctx.fillStyle = plot.watered ? '#5d3a1e' : '#8a5a33';
      rr(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 8);
      ctx.fill();
      ctx.strokeStyle = plot.watered ? '#4a2c15' : '#6e4423';
      ctx.lineWidth = 2;
      for (let fy = y + 18; fy < y + TILE - 8; fy += 14) {
        ctx.beginPath();
        ctx.moveTo(x + 10, fy);
        ctx.lineTo(x + TILE - 10, fy);
        ctx.stroke();
      }
      if (plot.watered) {
        ctx.fillStyle = 'rgba(120,190,240,0.5)';
        circle(ctx, x + 16, y + 16, 3);
        circle(ctx, x + TILE - 18, y + 22, 2.5);
      }
      if (plot.crop) {
        drawCrop(ctx, plot.crop, plot.stage, cx, cy);
        if (plot.stage >= 3) {
          // Ripe glow + sparkles.
          ctx.strokeStyle = 'rgba(255,224,102,0.9)';
          ctx.lineWidth = 3;
          rr(ctx, x + 4, y + 4, TILE - 8, TILE - 8, 10);
          ctx.stroke();
          const tw = 0.5 + 0.5 * Math.sin(state.time * 4 + col + row * 2);
          ctx.fillStyle = `rgba(255,240,150,${0.5 + tw * 0.5})`;
          for (const [dx, dy] of [[-24, -22], [24, -20], [0, 22]]) {
            drawStar(ctx, cx + dx, cy + dy, 4 + tw * 2);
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

function drawChicken(ctx, ch, state) {
  const bob = Math.sin(state.time * 6 + ch.x) * 1.5;
  const x = ch.x, y = ch.y + bob;
  ctx.fillStyle = '#fff';
  ellipse(ctx, x, y, 13, 10);
  circle(ctx, x + 10 * ch.dir, y - 10, 7);
  ctx.fillStyle = '#e23b2e';
  ctx.beginPath();
  ctx.moveTo(x + 8 * ch.dir, y - 17);
  ctx.lineTo(x + 12 * ch.dir, y - 13);
  ctx.lineTo(x + 8 * ch.dir, y - 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2a007';
  ctx.beginPath();
  ctx.moveTo(x + 16 * ch.dir, y - 11);
  ctx.lineTo(x + 21 * ch.dir, y - 9);
  ctx.lineTo(x + 16 * ch.dir, y - 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1c1c1c';
  circle(ctx, x + 11 * ch.dir, y - 11, 1.4);
  ctx.strokeStyle = '#f2a007';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 4, y + 9);
  ctx.lineTo(x - 4, y + 14);
  ctx.moveTo(x + 4, y + 9);
  ctx.lineTo(x + 4, y + 14);
  ctx.stroke();
  if (ch.egg) {
    ctx.fillStyle = '#fff8e0';
    ellipse(ctx, x - 20, y + 8, 6, 8);
    ctx.strokeStyle = '#d9c48a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x - 20, y + 8, 6, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawToolInHand(ctx, tool, x, y, dir, swing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir * (swing > 0 ? -0.9 * Math.sin(swing * Math.PI) : -0.15));
  ctx.scale(dir, 1);
  if (tool === 'hoe') {
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, -26); ctx.stroke();
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath(); ctx.moveTo(16, -26); ctx.lineTo(30, -20); ctx.lineTo(26, -12); ctx.lineTo(14, -18); ctx.closePath(); ctx.fill();
  } else if (tool === 'water') {
    ctx.fillStyle = '#3f8fc9';
    rr(ctx, -6, -20, 22, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#2f6da3';
    ctx.fillRect(14, -16, 14, 5);
    ctx.beginPath(); ctx.moveTo(-6, -18); ctx.quadraticCurveTo(-14, -22, -12, -10); ctx.stroke();
    ctx.strokeStyle = '#2f6da3';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-6, -18); ctx.quadraticCurveTo(-14, -22, -12, -10); ctx.stroke();
    if (swing > 0) {
      ctx.fillStyle = 'rgba(90,170,230,0.8)';
      for (let i = 0; i < 5; i++) circle(ctx, 26 + i * 5, -6 + (i % 2) * 5, 2.5);
    }
  } else if (tool === 'sickle') {
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, -20); ctx.stroke();
    ctx.strokeStyle = '#c8ccd2';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(10, -20); ctx.quadraticCurveTo(28, -26, 26, -8); ctx.stroke();
  } else {
    // Seed pouch.
    ctx.fillStyle = '#b98d5a';
    rr(ctx, -4, -18, 20, 18, 6);
    ctx.fill();
    ctx.strokeStyle = '#7a4a28';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-2, -18); ctx.lineTo(4, -24); ctx.lineTo(10, -18); ctx.stroke();
    ctx.fillStyle = '#7ed957';
    circle(ctx, 2, -22, 2.5);
    circle(ctx, 8, -24, 2.5);
  }
  ctx.restore();
}

export function drawFarmer(ctx, state) {
  const f = state.farmer;
  const bob = f.moving ? Math.abs(Math.sin(state.time * 10)) * 3 : Math.sin(state.time * 2) * 1;
  const x = f.x, y = f.y - bob;
  ctx.save();
  ctx.translate(x, y + 16);
  ctx.scale(1.52, 1.52);
  ctx.translate(-x, -(y + 16));
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ellipse(ctx, f.x, f.y + 16, 20, 6);
  // Legs.
  ctx.fillStyle = '#3a5a78';
  ctx.fillRect(x - 9, y + 2, 7, 14);
  ctx.fillRect(x + 2, y + 2, 7, 14);
  ctx.fillStyle = '#5d3a1e';
  ctx.fillRect(x - 10, y + 14, 9, 4);
  ctx.fillRect(x + 1, y + 14, 9, 4);
  // Body: red shirt, blue overalls.
  ctx.fillStyle = '#d94f3d';
  rr(ctx, x - 12, y - 16, 24, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#3a6ea8';
  ctx.fillRect(x - 9, y - 4, 18, 10);
  // Arms.
  ctx.fillStyle = '#d94f3d';
  circle(ctx, x - 13, y - 8, 5);
  circle(ctx, x + 13, y - 8, 5);
  // Head.
  ctx.fillStyle = '#f2c89b';
  circle(ctx, x, y - 24, 10);
  ctx.fillStyle = '#1c1c1c';
  circle(ctx, x - 3.5 + f.dir * 1.5, y - 25, 1.5);
  circle(ctx, x + 3.5 + f.dir * 1.5, y - 25, 1.5);
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x + f.dir * 1.5, y - 20, 3.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Straw hat.
  ctx.fillStyle = '#e8c95a';
  ellipse(ctx, x, y - 31, 17, 5);
  ctx.fillStyle = '#d9b23a';
  ctx.beginPath();
  ctx.arc(x, y - 31, 9, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c65b3c';
  ctx.fillRect(x - 9, y - 33, 18, 3);
  // Tool in the front hand.
  drawToolInHand(ctx, state.selectedTool, x + 14 * f.dir, y - 6, f.dir, f.swing);
  ctx.restore();
}

export function drawWorld(ctx, state) {
  const season = seasonOf(state.day);
  drawSky(ctx, state);
  drawTree(ctx, 60, 560, 1.15, season);
  drawPine(ctx, 1240, 300, 1.0, season);
  drawBlossomTree(ctx, 790, 560, 0.85, season);
  drawPine(ctx, 798, 452, 0.7, season);
  drawFarmhouse(ctx, state);
  drawStonePath(ctx);
  drawFlowerBeds(ctx, season);
  drawWell(ctx, 1180, 480, season);
  drawPond(ctx, 1140, 562, season);
  drawFence(ctx, state);
  drawField(ctx, state);
  // Chickens roam the yard right of the field.
  for (const ch of state.chickens) drawChicken(ctx, ch, state);
  drawFarmer(ctx, state);
  if (state.festival) drawBunting(ctx, state);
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
    ctx.fillStyle = 'rgba(30,50,30,0.82)';
    rr(ctx, VIEW_W / 2 - 260, 250, 520, 92, 14);
    ctx.fill();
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
