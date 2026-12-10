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

function coinIcon(ctx, x, y, r = 10) {
  ctx.fillStyle = '#f2c531';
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
  const panel = { x: 330, y: 118, w: 620, h: 452 };
  const items = SHOP_ITEMS.map((item, i) => {
    const y = panel.y + 62 + i * 62;
    return { item, x: panel.x + 18, y, w: panel.w - 36, h: 54, buy: { x: panel.x + panel.w - 128, y: y + 9, w: 104, h: 36 } };
  });
  const close = { x: panel.x + panel.w - 44, y: panel.y + 12, w: 30, h: 30 };
  return { panel, items, close };
}

function drawCropChip(ctx, cropId, x, y, r = 13) {
  const crop = CROPS[cropId];
  ctx.fillStyle = crop.leaf;
  circle(ctx, x, y, r);
  ctx.fillStyle = crop.ripe;
  circle(ctx, x - 4, y - 3, r * 0.4);
  circle(ctx, x + 5, y + 2, r * 0.4);
  circle(ctx, x + 1, y - 6, r * 0.32);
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

export function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(24,54,26,0.92)';
  ctx.fillRect(0, 0, 1280, BAR_TOP_H);
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SUNPATCH FARM', 20, 35);
  // Day + season, centred.
  const season = seasonOf(state.day);
  const weatherWord = state.weather === 'rain' ? 'RAINY' : state.weather === 'cloudy' ? 'CLOUDY' : 'SUNNY';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${state.day}  ·  ${season.toUpperCase()} (day ${seasonDay(state.day)} of 8)  ·  ${weatherWord}`, 640, 35);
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
  ctx.fillStyle = 'rgba(24,54,26,0.92)';
  ctx.fillRect(0, BAR_BOT_Y, 1280, 120);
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
    ctx.fillStyle = sel ? '#ffe066' : 'rgba(255,255,255,0.14)';
    rr(ctx, s.x, s.y, s.w, s.h, 8);
    ctx.fill();
    if (sel) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; rr(ctx, s.x, s.y, s.w, s.h, 8); ctx.stroke(); }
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
    ctx.fillStyle = sel ? '#ffe066' : 'rgba(255,255,255,0.14)';
    rr(ctx, s.x, s.y, s.w, s.h, 8);
    ctx.fill();
    if (sel) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; rr(ctx, s.x, s.y, s.w, s.h, 8); ctx.stroke(); }
    drawCropChip(ctx, s.id, s.x + 34, s.y + 24);
    ctx.fillStyle = sel ? '#3a2f00' : '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(crop.name, s.x + 34, s.y + 52);
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`x${state.seeds[s.id]}`, s.x + 34, s.y + 15);
  }

  // Harvest slots.
  for (const s of harvestSlots()) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    rr(ctx, s.x, s.y, s.w, s.h, 8);
    ctx.fill();
    if (s.id === 'eggs') {
      ctx.fillStyle = '#fff8e0';
      ctx.beginPath();
      ctx.ellipse(s.x + 28, s.y + 24, 7, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Eggs', s.x + 28, s.y + 52);
      ctx.fillStyle = '#ffe066';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`x${state.eggs}`, s.x + 28, s.y + 15);
    } else {
      const crop = CROPS[s.id];
      drawCropChip(ctx, s.id, s.x + 28, s.y + 24);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(crop.name, s.x + 28, s.y + 52);
      ctx.fillStyle = '#ffe066';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`x${state.harvest[s.id]}`, s.x + 28, s.y + 15);
    }
  }

  // Buttons.
  for (const b of buttons()) {
    const hover = b.id === 'shop' && state.shopOpen;
    ctx.fillStyle = hover ? '#ffe066' : '#4c9a2e';
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    rr(ctx, b.x, b.y, b.w, b.h, 10);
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
  ctx.fillStyle = '#fff8e0';
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 3;
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 14);
  ctx.stroke();
  ctx.fillStyle = '#3a2f00';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MARKET — Sunnypatch Store', panel.x + 22, panel.y + 38);
  ctx.fillStyle = '#7a4a28';
  ctx.font = '15px sans-serif';
  coinIcon(ctx, panel.x + panel.w - 172, panel.y + 28, 9);
  ctx.fillStyle = '#3a2f00';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`${state.coins} coins`, panel.x + panel.w - 156, panel.y + 34);

  for (const r of items) {
    const it = r.item;
    ctx.fillStyle = '#f3e6c8';
    rr(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    if (it.kind === 'seed') {
      const crop = CROPS[it.crop];
      drawCropChip(ctx, crop.id, r.x + 28, r.y + 27, 15);
      ctx.fillStyle = '#3a2f00';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${crop.name} seeds`, r.x + 52, r.y + 24);
      ctx.fillStyle = '#7a4a28';
      ctx.font = '13px sans-serif';
      ctx.fillText(crop.blurb, r.x + 52, r.y + 42);
      ctx.fillStyle = '#3a2f00';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`own x${state.seeds[crop.id]}`, r.x + 330, r.y + 32);
      drawBuyButton(ctx, r.buy, `${crop.seedPrice} coins`, state.coins >= crop.seedPrice);
    } else if (it.kind === 'expand') {
      ctx.fillStyle = '#8a5a33';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('+2', r.x + 16, r.y + 34);
      ctx.fillStyle = '#3a2f00';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(it.name, r.x + 52, r.y + 24);
      ctx.fillStyle = '#7a4a28';
      ctx.font = '13px sans-serif';
      ctx.fillText(state.expanded ? 'Already bought — enjoy the extra rows!' : it.blurb, r.x + 52, r.y + 42);
      drawBuyButton(ctx, r.buy, `${it.price} coins`, !state.expanded && state.coins >= it.price);
    } else {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(r.x + 28, r.y + 30, 13, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e23b2e';
      ctx.beginPath();
      ctx.moveTo(r.x + 36, r.y + 18);
      ctx.lineTo(r.x + 40, r.y + 22);
      ctx.lineTo(r.x + 36, r.y + 23);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a2f00';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(it.name, r.x + 52, r.y + 24);
      ctx.fillStyle = '#7a4a28';
      ctx.font = '13px sans-serif';
      ctx.fillText(`${it.blurb} (${state.chickens.length}/${3} hens)`, r.x + 52, r.y + 42);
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
  ctx.fillStyle = affordable ? '#4c9a2e' : '#9a9a9a';
  rr(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fill();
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
