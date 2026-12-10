// Sunpatch Farm — tiny sound effects, synthesised with WebAudio so the game
// ships no audio files. Everything is guarded: silence is fine.

let ctx = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type = 'sine', vol = 0.08, when = 0) {
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur);
  } catch {
    // Sound is garnish; never break the game.
  }
}

export function playSound(name) {
  if (!ctx) return;
  if (name === 'till') { tone(120, 0.12, 'triangle', 0.12); tone(70, 0.16, 'sine', 0.1, 0.02); }
  else if (name === 'plant') { tone(520, 0.09, 'sine', 0.07); tone(760, 0.1, 'sine', 0.06, 0.06); }
  else if (name === 'water') { tone(880, 0.08, 'sine', 0.05); tone(660, 0.08, 'sine', 0.05, 0.07); tone(990, 0.09, 'sine', 0.04, 0.14); }
  else if (name === 'harvest') { tone(523, 0.1, 'triangle', 0.08); tone(659, 0.1, 'triangle', 0.08, 0.08); tone(784, 0.16, 'triangle', 0.08, 0.16); }
  else if (name === 'coin') { tone(988, 0.09, 'sine', 0.08); tone(1319, 0.18, 'sine', 0.07, 0.08); }
  else if (name === 'quest') { tone(659, 0.1, 'triangle', 0.08); tone(784, 0.1, 'triangle', 0.08, 0.09); tone(988, 0.12, 'triangle', 0.08, 0.18); tone(1319, 0.22, 'triangle', 0.08, 0.27); }
  else if (name === 'festival') { tone(523, 0.14, 'square', 0.05); tone(659, 0.14, 'square', 0.05, 0.12); tone(784, 0.14, 'square', 0.05, 0.24); tone(1047, 0.34, 'square', 0.06, 0.36); tone(784, 0.12, 'triangle', 0.06, 0.5); tone(1047, 0.4, 'triangle', 0.06, 0.62); }
  else if (name === 'sleep') { tone(392, 0.22, 'sine', 0.06); tone(330, 0.3, 'sine', 0.05, 0.18); }
  else if (name === 'click') { tone(700, 0.05, 'square', 0.03); }
  else if (name === 'err') { tone(160, 0.14, 'sawtooth', 0.05); }
}
