// ROOTWRIGHT game logic: rounds, scoring, streaks, hints, timer.
// No DOM here — main.js renders state and forwards input.
import { ROOTS, WORDS, shuffle, rngFromSeed } from './data.js';

export const ROUND_SECONDS = 45;
export const TOTAL_ROUNDS = 10;

export function rankFor(score) {
  if (score >= 3000) return 'Master Rootwright';
  if (score >= 2400) return 'Rootwright';
  if (score >= 1800) return 'Wordsmith';
  if (score >= 1000) return 'Journeyman Wordwright';
  return 'Apprentice';
}

export function multiplierFor(streak) {
  if (streak >= 4) return 3;
  if (streak >= 2) return 2;
  return 1;
}

export function newGame(seed) {
  const rand = rngFromSeed(seed ?? (Date.now() % 2147483647));
  const words = shuffle(WORDS, rand).slice(0, TOTAL_ROUNDS);
  const kinds = shuffle(
    [...Array(6).fill('BUILD'), ...Array(4).fill('SPLIT')], rand,
  );
  const rounds = words.map((w, i) => makeRound(w, kinds[i], rand));
  return {
    seed, rounds, roundIndex: 0, score: 0, streak: 0, bestStreak: 0,
    correctPicks: 0, totalPicks: 0, roundsCleared: 0,
    over: false, startedAt: Date.now(),
  };
}

// A BUILD round: tray = correct roots + 5 decoys, shuffled.
function makeRound(word, kind, rand) {
  const r = { kind, word, def: word.def, roots: word.roots, placed: [], cuts: new Set(), done: false, cleared: false, hinted: new Set(), timedOut: false };
  if (kind === 'BUILD') {
    // Tray always holds 7 tiles: correct roots + decoys to fill.
    const decoys = shuffle(Object.keys(ROOTS).filter((x) => !word.roots.includes(x)), rand).slice(0, 7 - word.roots.length);
    r.tray = shuffle([...word.roots, ...decoys], rand);
    r.used = new Set();
  } else {
    // SPLIT: boundary positions are the letter indexes after each root except the last.
    r.boundaries = [];
    let pos = 0;
    for (let i = 0; i < word.roots.length - 1; i++) {
      pos += word.roots[i].length;
      r.boundaries.push(pos);
    }
  }
  return r;
}

export function currentRound(g) { return g.rounds[g.roundIndex]; }

// BUILD: pick tray tile i. Returns an event describing what happened.
export function pickTile(g, i) {
  const r = currentRound(g);
  if (!r || r.done || r.kind !== 'BUILD') return { type: 'noop' };
  const root = r.tray[i];
  if (root === undefined || r.used.has(i)) return { type: 'noop' };
  g.totalPicks++;
  const want = r.roots[r.placed.length];
  if (root === want) {
    r.used.add(i);
    r.placed.push(root);
    g.correctPicks++;
    g.streak++;
    g.bestStreak = Math.max(g.bestStreak, g.streak);
    const mult = multiplierFor(g.streak);
    const pts = 100 * mult;
    g.score = Math.max(0, g.score + pts);
    if (r.placed.length === r.roots.length) {
      r.done = true;
      r.cleared = true;
      g.roundsCleared++;
      g.score += 50;
      return { type: 'clear', root, pts, bonus: 50, mult };
    }
    return { type: 'correct', root, pts, mult };
  }
  g.streak = 0;
  const before = g.score;
  g.score = Math.max(0, g.score - 25);
  return { type: 'wrong', root, penalty: 25, deducted: before - g.score };
}

export function useHint(g) {
  const r = currentRound(g);
  if (!r || r.done || r.kind !== 'BUILD') return { type: 'noop' };
  const next = r.roots[r.placed.length];
  const i = r.tray.findIndex((t, idx) => t === next && !r.used.has(idx));
  if (i < 0) return { type: 'noop' };
  const before = g.score;
  g.score = Math.max(0, g.score - 40);
  r.hinted.add(i);
  return { type: 'hint', index: i, root: next, cost: 40, deducted: before - g.score };
}

// SPLIT: toggle a cut between letters (gap index 1..len-1).
export function toggleCut(g, gap) {
  const r = currentRound(g);
  if (!r || r.done || r.kind !== 'SPLIT') return { type: 'noop' };
  if (gap < 1 || gap >= r.word.word.length) return { type: 'noop' };
  if (r.cuts.has(gap)) r.cuts.delete(gap);
  else r.cuts.add(gap);
  return { type: 'cut', cuts: [...r.cuts].sort((a, b) => a - b) };
}

export function submitSplit(g) {
  const r = currentRound(g);
  if (!r || r.done || r.kind !== 'SPLIT') return { type: 'noop' };
  g.totalPicks++;
  const want = new Set(r.boundaries);
  const got = r.cuts;
  const right = [...got].filter((c) => want.has(c)).length;
  const wrong = got.size - right;
  const missed = r.boundaries.length - right;
  if (wrong === 0 && missed === 0) {
    g.correctPicks++;
    g.streak++;
    g.bestStreak = Math.max(g.bestStreak, g.streak);
    const mult = multiplierFor(g.streak);
    const pts = 100 * r.roots.length * mult + 50;
    g.score += pts;
    g.roundsCleared++;
    r.done = true;
    r.cleared = true;
    return { type: 'clear', pts, mult };
  }
  g.streak = 0;
  const before = g.score;
  g.score = Math.max(0, g.score - 25);
  r.done = true;
  r.cleared = false;
  return { type: 'wrong', right, wrong, missed, penalty: 25, deducted: before - g.score };
}

export function endRound(g, timedOut = false) {
  const r = currentRound(g);
  if (!r || r.done) return;
  r.done = true;
  r.cleared = false;
  r.timedOut = timedOut;
  if (timedOut) g.streak = 0;
}

export function nextRound(g) {
  if (g.roundIndex + 1 >= g.rounds.length) {
    g.over = true;
    return false;
  }
  g.roundIndex++;
  return true;
}

export function accuracy(g) {
  return g.totalPicks === 0 ? 100 : Math.round((g.correctPicks / g.totalPicks) * 100);
}
