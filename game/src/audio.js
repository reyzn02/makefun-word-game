// Tiny WebAudio bleeps, generated in code — no audio files.
let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur, type, vol, when = 0) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  click() { tone(520, 0.07, 'triangle', 0.12); },
  correct() { tone(660, 0.1, 'triangle', 0.16); tone(880, 0.14, 'triangle', 0.16, 0.09); },
  wrong() { tone(180, 0.18, 'sawtooth', 0.1); },
  hint() { tone(440, 0.12, 'sine', 0.12); tone(587, 0.12, 'sine', 0.12, 0.1); },
  clear() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.16, i * 0.09)); },
  timeout() { tone(330, 0.25, 'sine', 0.12); tone(220, 0.35, 'sine', 0.12, 0.22); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.11)); },
};
