// Sunpatch Farm — input: keyboard movement and tool use, mouse clicks on the
// toolbar, the market and the field (click a plot and Pip walks over and
// uses the selected tool there). No network, no storage, just the canvas.

import {
  FIELD_X, FIELD_Y, TILE, FIELD_COLS,
  tileAt, plotCenter, useToolAt, toast, sleepDay, sellAll, buyItem,
  collectEggs,
} from './state.js';
import { hudHit, shopRects } from './hud.js';
import { SHOP_ITEMS } from './crops.js';
import { CROP_ORDER } from './crops.js';
import { playSound, ensureAudio } from './audio.js';

const SPEED = 300;

function facedTile(state) {
  const f = state.farmer;
  const ahead = tileAt(f.x + f.dir * 46, f.y, state);
  if (ahead) return ahead;
  return tileAt(f.x, f.y, state);
}

function actOnTile(state, col, row, silent) {
  const res = useToolAt(state, col, row);
  if (!silent || res.ok) toast(state, res.msg, res.ok ? 'info' : 'err');
  if (res.sound) playSound(res.sound);
  if (state.questSound) { state.questSound = false; playSound('quest'); }
  return res;
}

function doSleep(state) {
  const res = sleepDay(state);
  toast(state, `Day ${state.day} — ${res.msg}`, 'info');
  playSound('sleep');
}

function doSell(state) {
  const res = sellAll(state);
  toast(state, res.msg, res.ok ? 'info' : 'err');
  if (res.sound) playSound(res.sound);
}

export function bindInput(canvas, state) {
  const keys = new Set();

  function canvasPos(ev) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - r.left) * (canvas.width / r.width),
      y: (ev.clientY - r.top) * (canvas.height / r.height),
    };
  }

  canvas.addEventListener('mousemove', (ev) => {
    const p = canvasPos(ev);
    state.hover = { x: p.x, y: p.y, tile: tileAt(p.x, p.y, state) };
  });

  canvas.addEventListener('click', (ev) => {
    ensureAudio();
    const p = canvasPos(ev);
    if (!state.started) { state.started = true; }
    if (state.helpOpen) { state.helpOpen = false; return; }
    const hit = hudHit(state, p.x, p.y);
    if (hit) {
      if (hit.type === 'tool') {
        state.selectedTool = hit.id;
        playSound('click');
      } else if (hit.type === 'seed') {
        state.selectedCrop = hit.id;
        state.selectedTool = 'seed';
        playSound('click');
      } else if (hit.type === 'button') {
        if (hit.id === 'sleep') doSleep(state);
        else if (hit.id === 'sell') doSell(state);
        else if (hit.id === 'shop') { state.shopOpen = !state.shopOpen; playSound('click'); }
      } else if (hit.type === 'shop-buy') {
        const res = buyItem(state, SHOP_ITEMS[hit.index]);
        toast(state, res.msg, res.ok ? 'info' : 'err');
        if (res.sound) playSound(res.sound);
      } else if (hit.type === 'shop-close') {
        state.shopOpen = false;
        playSound('click');
      }
      return;
    }
    if (state.shopOpen) return;
    // A hen with an egg? Collect it.
    for (const ch of state.chickens) {
      if (Math.hypot(p.x - ch.x, p.y - ch.y) < 30) {
        const res = collectEggs(state);
        toast(state, res.msg, res.ok ? 'info' : 'err');
        if (res.sound) playSound(res.sound);
        if (state.questSound) { state.questSound = false; playSound('quest'); }
        return;
      }
    }
    // A field plot: walk over and use the tool.
    const t = tileAt(p.x, p.y, state);
    if (t) {
      const f = state.farmer;
      const c = plotCenter(t.col, t.row);
      const d = Math.hypot(f.x - c.x, f.y - c.y);
      if (d < TILE * 0.7) {
        actOnTile(state, t.col, t.row);
      } else {
        f.tx = c.x;
        f.ty = c.y;
        f.pendingTile = { col: t.col, row: t.row };
      }
    }
  });

  window.addEventListener('keydown', (ev) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(ev.key)) ev.preventDefault();
    ensureAudio();
    if (!state.started) state.started = true;
    if (state.helpOpen) { state.helpOpen = false; return; }
    const k = ev.key.toLowerCase();
    keys.add(k);
    if (k === '1') { state.selectedTool = 'hoe'; playSound('click'); }
    else if (k === '2') { state.selectedTool = 'seed'; playSound('click'); }
    else if (k === '3') { state.selectedTool = 'water'; playSound('click'); }
    else if (k === '4') { state.selectedTool = 'sickle'; playSound('click'); }
    else if (k === 'q') {
      const i = CROP_ORDER.indexOf(state.selectedCrop);
      state.selectedCrop = CROP_ORDER[(i + 1) % CROP_ORDER.length];
      state.selectedTool = 'seed';
      playSound('click');
    } else if (k === 'b') {
      state.shopOpen = !state.shopOpen;
      playSound('click');
    } else if (k === 'n') {
      if (!state.shopOpen) doSleep(state);
    } else if (k === 'h') {
      state.helpOpen = !state.helpOpen;
    } else if (k === 'escape') {
      state.shopOpen = false;
      state.helpOpen = false;
    } else if (k === ' ' || k === 'e') {
      const t = facedTile(state);
      if (t) actOnTile(state, t.col, t.row);
    }
  });

  window.addEventListener('keyup', (ev) => keys.delete(ev.key.toLowerCase()));

  return {
    update(dt) {
      const f = state.farmer;
      let vx = 0, vy = 0;
      if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
      if (keys.has('d') || keys.has('arrowright')) vx += 1;
      if (keys.has('w') || keys.has('arrowup')) vy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) vy += 1;
      if (vx !== 0 || vy !== 0) {
        f.tx = null; f.ty = null; f.pendingTile = null;
        const len = Math.hypot(vx, vy);
        f.x += (vx / len) * SPEED * dt;
        f.y += (vy / len) * SPEED * dt;
        if (vx !== 0) f.dir = vx > 0 ? 1 : -1;
        f.moving = true;
      } else if (f.tx !== null && f.ty !== null) {
        const dx = f.tx - f.x, dy = f.ty - f.y;
        const d = Math.hypot(dx, dy);
        if (d < 6) {
          f.tx = null; f.ty = null;
          f.moving = false;
          if (f.pendingTile) {
            const pt = f.pendingTile;
            f.pendingTile = null;
            actOnTile(state, pt.col, pt.row);
          }
        } else {
          f.x += (dx / d) * SPEED * dt;
          f.y += (dy / d) * SPEED * dt;
          if (Math.abs(dx) > 4) f.dir = dx > 0 ? 1 : -1;
          f.moving = true;
        }
      } else {
        f.moving = false;
      }
      f.x = Math.max(24, Math.min(1256, f.x));
      f.y = Math.max(72, Math.min(592, f.y));
      if (f.swing > 0) f.swing = Math.max(0, f.swing - dt * 2.6);
    },
  };
}

export { shopRects };
