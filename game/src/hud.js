// Sunpatch Farm — heads-up display: the top bar (day, season, coins, goal),
// the bottom toolbar (tools, seeds, harvest, buttons), the market overlay,
// the first-visit help card and toast messages. Hit areas are exported so
// input.js can route clicks to exactly what the player sees.

import { CROPS, CROP_ORDER, SHOP_ITEMS, EGG_SELL, GOAL_COINS } from './crops.js';
import { TOOLS, seasonOf, seasonDay, harvestCount, questName } from './state.js';

export const BAR_TOP_H = 56;
export const BAR_BOT_Y = 600;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function vgrad(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

// A raised panel slot: gradient face, lit top edge, shaded bottom edge.
function slotFace(ctx, s, selected) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, s.x, s.y + 2.5, s.w, s.h, 9);
  ctx.fill();
  ctx.fillStyle = selected
    ? vgrad(ctx, s.y, s.y + s.h, [[0, '#fff0a0'], [0.55, '#ffe066'], [1, '#e8b93b']])
    : vgrad(ctx, s.y, s.y + s.h, [[0, 'rgba(255,255,255,0.22)'], [0.5, 'rgba(255,255,255,0.13)'], [1, 'rgba(0,0,0,0.16)']]);
  rr(ctx, s.x, s.y, s.w, s.h, 9);
  ctx.fill();
  ctx.strokeStyle = selected ? '#fff8d0' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = selected ? 2.2 : 1.4;
  rr(ctx, s.x + 0.7, s.y + 0.7, s.w - 1.4, s.h - 1.4, 8.5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(s.x + 9, s.y + 1.6);
  ctx.lineTo(s.x + s.w - 9, s.y + 1.6);
  ctx.stroke();
}

