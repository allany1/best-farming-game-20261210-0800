// Sunpatch Farm — game state and rules. This file owns the numbers: the field,
// the farmer, the purse, the calendar and every action a player can take.
// Drawing lives in render.js / hud.js, input lives in input.js.

import { CROPS, CROP_ORDER, EGG_SELL, GOAL_COINS } from './crops.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 76;
export const FIELD_X = 54;
export const FIELD_Y = 106;
export const FIELD_COLS = 8;
export const FIELD_ROWS_BASE = 5;
export const FIELD_ROWS_MAX = 6;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const DAYS_PER_SEASON = 8;
export const MAX_CHICKENS = 3;

export const TOOLS = [
  { id: 'hoe', name: 'Hoe', key: '1', hint: 'Till grass into soil' },
  { id: 'seed', name: 'Seeds', key: '2', hint: 'Plant the chosen seed' },
  { id: 'water', name: 'Water', key: '3', hint: 'Water tilled soil' },
  { id: 'sickle', name: 'Sickle', key: '4', hint: 'Harvest ripe crops' },
];

export function emptyPlot() {
  return { tilled: false, crop: null, stage: 0, watered: false };
}

export function createState() {
  const field = [];
  for (let i = 0; i < FIELD_COLS * FIELD_ROWS_MAX; i++) field.push(emptyPlot());
  return {
    day: 1,
    coins: 60,
    earned: 0,
    seeds: { wheat: 4, tomato: 2, corn: 2, pumpkin: 0 },
    harvest: { wheat: 0, tomato: 0, corn: 0, pumpkin: 0 },
    eggs: 0,
    selectedTool: 'hoe',
    selectedCrop: 'wheat',
    field,
    fieldRows: FIELD_ROWS_BASE,
    expanded: false,
    farmer: {
      x: FIELD_X + TILE * 3.5, y: FIELD_Y + TILE * 5 + 26,
      tx: null, ty: null, dir: 1, moving: false,
      swing: 0, bob: 0, pendingTile: null,
    },
    chickens: [{ x: 820, y: 535, tx: null, ty: null, egg: false, wait: 2, dir: 1 }],
    weather: 'sunny',
    shopOpen: false,
    helpOpen: true,
    toasts: [],
    floats: [],
    parts: [],
    banner: null,
    bannerT: 0,
    quest: questForDay(1),
    questSound: false,
    festival: false,
    goalDone: false,
    clouds: [
      { x: 120, y: 46, s: 1.0, v: 6 }, { x: 560, y: 30, s: 0.7, v: 9 },
      { x: 900, y: 70, s: 1.2, v: 5 }, { x: 1150, y: 36, s: 0.8, v: 8 },
      { x: 330, y: 96, s: 0.6, v: 7 }, { x: 720, y: 108, s: 0.85, v: 6 },
    ],
    birds: [
      { x: 200, y: 90, v: 26, ph: 0 }, { x: 700, y: 60, v: 34, ph: 2 },
    ],
    time: 0,
    started: false,
  };
}

// --- the daily quest ---------------------------------------------------------
// Every morning the valley noticeboard offers one small job: harvest a few of
// one crop (or gather a few eggs) before the day ends and the farm earns a
// bonus. The job is picked from the day number alone, so it never changes
// mid-day and a screenshot always shows the same quest for the same day.

export const DAILY_QUESTS = [
  { crop: 'wheat', count: 6, reward: 18 },
  { crop: 'tomato', count: 5, reward: 25 },
  { crop: 'corn', count: 4, reward: 30 },
  { crop: 'pumpkin', count: 3, reward: 35 },
  { crop: 'eggs', count: 2, reward: 16 },
  { crop: 'wheat', count: 10, reward: 28 },
  { crop: 'tomato', count: 8, reward: 38 },
  { crop: 'pumpkin', count: 5, reward: 50 },
];

export function questForDay(day) {
  const q = DAILY_QUESTS[(day * 7 + 3) % DAILY_QUESTS.length];
  return { crop: q.crop, count: q.count, reward: q.reward, done: 0, claimed: false };
}

export function questName(quest) {
  return quest.crop === 'eggs' ? 'Eggs' : CROPS[quest.crop].name;
}

// Count one harvested (or gathered) item toward today's quest; pays the bonus
// the moment the target is met.
function questProgress(state, cropId) {
  const q = state.quest;
  if (!q || q.claimed || q.crop !== cropId) return;
  q.done = Math.min(q.count, q.done + 1);
  if (q.done >= q.count) {
    q.claimed = true;
    addCoins(state, q.reward);
    floatText(state, state.farmer.x, state.farmer.y - 56, `QUEST +${q.reward}`, '#7ed957');
    toast(state, `Daily quest complete — bonus ${q.reward} coins!`, 'info');
    state.questSound = true;
  }
}

