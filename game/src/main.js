// ROOTWRIGHT UI: renders screens, handles mouse + keyboard, runs the
// per-round timer, stages deterministic ?shot= scenes for screenshots,
// and offers ?autoplay=1, which plays a full game through the real UI.
import { ROOTS, checkBank } from './data.js';
import { sfx, setMuted, isMuted } from './audio.js';
import {
  ROUND_SECONDS, TOTAL_ROUNDS, newGame, currentRound, pickTile, useHint,
  toggleCut, submitSplit, endRound, nextRound, accuracy, rankFor,
  multiplierFor,
} from './game.js';

const $ = (s) => document.querySelector(s);
const screen = $('#screen');
const statusEl = $('#status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // title | build | split | end
const SEED = Number(params.get('seed') || 7);
const AUTOPLAY = params.get('autoplay') === '1';

let game = null;
let phase = 'title'; // title | play | end
let secondsLeft = ROUND_SECONDS;
let timerId = null;
let feedback = '';
let lastEvent = null;
let splitCursor = 1; // SPLIT gap cursor (1..len-1), moved with ← →
let splitCursorRound = -1;

function announce(msg) { statusEl.textContent = msg; }

function fmtTime(s) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function updateHud() {
  $('#hud-round').textContent = game && phase === 'play'
    ? `Round ${game.roundIndex + 1}/${TOTAL_ROUNDS}` : 'Round –/10';
  $('#hud-score').textContent = `Score ${game ? game.score : 0}`;
  const mult = game ? multiplierFor(game.streak) : 1;
  $('#hud-streak').textContent = `Streak ×${mult}${game && game.streak ? ` (${game.streak})` : ''}`;
  $('#hud-timer').textContent = phase === 'play' ? fmtTime(secondsLeft) : '0:45';
  $('#hud-timer').classList.toggle('low', phase === 'play' && secondsLeft <= 10);
}

function startTimer() {
  stopTimer();
  secondsLeft = ROUND_SECONDS;
  if (SHOT) return; // staged screenshots freeze the clock
  timerId = setInterval(() => {
    secondsLeft--;
    updateHud();
    if (secondsLeft <= 0) {
      stopTimer();
      sfx.timeout();
      endRound(game, true);
      feedback = '⏰ Time! That round scores 0 — the word was ' + currentRound(game).word.word + '.';
      render();
      setTimeout(advance, 1800);
    }
  }, 1000);
}
function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }

function startGame() {
  game = newGame(AUTOPLAY ? 7 : undefined);
  phase = 'play';
  feedback = '';
  lastEvent = null;
  startTimer();
  render();
}

function advance() {
  if (!nextRound(game)) {
    phase = 'end';
    stopTimer();
    sfx.win();
  } else {
    feedback = '';
    lastEvent = null;
    startTimer();
  }
  render();
}

function rootLabel(root) {
  return `<span class="root-name">${root}</span><span class="root-mean">“${ROOTS[root]}”</span>`;
}

function renderTitle() {
  screen.innerHTML = `
  <section class="panel title-panel">
    <div class="logo">🔨</div>
    <h1>ROOTWRIGHT</h1>
    <p class="subtitle">Build Words from Their Bones</p>
    <p class="pitch">You never type a letter. Every word is built from <b>Greek &amp; Latin roots</b> —
    HYDRO <i>(water)</i> + PHOBIA <i>(fear)</i> = <b>HYDROPHOBIA</b> — and taken apart the same way.
    <b>43 words · 24 roots · 2 round types · 10 rounds · 45 s each.</b></p>
    <div class="howto">
      <div class="howto-col"><h3>🔨 BUILD</h3><p>Read the definition, click root tiles in order to assemble the word. Wrong tile: −25.</p></div>
      <div class="howto-col"><h3>✂️ SPLIT</h3><p>Tap <i>between</i> letters to cut a word at its root boundaries, then press Enter.</p></div>
      <div class="howto-col"><h3>🏆 SCORE</h3><p>+100 per root · +50 round bonus · streak multiplier up to ×3 · hint −40 · no lives.</p></div>
    </div>
    <button id="btn-start" class="big-btn">▶ Start building — 10 rounds</button>
    <p class="keys">Mouse: click tiles &amp; gaps · Keys: <b>1–7</b> tray tile · <b>← →</b> + <b>Space</b> split cuts · <b>Enter</b> submit split · <b>H</b> hint · <b>M</b> mute · <b>R</b> restart</p>
    <p class="bank-note">Word bank: HYDROPHOBIA · TELESCOPE · MICROSCOPE · GEOLOGY · CHRONOMETER · SYNONYM … 43 words from 24 roots.</p>
  </section>`;
  $('#btn-start').addEventListener('click', () => { sfx.click(); startGame(); });
}