function coinIcon(ctx, x, y, r = 10) {
  const cg = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  cg.addColorStop(0, '#fff3b0');
  cg.addColorStop(0.55, '#f2c531');
  cg.addColorStop(1, '#c9931f');
  ctx.fillStyle = cg;
  circle(ctx, x, y, r);
  ctx.strokeStyle = '#c9931f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#8a6d10';
  ctx.font = `bold ${Math.round(r * 1.1)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('C', x, y + 1);
  ctx.textBaseline = 'alphabetic';
}

export function toolSlots() {
  return TOOLS.map((t, i) => ({ id: t.id, x: 16 + i * 76, y: 624, w: 68, h: 64 }));
}

export function seedSlots() {
  return CROP_ORDER.map((id, i) => ({ id, x: 340 + i * 76, y: 624, w: 68, h: 64 }));
}

export function harvestSlots() {
  const slots = CROP_ORDER.map((id, i) => ({ id, x: 664 + i * 62, y: 624, w: 56, h: 64 }));
  slots.push({ id: 'eggs', x: 664 + 4 * 62, y: 624, w: 56, h: 64 });
  return slots;
}

export function buttons() {
  return [
    { id: 'sleep', label: 'SLEEP', sub: 'key N', x: 984, y: 624, w: 88, h: 64 },
    { id: 'sell', label: 'SELL ALL', sub: 'harvest', x: 1078, y: 624, w: 88, h: 64 },
    { id: 'shop', label: 'MARKET', sub: 'key B', x: 1172, y: 624, w: 92, h: 64 },
  ];
}

export function shopRects(state) {
  const panel = { x: 318, y: 100, w: 644, h: 484 };
  const items = SHOP_ITEMS.map((item, i) => {
    const y = panel.y + 72 + i * 66;
    return { item, x: panel.x + 18, y, w: panel.w - 36, h: 58, buy: { x: panel.x + panel.w - 146, y: y + 11, w: 118, h: 38 } };
  });
  const close = { x: panel.x + panel.w - 44, y: panel.y + 12, w: 30, h: 30 };
  return { panel, items, close };
}

// A recognisable miniature of each crop, not just a coloured blob: wheat
// ears, a tomato on the vine, a corn cob, a ribbed pumpkin.
function drawCropChip(ctx, cropId, x, y, r = 13) {
  const crop = CROPS[cropId];
  const s = r / 13;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (cropId === 'wheat') {
    for (const dx of [-7, 0, 7]) {
      ctx.strokeStyle = crop.ripeDark;
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(dx, 12); ctx.lineTo(dx, -4); ctx.stroke();
      ctx.fillStyle = crop.ripe;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath(); ctx.ellipse(dx - 2.6, -5 - k * 4.4, 2.8, 4.2, -0.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(dx + 2.6, -7 - k * 4.4, 2.8, 4.2, 0.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (cropId === 'tomato') {
    ctx.fillStyle = crop.leaf;
    circle(ctx, -6, 4, 8);
    circle(ctx, 7, 5, 7);
    circle(ctx, 0, -3, 8.5);
    ctx.fillStyle = crop.ripe;
    circle(ctx, -4, 1, 6.5);
    circle(ctx, 7, -6, 5.5);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    circle(ctx, -6.5, -1.5, 1.9);
    circle(ctx, 5, -8.5, 1.6);
    ctx.fillStyle = '#3f8f2f';
    ctx.beginPath();
    ctx.moveTo(-4, -6); ctx.lineTo(-1, -11); ctx.lineTo(1, -6); ctx.lineTo(4, -10); ctx.lineTo(4, -4); ctx.lineTo(-4, -4);
    ctx.closePath(); ctx.fill();
  } else if (cropId === 'corn') {
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.moveTo(-3, 13); ctx.quadraticCurveTo(-15, 4, -13, -8); ctx.quadraticCurveTo(-5, 2, -2, 8);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(3, 13); ctx.quadraticCurveTo(15, 4, 13, -8); ctx.quadraticCurveTo(5, 2, 2, 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = crop.ripe;
    rr(ctx, -6, -14, 12, 26, 6);
    ctx.fill();
    ctx.fillStyle = crop.ripeDark;
    for (let ky = -9; ky <= 8; ky += 4.5) {
      for (const kx of [-3, 0, 3]) circle(ctx, kx, ky, 1.3);
    }
  } else {
    ctx.fillStyle = crop.leaf;
    circle(ctx, 0, -6, 8);
    circle(ctx, -9, 0, 6);
    ctx.fillStyle = crop.ripe;
    ctx.beginPath(); ctx.ellipse(1, 5, 12.5, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = crop.ripeDark;
    ctx.lineWidth = 1.8;
    for (const rib of [-0.5, 0, 0.5]) {
      ctx.beginPath();
      ctx.ellipse(1 + rib * 7, 5, 12.5 * (1 - Math.abs(rib) * 0.7), 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#3d7d2a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(1, -4); ctx.quadraticCurveTo(4, -10, 9, -9); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(-4, 0, 3.6, 2.2, -0.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function countBadge(ctx, x, y, n) {
  const label = `x${n}`;
  ctx.font = 'bold 12px sans-serif';
  const w = Math.max(26, ctx.measureText(label).width + 12);
  ctx.fillStyle = n > 0
    ? vgrad(ctx, y, y + 17, [[0, '#ffe98a'], [0.55, '#f2c531'], [1, '#d9a41f']])
    : 'rgba(255,255,255,0.35)';
  rr(ctx, x - w, y, w, 17, 8.5);
  ctx.fill();
  ctx.strokeStyle = n > 0 ? 'rgba(150,105,15,0.8)' : 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1.2;
  rr(ctx, x - w + 0.6, y + 0.6, w - 1.2, 15.8, 8);
  ctx.stroke();
  ctx.fillStyle = '#3a2f00';
  ctx.textAlign = 'center';
  ctx.fillText(label, x - w / 2, y + 13);
}

function drawToolIcon(ctx, toolId, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (toolId === 'hoe') {
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-8, 12); ctx.lineTo(8, -12); ctx.stroke();
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath(); ctx.moveTo(8, -12); ctx.lineTo(20, -6); ctx.lineTo(16, 2); ctx.lineTo(6, -4); ctx.closePath(); ctx.fill();
  } else if (toolId === 'seed') {
    ctx.fillStyle = '#b98d5a';
    rr(ctx, -10, -8, 20, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#7ed957';
    circle(ctx, -3, -12, 3);
    circle(ctx, 4, -13, 3);
  } else if (toolId === 'water') {
    ctx.fillStyle = '#3f8fc9';
    rr(ctx, -11, -6, 22, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#2f6da3';
    ctx.fillRect(10, -3, 12, 4);
    ctx.fillStyle = '#7cc4f0';
    circle(ctx, 24, 0, 2.5);
    circle(ctx, 28, 3, 2);
  } else {
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(2, -8); ctx.stroke();
    ctx.strokeStyle = '#c8ccd2';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(2, -8); ctx.quadraticCurveTo(18, -14, 16, 2); ctx.stroke();
  }
  ctx.restore();
}

function seasonIcon(ctx, season, x, y) {
  if (season === 'Spring') {
    ctx.fillStyle = '#ff8fb0';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      circle(ctx, x + Math.cos(a) * 6, y + Math.sin(a) * 6, 4.6);
    }
    ctx.fillStyle = '#fff3b0';
    circle(ctx, x, y, 3.4);
  } else if (season === 'Summer') {
    ctx.strokeStyle = '#ffd94a';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8);
      ctx.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd94a';
    circle(ctx, x, y, 7);
  } else if (season === 'Autumn') {
    ctx.fillStyle = '#e08a2e';
    ctx.beginPath();
    ctx.ellipse(x, y, 6, 10, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a96a24';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 4, y + 7); ctx.lineTo(x + 5, y - 8); ctx.stroke();
  } else {
    ctx.strokeStyle = '#cfe8ff';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(a) * 10, y - Math.sin(a) * 10);
      ctx.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    circle(ctx, x, y, 2.6);
  }
}

function weatherIcon(ctx, weather, x, y) {
  if (weather === 'sunny') {
    seasonIcon(ctx, 'Summer', x, y);
    return;
  }
  ctx.fillStyle = weather === 'rain' ? '#9aa8b8' : '#e8eef4';
  ctx.beginPath(); ctx.ellipse(x, y, 13, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  circle(ctx, x - 6, y - 3, 7);
  circle(ctx, x + 5, y - 4, 8);
  if (weather === 'rain') {
    ctx.strokeStyle = '#7cc4f0';
    ctx.lineWidth = 2.4;
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath(); ctx.moveTo(x + dx, y + 8); ctx.lineTo(x + dx - 3, y + 15); ctx.stroke();
    }
  }
}

export function drawTopBar(ctx, state) {
  ctx.fillStyle = vgrad(ctx, 0, BAR_TOP_H, [[0, 'rgba(38,78,38,0.97)'], [0.7, 'rgba(24,54,26,0.97)'], [1, 'rgba(16,40,18,0.97)']]);
  ctx.fillRect(0, 0, 1280, BAR_TOP_H);
  ctx.fillStyle = '#c9a83a';
  ctx.fillRect(0, BAR_TOP_H - 2.5, 1280, 2.5);
  ctx.fillStyle = 'rgba(255,240,190,0.35)';
  ctx.fillRect(0, BAR_TOP_H - 4, 1280, 1.2);
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SUNPATCH FARM', 20, 35);
  // Day + season + weather, centred in a pill with icons.
  const season = seasonOf(state.day);
  const weatherWord = state.weather === 'rain' ? 'RAINY' : state.weather === 'cloudy' ? 'CLOUDY' : 'SUNNY';
  const label = `DAY ${state.day}  ·  ${season.toUpperCase()} (day ${seasonDay(state.day)} of 8)  ·  ${weatherWord}`;
  ctx.font = 'bold 18px sans-serif';
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  rr(ctx, 640 - tw / 2 - 52, 9, tw + 104, 38, 19);
  ctx.fill();
  seasonIcon(ctx, season, 640 - tw / 2 - 28, 28);
  weatherIcon(ctx, state.weather, 640 + tw / 2 + 28, 28);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(label, 640, 35);
  // Coins + goal, right.
  coinIcon(ctx, 880, 28, 11);
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${state.coins}`, 898, 35);
  ctx.fillStyle = '#fff';
  ctx.font = '15px sans-serif';
  ctx.fillText('GOAL', 970, 33);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, 1020, 20, 130, 14, 7);
  ctx.fill();
  ctx.fillStyle = state.goalDone ? '#7ed957' : '#ffe066';
  const gw = Math.min(1, state.earned / GOAL_COINS) * 130;
  if (gw > 0) { rr(ctx, 1020, 20, gw, 14, 7); ctx.fill(); }
  ctx.fillStyle = '#fff';
  ctx.font = '13px sans-serif';
  ctx.fillText(`${Math.min(state.earned, GOAL_COINS)}/${GOAL_COINS}`, 1158, 33);
}

