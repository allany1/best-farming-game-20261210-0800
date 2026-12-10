// Sunpatch Farm — screenshot staging. The ?shot= query presets a real game
// state (day, season, field, purse, farmer) so a screenshot shows the farm
// at its best. Every preset is built only from the game's own rules: the
// plots are set exactly as a player could have grown them.

import { FIELD_COLS, plotCenter, questForDay } from './state.js';

function setPlot(state, col, row, tilled, crop, stage, watered) {
  const p = state.field[row * FIELD_COLS + col];
  p.tilled = tilled;
  p.crop = crop;
  p.stage = stage;
  p.watered = watered;
}

function placeFarmer(state, col, row, tool, dir = 1) {
  const c = plotCenter(col, row);
  state.farmer.x = c.x;
  state.farmer.y = c.y + 30;
  state.farmer.dir = dir;
  state.selectedTool = tool;
  state.farmer.swing = 0.6;
}

const PRESETS = {
  // Cover: the Harvest Festival itself — Summer day 12, the 500-coin goal met,
  // bunting strung over a field heavy with ripe crops (every growth stage
  // still on show), Pip mid-swing with his sickle, gold dust in the air.
  cover(state) {
    state.day = 12;
    state.coins = 265;
    state.earned = 520;
    state.goalDone = true;
    state.festival = true;
    state.seeds = { wheat: 5, tomato: 3, corn: 3, pumpkin: 2 };
    state.harvest = { wheat: 4, tomato: 3, corn: 2, pumpkin: 2 };
    state.eggs = 3;
    state.weather = 'sunny';
    state.quest = { ...questForDay(12), done: 3 };
    const rows = [
      ['wheat', 3, 'tomato', 3, 'corn', 3, 'pumpkin', 3, 'wheat', 3, 'tomato', 2, 'corn', 3, 'pumpkin', 2],
      ['tomato', 3, 'corn', 3, 'pumpkin', 3, 'wheat', 2, 'tomato', 3, 'corn', 2, 'pumpkin', 3, 'wheat', 3],
      ['corn', 3, 'pumpkin', 3, 'wheat', 3, 'tomato', 3, 'corn', 1, 'pumpkin', 3, 'wheat', 2, 'tomato', 3],
      ['pumpkin', 2, 'wheat', 3, 'tomato', 1, 'corn', 3, 'pumpkin', 3, 'wheat', 0, 'tomato', 3, 'corn', 2],
      ['wheat', 1, 'corn', 0, 'pumpkin', 3, 'tomato', 2, 'wheat', 3, 'corn', 3, 'pumpkin', 1, 'tomato', 0],
    ];
    rows.forEach((row, r) => {
      for (let c = 0; c < FIELD_COLS; c++) {
        const crop = row[c * 2];
        const stage = row[c * 2 + 1];
        if (crop === null) { setPlot(state, c, r, false, null, 0, false); continue; }
        setPlot(state, c, r, true, crop, stage, stage < 3 && (c + r) % 2 === 0);
      }
    });
    state.chickens = [
      { x: 760, y: 540, tx: null, ty: null, egg: true, wait: 2, dir: 1 },
      { x: 880, y: 562, tx: null, ty: null, egg: true, wait: 3, dir: -1 },
      { x: 820, y: 522, tx: null, ty: null, egg: false, wait: 4, dir: 1 },
    ];
    placeFarmer(state, 3, 1, 'sickle', 1);
    state.farmer.swing = 0.9;
    // Gold sparkles hanging over the ripest plots, caught mid-harvest.
    for (const [c, r] of [[1, 0], [5, 0], [2, 1], [6, 2], [4, 3], [1, 4]]) {
      const ctr = plotCenter(c, r);
      state.parts.push({ kind: 'star', x: ctr.x - 14, y: ctr.y - 18, t: 0, life: 6, r: 6 });
      state.parts.push({ kind: 'star', x: ctr.x + 16, y: ctr.y + 4, t: 0, life: 6, r: 4.5 });
      state.parts.push({ kind: 'puff', x: ctr.x, y: ctr.y, vx: 6, vy: -8, color: '#ffd94a', t: 0, life: 6, r: 4 });
    }
  },

  // Harvest morning: Autumn day 20, a field full of ripe crops and a full basket.
  harvest(state) {
    state.day = 20;
    state.coins = 410;
    state.earned = 460;
    state.seeds = { wheat: 2, tomato: 1, corn: 1, pumpkin: 0 };
    state.harvest = { wheat: 6, tomato: 4, corn: 3, pumpkin: 2 };
    state.eggs = 3;
    state.weather = 'sunny';
    state.quest = { ...questForDay(20), done: 1 };
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < FIELD_COLS; c++) {
        const crop = ['pumpkin', 'corn', 'tomato', 'wheat'][(c + r) % 4];
        const stage = (c * 3 + r) % 5 === 0 ? 2 : 3;
        setPlot(state, c, r, true, crop, stage, false);
      }
    }
    state.chickens = [
      { x: 800, y: 545, tx: null, ty: null, egg: true, wait: 2, dir: -1 },
      { x: 905, y: 560, tx: null, ty: null, egg: false, wait: 3, dir: 1 },
    ];
    placeFarmer(state, 4, 2, 'sickle', -1);
  },

  // Market day: Spring day 8, the shop open over a young field.
  shop(state) {
    state.day = 8;
    state.coins = 180;
    state.earned = 150;
    state.seeds = { wheat: 3, tomato: 2, corn: 0, pumpkin: 0 };
    state.harvest = { wheat: 2, tomato: 0, corn: 0, pumpkin: 0 };
    state.eggs = 1;
    state.weather = 'cloudy';
    state.quest = questForDay(8);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < FIELD_COLS; c++) {
        const crop = ['wheat', 'tomato', 'corn'][(c + r) % 3];
        setPlot(state, c, r, true, crop, (c + r) % 3, (c + r) % 2 === 0);
      }
    }
    for (let r = 3; r < 5; r++) {
      for (let c = 0; c < FIELD_COLS; c++) setPlot(state, c, r, c % 2 === 0, null, 0, false);
    }
    state.chickens = [
      { x: 820, y: 545, tx: null, ty: null, egg: true, wait: 2, dir: 1 },
    ];
    state.shopOpen = true;
    placeFarmer(state, 2, 1, 'water', 1);
  },

  // Deep winter: Day 27, snow on the roofs and the fence, the pond frozen,
  // hardy crops still standing in the tilled rows, Pip tilling one more plot.
  winter(state) {
    state.day = 27;
    state.coins = 190;
    state.earned = 260;
    state.seeds = { wheat: 3, tomato: 1, corn: 2, pumpkin: 2 };
    state.harvest = { wheat: 2, tomato: 0, corn: 1, pumpkin: 3 };
    state.eggs = 1;
    state.weather = 'sunny';
    state.quest = { ...questForDay(27), done: 2 };
    const rows = [
      ['wheat', 2, 'wheat', 3, 'corn', 1, 'pumpkin', 2, 'wheat', 1, 'corn', 2, 'pumpkin', 3, 'wheat', 2],
      ['pumpkin', 2, 'corn', 2, 'wheat', 3, 'corn', 1, 'wheat', 2, 'pumpkin', 3, 'corn', 1, 'wheat', 1],
      ['wheat', 1, null, 0, 'pumpkin', 3, 'corn', 2, null, 0, 'wheat', 2, 'pumpkin', 2, 'corn', 3],
      ['corn', 0, 'wheat', 1, null, 0, 'wheat', 0, 'pumpkin', 1, null, 0, 'corn', 2, 'wheat', 2],
      [null, 0, 'wheat', 0, null, 0, null, 0, 'corn', 1, null, 0, 'pumpkin', 2, null, 0],
    ];
    rows.forEach((row, r) => {
      for (let c = 0; c < FIELD_COLS; c++) {
        const crop = row[c * 2];
        const stage = row[c * 2 + 1];
        if (crop === null) { setPlot(state, c, r, r >= 3 && c % 3 === 0, null, 0, false); continue; }
        setPlot(state, c, r, true, crop, stage, stage < 3 && (c + r) % 2 === 0);
      }
    });
    state.chickens = [
      { x: 790, y: 542, tx: null, ty: null, egg: true, wait: 2, dir: 1 },
      { x: 900, y: 562, tx: null, ty: null, egg: false, wait: 3, dir: -1 },
    ];
    placeFarmer(state, 2, 3, 'hoe', 1);
  },
};

export function applyShot(state) {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  if (!shot || !PRESETS[shot]) return false;
  state.helpOpen = false;
  state.started = true;
  state.banner = null;
  PRESETS[shot](state);
  return true;
}