function renderBuild(r) {
  const placed = r.placed.map((root) => `<span class="placed-tile">${rootLabel(root)}</span>`).join('<span class="plus">+</span>');
  const tray = r.tray.map((root, i) => {
    const used = r.used.has(i);
    const hinted = r.hinted.has(i);
    return `<button class="tile${used ? ' used' : ''}${hinted ? ' hinted' : ''}" data-i="${i}" ${used ? 'disabled' : ''}>
      <span class="key-hint">${i + 1}</span>${rootLabel(root)}</button>`;
  }).join('');
  return `
  <section class="panel">
    <div class="round-tag build-tag">🔨 BUILD — Round ${game.roundIndex + 1} of ${TOTAL_ROUNDS}</div>
    <p class="def-label">Build the word that means:</p>
    <p class="definition">“${r.def}”</p>
    <div class="assembly">${placed || '<span class="assembly-empty">click root tiles below, in order…</span>'}</div>
    <div class="tray">${tray}</div>
    <div class="round-actions">
      <button id="btn-hint" class="btn">💡 Hint (−40)</button>
      <span class="round-note">Each tile shows its root <b>and its meaning</b> — reason from meaning, not spelling.</span>
    </div>
    ${feedback ? `<p class="feedback">${feedback}</p>` : ''}
  </section>`;
}

function renderSplit(r) {
  if (splitCursorRound !== game.roundIndex) { splitCursorRound = game.roundIndex; splitCursor = 1; }
  splitCursor = Math.max(1, Math.min(r.word.word.length - 1, splitCursor));
  const letters = r.word.word.split('');
  const gaps = letters.map((ch, i) => {
    const gap = i + 1;
    const cut = r.cuts.has(gap);
    const boundary = r.boundaries.includes(gap);
    const shown = r.done ? boundary : cut;
    const cursor = !r.done && gap === splitCursor;
    return `<span class="letter">${ch}</span>` +
      (i < letters.length - 1
        ? `<button class="gap${cut ? ' cut' : ''}${r.done && boundary ? ' correct-cut' : ''}${r.done && cut && !boundary ? ' wrong-cut' : ''}${cursor ? ' cursor' : ''}" data-gap="${gap}" title="Tap to cut here">${shown ? '✂' : ''}</button>`
        : '');
  }).join('');
  const parts = r.done ? r.roots.map((root) => `<span class="part">${root} <i>(${ROOTS[root]})</i></span>`).join(' + ') : '';
  return `
  <section class="panel">
    <div class="round-tag split-tag">✂️ SPLIT — Round ${game.roundIndex + 1} of ${TOTAL_ROUNDS}</div>
    <p class="def-label">Cut this word at its root boundaries:</p>
    <div class="split-word">${gaps}</div>
    <p class="split-hint">Tap <b>between</b> letters to place a ✂ cut, tap again to remove it. Keys: <b>← →</b> move the cursor, <b>Space</b> cut, then press Enter.</p>
    ${parts ? `<p class="parts">Answer: ${parts} = <b>${r.word.word}</b></p>` : ''}
    <div class="round-actions">
      <button id="btn-submit-split" class="btn primary">✓ Check my cuts (Enter)</button>
      <button id="btn-hint-split" class="btn" disabled title="Hints are for BUILD rounds">💡 Hint — BUILD only</button>
    </div>
    ${feedback ? `<p class="feedback">${feedback}</p>` : ''}
  </section>`;
}

function renderEnd() {
  const rank = rankFor(game.score);
  const acc = accuracy(game);
  screen.innerHTML = `
  <section class="panel end-panel">
    <div class="logo">🏆</div>
    <h1>${rank}</h1>
    <p class="subtitle">You finished all ${TOTAL_ROUNDS} rounds of ROOTWRIGHT!</p>
    <div class="stats">
      <div class="stat"><span class="stat-num">${game.score}</span><span class="stat-lab">Final score</span></div>
      <div class="stat"><span class="stat-num">${game.roundsCleared}/${TOTAL_ROUNDS}</span><span class="stat-lab">Rounds cleared</span></div>
      <div class="stat"><span class="stat-num">${game.bestStreak}</span><span class="stat-lab">Best streak</span></div>
      <div class="stat"><span class="stat-num">${acc}%</span><span class="stat-lab">Accuracy</span></div>
    </div>
    <p class="rank-ladder">Apprentice → Journeyman Wordwright → Wordsmith → Rootwright → <b>Master Rootwright</b></p>
    <button id="btn-again" class="big-btn">↻ Play again (R)</button>
    <p class="keys">A fresh 10 words are drawn every game — 43 in the bank, 24 roots to master.</p>
  </section>`;
  $('#btn-again').addEventListener('click', () => { sfx.click(); startGame(); });
}