export function drawBottomBar(ctx, state) {
  ctx.fillStyle = vgrad(ctx, BAR_BOT_Y, 720, [[0, 'rgba(34,70,34,0.96)'], [0.35, 'rgba(24,54,26,0.96)'], [1, 'rgba(14,36,16,0.97)']]);
  ctx.fillRect(0, BAR_BOT_Y, 1280, 120);
  ctx.fillStyle = '#c9a83a';
  ctx.fillRect(0, BAR_BOT_Y, 1280, 2.5);
  ctx.fillStyle = 'rgba(255,240,190,0.35)';
  ctx.fillRect(0, BAR_BOT_Y + 2.5, 1280, 1.2);
  ctx.fillStyle = '#cfe8c0';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TOOLS', 18, 616);
  ctx.fillText('SEEDS  (click or press Q)', 342, 616);
  ctx.fillText('HARVEST', 666, 616);
  ctx.fillText('FARM', 986, 616);

  // Tool slots.
  for (const s of toolSlots()) {
    const tool = TOOLS.find((t) => t.id === s.id);
    const sel = state.selectedTool === s.id;
    slotFace(ctx, s, sel);
    drawToolIcon(ctx, s.id, s.x + 34, s.y + 26);
    ctx.fillStyle = sel ? '#3a2f00' : '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tool.name, s.x + 34, s.y + 52);
    ctx.fillStyle = '#ffe066';
    ctx.font = '11px sans-serif';
    ctx.fillText(tool.key, s.x + 60, s.y + 14);
  }

  // Seed slots.
  for (const s of seedSlots()) {
    const crop = CROPS[s.id];
    const sel = state.selectedTool === 'seed' && state.selectedCrop === s.id;
    slotFace(ctx, s, sel);
    drawCropChip(ctx, s.id, s.x + 34, s.y + 27, 15);
    ctx.fillStyle = sel ? '#3a2f00' : '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(crop.name, s.x + 34, s.y + 55);
    countBadge(ctx, s.x + s.w - 3, s.y + 3, state.seeds[s.id]);
  }

  // Harvest slots.
  for (const s of harvestSlots()) {
    slotFace(ctx, s, false);
    if (s.id === 'eggs') {
      ctx.fillStyle = '#fff8e0';
      ctx.beginPath();
      ctx.ellipse(s.x + 28, s.y + 24, 7, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Eggs', s.x + 28, s.y + 55);
      countBadge(ctx, s.x + s.w - 3, s.y + 3, state.eggs);
    } else {
      const crop = CROPS[s.id];
      drawCropChip(ctx, s.id, s.x + 28, s.y + 27, 14);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(crop.name, s.x + 28, s.y + 55);
      countBadge(ctx, s.x + s.w - 3, s.y + 3, state.harvest[s.id]);
    }
  }

  // Buttons.
  for (const b of buttons()) {
    const hover = b.id === 'shop' && state.shopOpen;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    rr(ctx, b.x, b.y + 3, b.w, b.h, 10);
    ctx.fill();
    ctx.fillStyle = hover
      ? vgrad(ctx, b.y, b.y + b.h, [[0, '#fff0a0'], [0.55, '#ffe066'], [1, '#e0aa28']])
      : vgrad(ctx, b.y, b.y + b.h, [[0, '#6cbf4a'], [0.5, '#4c9a2e'], [1, '#35701f']]);
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.strokeStyle = hover ? '#fff8d0' : 'rgba(220,255,200,0.7)';
    ctx.lineWidth = 2;
    rr(ctx, b.x + 0.8, b.y + 0.8, b.w - 1.6, b.h - 1.6, 9.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(b.x + 11, b.y + 2.2);
    ctx.lineTo(b.x + b.w - 11, b.y + 2.2);
    ctx.stroke();
    ctx.fillStyle = hover ? '#3a2f00' : '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 30);
    ctx.font = '11px sans-serif';
    ctx.fillStyle = hover ? '#3a2f00' : '#d9f2c8';
    ctx.fillText(b.sub, b.x + b.w / 2, b.y + 50);
  }
}

function drawShop(ctx, state) {
  const { panel, items, close } = shopRects(state);
  ctx.fillStyle = 'rgba(10,25,12,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, panel.x + 5, panel.y + 8, panel.w, panel.h, 14);
  ctx.fill();
  ctx.fillStyle = vgrad(ctx, panel.y, panel.y + panel.h, [[0, '#fffbe8'], [0.6, '#fdf0cd'], [1, '#f3dfae']]);
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 3;
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 14);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(201,168,58,0.8)';
  ctx.lineWidth = 1.6;
  rr(ctx, panel.x + 5, panel.y + 5, panel.w - 10, panel.h - 10, 11);
  ctx.stroke();
  // Wooden header band with the shop name and a coin purse pill.
  ctx.fillStyle = vgrad(ctx, panel.y + 8, panel.y + 60, [[0, '#a9743f'], [0.55, '#8a5a33'], [1, '#6e4423']]);
  rr(ctx, panel.x + 8, panel.y + 8, panel.w - 16, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 25px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MARKET — Sunnypatch Store', panel.x + 24, panel.y + 42);
  ctx.fillStyle = '#fff8e0';
  rr(ctx, panel.x + panel.w - 196, panel.y + 17, 138, 34, 17);
  ctx.fill();
  coinIcon(ctx, panel.x + panel.w - 182, panel.y + 34, 10);
  ctx.fillStyle = '#3a2f00';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left'; // coinIcon leaves textAlign centred
  ctx.fillText(`${state.coins} coins`, panel.x + panel.w - 166, panel.y + 40);
  // Market-stall dressing: a striped canvas awning scalloped over the panel
  // top, paper lanterns swinging at the corners, produce crates at the feet
  // of the stall — the shop reads as a place, not a dialog box.
  const awY = panel.y - 30, awH = 44, awX = panel.x - 18, awW = panel.w + 36;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, awX + 4, awY + awH - 4, awW, 12, 6);
  ctx.fill();
  const stripes = 14, sw = awW / stripes;
  for (let i = 0; i < stripes; i++) {
    const sx = awX + i * sw;
    ctx.fillStyle = i % 2 ? '#fdf3d8' : '#d94f3d';
    ctx.beginPath();
    ctx.moveTo(sx + 6, awY);
    ctx.lineTo(sx + sw - 6, awY);
    ctx.lineTo(sx + sw, awY + awH - 8);
    ctx.arc(sx + sw / 2, awY + awH - 8, sw / 2, 0, Math.PI);
    ctx.lineTo(sx, awY + awH - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = i % 2 ? 'rgba(190,150,90,0.35)' : 'rgba(130,30,20,0.35)';
    ctx.fillRect(sx + sw - 5, awY + 4, 4, awH - 14);
  }
  ctx.strokeStyle = 'rgba(110,60,30,0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(awX + 4, awY + 1);
  ctx.lineTo(awX + awW - 4, awY + 1);
  ctx.stroke();
  for (const [lx, lc] of [[awX + 26, '#f5a623'], [awX + awW - 26, '#e8604a']]) {
    ctx.strokeStyle = 'rgba(80,50,25,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, awY + awH - 6);
    ctx.lineTo(lx, awY + awH + 12);
    ctx.stroke();
    const glow = ctx.createRadialGradient(lx, awY + awH + 26, 3, lx, awY + awH + 26, 30);
    glow.addColorStop(0, 'rgba(255,214,120,0.55)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    circle(ctx, lx, awY + awH + 26, 30);
    ctx.fillStyle = lc;
    ctx.beginPath();
    ctx.ellipse(lx, awY + awH + 26, 13, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,60,25,0.55)';
    ctx.lineWidth = 1.3;
    for (const rib of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.ellipse(lx, awY + awH + 26, Math.abs(rib) + 2.5, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(lx - 5, awY + awH + 9, 10, 4);
    ctx.fillRect(lx - 5, awY + awH + 39, 10, 4);
  }
  for (const [cx0, flip] of [[panel.x - 64, 1], [panel.x + panel.w + 8, -1]]) {
    const cy0 = panel.y + panel.h - 58;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx0 + 28, cy0 + 58, 34, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = vgrad(ctx, cy0, cy0 + 56, [[0, '#b98d5a'], [1, '#8a6a42']]);
    rr(ctx, cx0, cy0, 56, 56, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,0.7)';
    ctx.lineWidth = 2;
    for (const py of [cy0 + 14, cy0 + 28, cy0 + 42]) {
      ctx.beginPath(); ctx.moveTo(cx0 + 3, py); ctx.lineTo(cx0 + 53, py); ctx.stroke();
    }
    ctx.strokeRect(cx0 + 2, cy0 + 2, 52, 52);
    // Produce heaped in the crate: pumpkins one side, apples the other.
    if (flip > 0) {
      for (const [px, py, pr] of [[16, -4, 13], [38, -6, 15], [27, -16, 12]]) {
        ctx.fillStyle = '#f07f13';
        circle(ctx, cx0 + px, cy0 + py, pr);
        ctx.strokeStyle = 'rgba(170,80,10,0.6)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(cx0 + px, cy0 + py, pr * 0.45, pr, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#4c7a2e';
        ctx.fillRect(cx0 + px - 2, cy0 + py - pr - 4, 4, 6);
      }
    } else {
      for (const [px, py] of [[14, -3], [30, -8], [44, -3], [22, -14], [38, -15]]) {
        ctx.fillStyle = '#e23b2e';
        circle(ctx, cx0 + px, cy0 + py, 9);
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        circle(ctx, cx0 + px - 3, cy0 + py - 3, 2.4);
        ctx.strokeStyle = '#6e4423';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx0 + px, cy0 + py - 8);
        ctx.lineTo(cx0 + px + 2, cy0 + py - 13);
        ctx.stroke();
      }
    }
  }

  for (const r of items) {
    const it = r.item;
    ctx.fillStyle = 'rgba(140,100,50,0.30)';
    rr(ctx, r.x, r.y + 2.5, r.w, r.h, 8);
    ctx.fill();
    ctx.fillStyle = vgrad(ctx, r.y, r.y + r.h, [[0, '#faf0d4'], [1, '#eedcae']]);
    rr(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,130,70,0.55)';
    ctx.lineWidth = 1.4;
    rr(ctx, r.x + 0.7, r.y + 0.7, r.w - 1.4, r.h - 1.4, 7.5);
    ctx.stroke();
    if (it.kind === 'seed') {
      const crop = CROPS[it.crop];
      drawCropChip(ctx, crop.id, r.x + 30, r.y + 29, 17);
      ctx.fillStyle = '#3a2f00';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${crop.name} seeds`, r.x + 58, r.y + 26);
      ctx.fillStyle = '#7a4a28';
      ctx.font = '13px sans-serif';
      ctx.fillText(`${crop.blurb}  Sells for ${crop.sellPrice}.`, r.x + 58, r.y + 46);
      ctx.fillStyle = '#3a2f00';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`own x${state.seeds[crop.id]}`, r.x + 408, r.y + 35);
      drawBuyButton(ctx, r.buy, `${crop.seedPrice} coins`, state.coins >= crop.seedPrice);
    } else if (it.kind === 'expand') {
      // Mini field icon: three tilled rows and a plus.
      ctx.fillStyle = '#8a5a33';
      rr(ctx, r.x + 12, r.y + 12, 36, 34, 4);
      ctx.fill();
      ctx.strokeStyle = '#6e4423';
      ctx.lineWidth = 2.5;
      for (const fy of [r.y + 21, r.y + 29, r.y + 37]) {
        ctx.beginPath(); ctx.moveTo(r.x + 16, fy); ctx.lineTo(r.x + 44, fy); ctx.stroke();
      }
      ctx.fillStyle = '#4c9a2e';
      circle(ctx, r.x + 48, r.y + 14, 10);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+', r.x + 48, r.y + 19);
      ctx.fillStyle = '#3a2f00';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(it.name, r.x + 68, r.y + 26);
      ctx.fillStyle = '#7a4a28';
      ctx.font = '13px sans-serif';
      ctx.fillText(state.expanded ? 'Already bought — enjoy the extra row!' : it.blurb, r.x + 68, r.y + 46);
      drawBuyButton(ctx, r.buy, `${it.price} coins`, !state.expanded && state.coins >= it.price);
    } else {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(r.x + 24, r.y + 34, 15, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      circle(ctx, r.x + 36, r.y + 24, 7.5);
      ctx.fillStyle = '#e23b2e';
      circle(ctx, r.x + 33, r.y + 16, 3.2);
      circle(ctx, r.x + 38, r.y + 15, 3.4);
      ctx.fillStyle = '#f2a007';
      ctx.beginPath();
      ctx.moveTo(r.x + 42, r.y + 23);
      ctx.lineTo(r.x + 49, r.y + 26);
      ctx.lineTo(r.x + 42, r.y + 28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1c1c1c';
      circle(ctx, r.x + 38, r.y + 23, 1.5);
      ctx.fillStyle = '#3a2f00';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(it.name, r.x + 58, r.y + 26);
      ctx.fillStyle = '#7a4a28';
      ctx.font = '13px sans-serif';
      ctx.fillText(`${it.blurb}  Eggs sell for ${EGG_SELL}. (${state.chickens.length}/${3} hens)`, r.x + 58, r.y + 46);
      drawBuyButton(ctx, r.buy, `${it.price} coins`, state.chickens.length < 3 && state.coins >= it.price);
    }
  }
  ctx.fillStyle = '#8a5a33';
  rr(ctx, close.x, close.y, close.w, close.h, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('X', close.x + 15, close.y + 21);
  ctx.fillStyle = '#7a4a28';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Click a BUY button to purchase · B or X to close', panel.x + panel.w / 2, panel.y + panel.h - 14);
}

function drawBuyButton(ctx, r, label, affordable) {
  ctx.fillStyle = 'rgba(90,60,25,0.4)';
  rr(ctx, r.x, r.y + 2.5, r.w, r.h, 8);
  ctx.fill();
  ctx.fillStyle = affordable
    ? vgrad(ctx, r.y, r.y + r.h, [[0, '#6cbf4a'], [0.55, '#4c9a2e'], [1, '#35701f']])
    : vgrad(ctx, r.y, r.y + r.h, [[0, '#b5b5b5'], [1, '#8a8a8a']]);
  rr(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(r.x + 9, r.y + 2);
  ctx.lineTo(r.x + r.w - 9, r.y + 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`BUY ${label}`, r.x + r.w / 2, r.y + 23);
}

function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(10,25,12,0.6)';
  ctx.fillRect(0, 0, 1280, 720);
  const x = 360, y = 130, w = 560, h = 440;
  ctx.fillStyle = '#fff8e0';
  rr(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 3;
  rr(ctx, x, y, w, h, 16);
  ctx.stroke();
  ctx.fillStyle = '#3a2f00';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Welcome to Sunpatch Farm!', x + w / 2, y + 52);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#7a4a28';
  ctx.fillText('Grow crops, raise hens, earn 500 coins', x + w / 2, y + 80);
  ctx.fillText('and throw the Harvest Festival. The daily quest pays bonus coins.', x + w / 2, y + 104);
  const lines = [
    ['WASD / arrows', 'Walk around the farm'],
    ['Mouse click', 'Walk to a plot and use your tool'],
    ['1 / 2 / 3 / 4', 'Hoe · Seeds · Watering can · Sickle'],
    ['Q', 'Switch seed (wheat, tomato, corn, pumpkin)'],
    ['Space / E', 'Use the tool on the plot you face'],
    ['N', 'Sleep — crops grow overnight if watered'],
    ['B', 'Market — buy seeds, new rows, hens'],
    ['Click a hen', 'Collect her egg when she lays one'],
  ];
  ctx.textAlign = 'left';
  ctx.font = '15px sans-serif';
  lines.forEach(([k, v], i) => {
    const ly = y + 140 + i * 28;
    ctx.fillStyle = '#3a2f00';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(k, x + 40, ly);
    ctx.fillStyle = '#7a4a28';
    ctx.font = '15px sans-serif';
    ctx.fillText(v, x + 210, ly);
  });
  ctx.fillStyle = '#4c9a2e';
  rr(ctx, x + 170, y + h - 66, 220, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Click anywhere to start', x + w / 2, y + h - 38);
}

// The daily-quest ribbon under the top bar: today's little job, its progress
// and the bonus it pays. Turns green with a tick once the job is done.
function drawQuestRibbon(ctx, state) {
  const q = state.quest;
  if (!q) return;
  const label = q.claimed
    ? `DAILY QUEST DONE!  +${q.reward} coins — a new quest arrives tomorrow`
    : `DAILY QUEST: harvest ${q.count} ${questName(q)}  ·  ${q.done}/${q.count}  ·  bonus ${q.reward} coins`;
  ctx.font = 'bold 14px sans-serif';
  const w = ctx.measureText(label).width + 56;
  const x = 16, y = 64;
  ctx.fillStyle = q.claimed ? 'rgba(46,110,40,0.94)' : 'rgba(24,54,26,0.88)';
  rr(ctx, x, y, w, 30, 15);
  ctx.fill();
  ctx.strokeStyle = q.claimed ? '#7ed957' : '#ffe066';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, 30, 15);
  ctx.stroke();
  if (q.crop === 'eggs') {
    ctx.fillStyle = '#fff8e0';
    ctx.beginPath();
    ctx.ellipse(x + 20, y + 15, 6, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawCropChip(ctx, q.crop, x + 20, y + 15, 9);
  }
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 36, y + 20);
}

export function drawHud(ctx, state) {
  drawTopBar(ctx, state);
  drawBottomBar(ctx, state);
  drawQuestRibbon(ctx, state);
  // Toasts above the bottom bar.
  ctx.textAlign = 'center';
  state.toasts.forEach((t, i) => {
    const a = t.t > 2.4 ? Math.max(0, 1 - (t.t - 2.4) / 0.6) : 1;
    ctx.globalAlpha = a;
    ctx.font = 'bold 16px sans-serif';
    const w = ctx.measureText(t.text).width + 28;
    ctx.fillStyle = t.kind === 'err' ? 'rgba(120,30,20,0.9)' : 'rgba(24,54,26,0.9)';
    rr(ctx, 640 - w / 2, 556 - i * 36, w, 28, 14);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(t.text, 640, 575 - i * 36);
    ctx.globalAlpha = 1;
  });
  if (state.shopOpen) drawShop(ctx, state);
  if (state.helpOpen) drawHelp(ctx, state);
}

// --- click routing -----------------------------------------------------------

export function hudHit(state, x, y) {
  if (state.helpOpen) return { type: 'help' };
  if (state.shopOpen) {
    const { items, close } = shopRects(state);
    if (x >= close.x && x <= close.x + close.w && y >= close.y && y <= close.y + close.h) return { type: 'shop-close' };
    for (let i = 0; i < items.length; i++) {
      const r = items[i];
      if (x >= r.buy.x && x <= r.buy.x + r.buy.w && y >= r.buy.y && y <= r.buy.y + r.buy.h) return { type: 'shop-buy', index: i };
    }
    return { type: 'shop-panel' };
  }
  for (const s of toolSlots()) {
    if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return { type: 'tool', id: s.id };
  }
  for (const s of seedSlots()) {
    if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return { type: 'seed', id: s.id };
  }
  for (const b of buttons()) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { type: 'button', id: b.id };
  }
  return null;
}
