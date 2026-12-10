// Sunpatch Farm — bootstrap and main loop. Owns the animation clock, the
// wandering hens, the particles and the frame: world first, then hover
// highlight, then the HUD.

import { createState, tileAt } from './state.js';
import { drawWorld } from './render.js';
import { drawHud } from './hud.js';
import { bindInput } from './input.js';
import { applyShot } from './shots.js';
import { playSound } from './audio.js';
import { FIELD_X, FIELD_Y, FIELD_COLS, TILE } from './state.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = createState();
const input = bindInput(canvas, state);
applyShot(state);

// Exposed for play-testing and screenshots: window.__game.state is the live
// game, window.__game.ready turns true after the first painted frame.
window.__game = { state, ready: false };

function updateChickens(dt) {
  for (const ch of state.chickens) {
    if (ch.tx === null || ch.tx === undefined) {
      ch.wait -= dt;
      if (ch.wait <= 0) {
        ch.tx = 716 + Math.random() * 240;
        ch.ty = 508 + Math.random() * 62;
      }
      continue;
    }
    const dx = ch.tx - ch.x, dy = ch.ty - ch.y;
    const d = Math.hypot(dx, dy);
    if (d < 5) {
      ch.tx = null;
      ch.ty = null;
      ch.wait = 1.5 + Math.random() * 3;
    } else {
      ch.x += (dx / d) * 42 * dt;
      ch.y += (dy / d) * 42 * dt;
      if (Math.abs(dx) > 3) ch.dir = dx > 0 ? 1 : -1;
    }
  }
}

function updateParticles(dt) {
  for (const p of state.parts) {
    p.t += dt;
    if (p.kind === 'puff') { p.x += p.vx * dt; p.y += p.vy * dt; }
    if (p.kind === 'float') { p.y -= 34 * dt; }
  }
  state.parts = state.parts.filter((p) => p.t < (p.life || 1.1));
  for (const t of state.toasts) t.t += dt;
  state.toasts = state.toasts.filter((t) => t.t < 3);
  if (state.banner) state.bannerT += dt;
  // Harvest Festival confetti, once — a proper shower over the whole farm.
  if (state.festival && !state._confettiDone) {
    state._confettiDone = true;
    playSound('festival');
    const colors = ['#ffd94a', '#e26a8a', '#7ed957', '#5fb2e8', '#f07f13', '#b388ff'];
    for (let i = 0; i < 130; i++) {
      state.parts.push({
        kind: 'puff', x: 200 + Math.random() * 880, y: 60 + Math.random() * 120,
        vx: (Math.random() - 0.5) * 30, vy: 40 + Math.random() * 60,
        color: colors[i % colors.length], t: 0, life: 1.6 + Math.random(), r: 3 + Math.random() * 3,
      });
    }
  }
}

function drawHover() {
  if (state.shopOpen || state.helpOpen || !state.hover || !state.hover.tile) return;
  const t = state.hover.tile;
  const x = FIELD_X + t.col * TILE;
  const y = FIELD_Y + t.row * TILE;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  input.update(dt);
  updateChickens(dt);
  updateParticles(dt);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawWorld(ctx, state);
  drawHover();
  drawHud(ctx, state);
  window.__game.ready = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