function render() {
  updateHud();
  if (phase === 'title') { renderTitle(); return; }
  if (phase === 'end') { renderEnd(); return; }
  const r = currentRound(game);
  screen.innerHTML = r.kind === 'BUILD' ? renderBuild(r) : renderSplit(r);
  screen.querySelectorAll('.tile').forEach((el) => el.addEventListener('click', () => onTile(Number(el.dataset.i))));
  const hintBtn = $('#btn-hint');
  if (hintBtn) hintBtn.addEventListener('click', onHint);
  screen.querySelectorAll('.gap').forEach((el) => el.addEventListener('click', () => {
    if (r.done) return;
    sfx.click();
    toggleCut(game, Number(el.dataset.gap));
    render();
  }));
  const sub = $('#btn-submit-split');
  if (sub) sub.addEventListener('click', onSubmitSplit);
}

function clampNote(deducted, penalty) {
  return deducted < penalty ? ` (only −${deducted} applied — score stays 0, it never goes below zero)` : '';
}

function onTile(i) {
  const ev = pickTile(game, i);
  if (ev.type === 'noop') return;
  if (ev.type === 'correct') { sfx.correct(); feedback = `✓ ${ev.root} — “${ROOTS[ev.root]}” snaps in! +${ev.pts} (×${ev.mult}).`; announce(feedback); render(); }
  else if (ev.type === 'wrong') { sfx.wrong(); feedback = `✗ ${ev.root} means “${ROOTS[ev.root]}” — not the next root. −25${clampNote(ev.deducted, 25)}, streak reset.`; announce(feedback); render(); }
  else if (ev.type === 'clear') {
    sfx.clear();
    feedback = `🎉 ${currentRound(game).word.word} complete! +${ev.pts} + ${ev.bonus} round bonus.`;
    announce(feedback);
    stopTimer();
    render();
    setTimeout(advance, 1700);
  }
}

function onHint() {
  const ev = useHint(game);
  if (ev.type === 'noop') return;
  sfx.hint();
  feedback = `💡 Hint: the next root is ${ev.root} (“${ROOTS[ev.root]}”). −40${clampNote(ev.deducted, 40)}.`;
  announce(feedback);
  render();
}

function onSubmitSplit() {
  const ev = submitSplit(game);
  if (ev.type === 'noop') return;
  const r = currentRound(game);
  if (ev.type === 'clear') {
    sfx.clear();
    feedback = `🎉 Perfect split! ${r.roots.join(' + ')} — +${ev.pts} (×${ev.mult}).`;
  } else {
    sfx.wrong();
    const parts = r.roots.map((root) => `${root} (“${ROOTS[root]}”)`).join(' + ');
    feedback = `✗ ${ev.wrong} wrong cut${ev.wrong === 1 ? '' : 's'}, ${ev.missed} missed. The true roots: ${parts}. −25${clampNote(ev.deducted, 25)}.`;
  }
  announce(feedback);
  stopTimer();
  render();
  setTimeout(advance, 2600);
}

function toggleHelp(show) {
  $('#help-overlay').classList.toggle('hidden', !show);
}

document.addEventListener('keydown', (e) => {
  if (e.key === '?' || (e.key.toLowerCase() === 'h' && phase !== 'play')) {
    if (e.key === '?') { toggleHelp($('#help-overlay').classList.contains('hidden')); return; }
  }
  if (e.key.toLowerCase() === 'm') { setMuted(!isMuted()); $('#btn-sound').textContent = isMuted() ? '♪̸' : '♪'; return; }
  if (e.key.toLowerCase() === 'r') { stopTimer(); toggleHelp(false); phase = 'title'; game = null; feedback = ''; renderTitle(); updateHud(); return; }
  if (phase !== 'play' || !game) {
    if (e.key === 'Enter' && phase === 'title') startGame();
    return;
  }
  const r = currentRound(game);
  if (e.key.toLowerCase() === 'h' && r.kind === 'BUILD') { onHint(); return; }
  if (r.kind === 'BUILD' && /^[1-7]$/.test(e.key)) { onTile(Number(e.key) - 1); return; }
  if (r.kind === 'SPLIT') {
    if (e.key === 'ArrowLeft') { splitCursor = Math.max(1, splitCursor - 1); render(); return; }
    if (e.key === 'ArrowRight') { splitCursor = Math.min(currentRound(game).word.word.length - 1, splitCursor + 1); render(); return; }
    if (e.key === ' ') { e.preventDefault(); if (!r.done) { sfx.click(); toggleCut(game, splitCursor); render(); } return; }
  }
  if (r.kind === 'SPLIT' && e.key === 'Enter') { onSubmitSplit(); }
});