export function seasonOf(day) {
  return SEASONS[Math.floor((day - 1) / DAYS_PER_SEASON) % 4];
}

export function seasonDay(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function tileAt(px, py, state) {
  const col = Math.floor((px - FIELD_X) / TILE);
  const row = Math.floor((py - FIELD_Y) / TILE);
  if (col < 0 || col >= FIELD_COLS || row < 0 || row >= state.fieldRows) return null;
  return { col, row, plot: state.field[row * FIELD_COLS + col] };
}

export function plotCenter(col, row) {
  return { x: FIELD_X + col * TILE + TILE / 2, y: FIELD_Y + row * TILE + TILE / 2 };
}

export function toast(state, text, kind = 'info') {
  state.toasts.push({ text, kind, t: 0 });
  if (state.toasts.length > 3) state.toasts.shift();
}

export function floatText(state, x, y, text, color = '#fff') {
  state.parts.push({ kind: 'float', x, y, text, color, t: 0 });
}

export function puff(state, x, y, color, n = 8) {
  for (let i = 0; i < n; i++) {
    state.parts.push({
      kind: 'puff', x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 26,
      color, t: 0, life: 0.55 + Math.random() * 0.3, r: 3 + Math.random() * 4,
    });
  }
}

export function sparkle(state, x, y, n = 6) {
  for (let i = 0; i < n; i++) {
    state.parts.push({
      kind: 'star', x: x + (Math.random() - 0.5) * 56, y: y + (Math.random() - 0.5) * 40,
      t: Math.random() * 0.4, life: 0.7, r: 3 + Math.random() * 3,
    });
  }
}

function addCoins(state, n) {
  state.coins += n;
  state.earned += n;
  if (!state.goalDone && state.earned >= GOAL_COINS) {
    state.goalDone = true;
    state.festival = true;
    state.banner = { title: 'HARVEST FESTIVAL!', sub: `You earned ${GOAL_COINS} coins — the valley celebrates!` };
    state.bannerT = 0;
  }
}

// --- the four field actions -------------------------------------------------

export function tillAt(state, col, row) {
  const plot = state.field[row * FIELD_COLS + col];
  if (plot.tilled) return { ok: false, msg: 'Already tilled soil', sound: 'err' };
  if (plot.crop) return { ok: false, msg: 'Something grows here', sound: 'err' };
  plot.tilled = true;
  const c = plotCenter(col, row);
  puff(state, c.x, c.y + 14, '#8a6a42', 9);
  return { ok: true, msg: 'Tilled a plot', sound: 'till' };
}

export function plantAt(state, col, row) {
  const plot = state.field[row * FIELD_COLS + col];
  const crop = CROPS[state.selectedCrop];
  if (!plot.tilled) return { ok: false, msg: 'Till the grass first (Hoe, key 1)', sound: 'err' };
  if (plot.crop) return { ok: false, msg: 'Already planted here', sound: 'err' };
  if (state.seeds[crop.id] <= 0) return { ok: false, msg: `No ${crop.name} seeds — buy some at the Market (B)`, sound: 'err' };
  state.seeds[crop.id]--;
  plot.crop = crop.id;
  plot.stage = 0;
  plot.watered = false;
  const c = plotCenter(col, row);
  puff(state, c.x, c.y, '#7ed957', 6);
  return { ok: true, msg: `Planted ${crop.name}`, sound: 'plant' };
}

export function waterAt(state, col, row) {
  const plot = state.field[row * FIELD_COLS + col];
  if (!plot.tilled) return { ok: false, msg: 'Nothing to water here', sound: 'err' };
  if (!plot.crop) return { ok: false, msg: 'Plant a seed first (key 2)', sound: 'err' };
  if (plot.watered) return { ok: false, msg: 'Already watered today', sound: 'err' };
  if (plot.stage >= 3) return { ok: false, msg: 'Already ripe — harvest it (key 4)', sound: 'err' };
  plot.watered = true;
  const c = plotCenter(col, row);
  puff(state, c.x, c.y + 6, '#4aa8e0', 10);
  return { ok: true, msg: 'Watered — it will grow overnight', sound: 'water' };
}

export function harvestAt(state, col, row) {
  const plot = state.field[row * FIELD_COLS + col];
  if (!plot.crop) return { ok: false, msg: 'Nothing grows here', sound: 'err' };
  if (plot.stage < 3) return { ok: false, msg: `${CROPS[plot.crop].name} is not ripe yet`, sound: 'err' };
  const crop = CROPS[plot.crop];
  state.harvest[crop.id]++;
  questProgress(state, crop.id);
  const c = plotCenter(col, row);
  floatText(state, c.x, c.y - 20, `+1 ${crop.name}`, '#ffe066');
  sparkle(state, c.x, c.y, 9);
  // A burst of gold dust so a harvest lands with a visible pop.
  puff(state, c.x, c.y, '#ffd94a', 7);
  puff(state, c.x, c.y - 6, '#ffb52e', 5);
  plot.crop = null;
  plot.stage = 0;
  plot.watered = false;
  return { ok: true, msg: `Harvested ${crop.name} — sell it at the Market`, sound: 'harvest' };
}

export function useToolAt(state, col, row) {
  const f = state.farmer;
  f.swing = 1;
  if (state.selectedTool === 'hoe') return tillAt(state, col, row);
  if (state.selectedTool === 'seed') return plantAt(state, col, row);
  if (state.selectedTool === 'water') return waterAt(state, col, row);
  return harvestAt(state, col, row);
}

// --- day, market and eggs ---------------------------------------------------

function rollWeather() {
  const r = Math.random();
  if (r < 0.62) return 'sunny';
  if (r < 0.82) return 'rain';
  return 'cloudy';
}

export function sleepDay(state) {
  let grown = 0;
  let rained = state.weather === 'rain';
  for (const plot of state.field) {
    if (!plot.crop || plot.stage >= 3) continue;
    if (plot.watered || rained) {
      plot.stage++;
      grown++;
    }
    plot.watered = false;
  }
  for (const ch of state.chickens) {
    if (!ch.egg && Math.random() < 0.6) ch.egg = true;
  }
  state.day++;
  state.quest = questForDay(state.day);
  state.weather = rollWeather();
  const season = seasonOf(state.day);
  state.banner = {
    title: `DAY ${state.day} — ${season.toUpperCase()}`,
    sub: state.weather === 'rain'
      ? 'Rain overnight — every crop drank its fill!'
      : grown > 0 ? `${grown} crop${grown > 1 ? 's' : ''} grew overnight` : 'A quiet night on the farm',
  };
  state.bannerT = 0;
  return { ok: true, msg: `Day ${state.day}`, sound: 'sleep' };
}

export function sellAll(state) {
  let total = 0;
  let items = 0;
  for (const id of CROP_ORDER) {
    const n = state.harvest[id];
    if (n > 0) { total += n * CROPS[id].sellPrice; items += n; state.harvest[id] = 0; }
  }
  if (state.eggs > 0) { total += state.eggs * EGG_SELL; items += state.eggs; state.eggs = 0; }
  if (total === 0) return { ok: false, msg: 'Nothing to sell — harvest ripe crops first', sound: 'err' };
  addCoins(state, total);
  return { ok: true, msg: `Sold ${items} item${items > 1 ? 's' : ''} for ${total} coins!`, sound: 'coin' };
}

export function buyItem(state, item) {
  if (item.kind === 'seed') {
    const crop = CROPS[item.crop];
    if (state.coins < crop.seedPrice) return { ok: false, msg: `Need ${crop.seedPrice} coins for ${crop.name} seeds`, sound: 'err' };
    state.coins -= crop.seedPrice;
    state.seeds[crop.id]++;
    return { ok: true, msg: `Bought ${crop.name} seeds`, sound: 'coin' };
  }
  if (item.kind === 'expand') {
    if (state.expanded) return { ok: false, msg: 'Field already expanded', sound: 'err' };
    if (state.coins < item.price) return { ok: false, msg: `Need ${item.price} coins for new rows`, sound: 'err' };
    state.coins -= item.price;
    state.expanded = true;
    state.fieldRows = FIELD_ROWS_MAX;
    return { ok: true, msg: 'A new row ploughed — 8 more plots to grow in!', sound: 'coin' };
  }
  if (item.kind === 'chicken') {
    if (state.chickens.length >= MAX_CHICKENS) return { ok: false, msg: 'The yard is full of hens', sound: 'err' };
    if (state.coins < item.price) return { ok: false, msg: `Need ${item.price} coins for a hen`, sound: 'err' };
    state.coins -= item.price;
    state.chickens.push({
      x: 730 + Math.random() * 220, y: 505 + Math.random() * 65,
      tx: null, ty: null, egg: false, wait: 1 + Math.random() * 2, dir: 1,
    });
    return { ok: true, msg: 'A new hen joins the farm!', sound: 'coin' };
  }
  return { ok: false, msg: 'Unknown item', sound: 'err' };
}

export function collectEggs(state) {
  let n = 0;
  for (const ch of state.chickens) if (ch.egg) { ch.egg = false; n++; }
  if (n === 0) return { ok: false, msg: 'No eggs to collect yet — hens lay overnight', sound: 'err' };
  state.eggs += n;
  for (let i = 0; i < n; i++) questProgress(state, 'eggs');
  return { ok: true, msg: `Collected ${n} egg${n > 1 ? 's' : ''}!`, sound: 'coin' };
}

export function harvestCount(state) {
  return CROP_ORDER.reduce((s, id) => s + state.harvest[id], 0);
}