$('#btn-help').addEventListener('click', () => toggleHelp(true));
$('#btn-close-help').addEventListener('click', () => toggleHelp(false));
$('#help-overlay').addEventListener('click', (e) => { if (e.target.id === 'help-overlay') toggleHelp(false); });
$('#btn-sound').addEventListener('click', () => { setMuted(!isMuted()); $('#btn-sound').textContent = isMuted() ? '♪̸' : '♪'; });

// ---- deterministic screenshot staging (?shot=title|build|split|end) ----
function stageShot() {
  const bank = checkBank();
  if (bank.bad.length) { screen.innerHTML = `<p class="feedback">Word bank error: ${bank.bad.join(', ')}</p>`; return; }
  if (SHOT === 'title') { phase = 'title'; render(); return; }
  game = newGame(SEED);
  phase = 'play';
  if (SHOT === 'build') {
    game.roundIndex = game.rounds.findIndex((r) => r.kind === 'BUILD');
    pickTile(game, game.rounds[game.roundIndex].tray.indexOf(currentRound(game).roots[0]));
    feedback = `✓ ${currentRound(game).roots[0]} — “${ROOTS[currentRound(game).roots[0]]}” snaps in! +100 (×1).`;
    render();
    return;
  }
  if (SHOT === 'split') {
    // Play rounds 1..N honestly first, so the HUD shows a real played-through score.
    const target = game.rounds.findIndex((r) => r.kind === 'SPLIT');
    for (let i = 0; i < target; i++) {
      game.roundIndex = i;
      const r = game.rounds[i];
      if (r.kind === 'BUILD') r.roots.forEach((root) => pickTile(game, r.tray.indexOf(root)));
      else { r.boundaries.forEach((b) => toggleCut(game, b)); submitSplit(game); }
    }
    game.roundIndex = target;
    const r = currentRound(game);
    toggleCut(game, r.boundaries[0]);
    feedback = '';
    render();
    return;
  }
  if (SHOT === 'end') {
    // Simulate a finished game: clear every round the honest way.
    game.rounds.forEach((r, i) => {
      game.roundIndex = i;
      if (r.kind === 'BUILD') r.roots.forEach((root) => pickTile(game, r.tray.indexOf(root)));
      else { r.boundaries.forEach((b) => toggleCut(game, b)); submitSplit(game); }
    });
    game.over = true;
    phase = 'end';
    render();
    return;
  }
  phase = 'title';
  render();
}

// ---- autoplay (?autoplay=1): play a full game through the real handlers ----
async function autoplay() {
  const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
  startGame();
  window.__ROOTWRIGHT_DONE__ = null;
  while (phase === 'play') {
    const r = currentRound(game);
    if (r.done) { await sleep(300); continue; }
    if (r.kind === 'BUILD') {
      const want = r.roots[r.placed.length];
      const i = r.tray.findIndex((t, idx) => t === want && !r.used.has(idx));
      onTile(i);
      await sleep(120);
    } else {
      r.boundaries.forEach((b) => { if (!r.cuts.has(b)) toggleCut(game, b); });
      render();
      await sleep(120);
      onSubmitSplit();
      await sleep(300);
    }
    await sleep(150);
  }
  await sleep(400);
  window.__ROOTWRIGHT_DONE__ = {
    score: game.score, rank: rankFor(game.score), accuracy: accuracy(game),
    roundsCleared: game.roundsCleared, bestStreak: game.bestStreak,
    correctPicks: game.correctPicks, totalPicks: game.totalPicks,
  };
  console.log('ROOTWRIGHT_AUTOPLAY_DONE ' + JSON.stringify(window.__ROOTWRIGHT_DONE__));
}

if (SHOT) stageShot();
else if (AUTOPLAY) autoplay();
else { phase = 'title'; render(); }
