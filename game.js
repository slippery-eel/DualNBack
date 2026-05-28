'use strict';

const config = {
  trialDurationMs: 3000,
  feedbackDurationMs: 500,
  letters: ['C', 'H', 'K', 'L', 'Q', 'R', 'S', 'T'],
  totalTrials: 20,
  matchChance: 0.33,
};

const state = {
  phase: 'idle',
  n: 2,
  history: [],
  currentTrial: 0,
  visualPressed: false,
  audioPressed: false,
  score: {
    visual: { hits: 0, misses: 0, falseAlarms: 0 },
    audio:  { hits: 0, misses: 0, falseAlarms: 0 },
  },
  timerId: null,
};

// --- DOM refs ---
const cells = Array.from(document.querySelectorAll('.cell'));
const btnVisual = document.getElementById('btn-visual');
const btnAudio  = document.getElementById('btn-audio');
const btnStart  = document.getElementById('btn-start');
const nSelect   = document.getElementById('n-select');
const trialCounter = document.getElementById('trial-counter');
const resultsPanel = document.getElementById('results');
const btnRestart   = document.getElementById('btn-restart');
const scoreEls = {
  visHits:   document.getElementById('vis-hits'),
  visMisses: document.getElementById('vis-misses'),
  visFa:     document.getElementById('vis-fa'),
  audHits:   document.getElementById('aud-hits'),
  audMisses: document.getElementById('aud-misses'),
  audFa:     document.getElementById('aud-fa'),
};

// --- Audio ---
function speak(letter) {
  const utt = new SpeechSynthesisUtterance(letter);
  utt.lang = 'en-US';
  utt.rate = 0.5;
  utt.pitch = 1.1;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utt);
}

// --- Trial generation ---
function generateTrial(history, n, matchChance) {
  const nBack = history.length >= n ? history[history.length - n] : null;

  let position, letter;

  if (nBack && Math.random() < matchChance) {
    position = nBack.position;
  } else {
    do { position = Math.floor(Math.random() * 8); }
    while (nBack && position === nBack.position);
  }

  if (nBack && Math.random() < matchChance) {
    letter = nBack.letter;
  } else {
    const others = nBack
      ? config.letters.filter(l => l !== nBack.letter)
      : config.letters;
    letter = others[Math.floor(Math.random() * others.length)];
  }

  return { position, letter };
}

// --- Render ---
function renderGrid(activeCell) {
  cells.forEach((c, i) => c.classList.toggle('active', i === activeCell));
}

function clearGrid() {
  cells.forEach(c => c.classList.remove('active'));
}

function renderScore() {
  const { visual, audio } = state.score;
  scoreEls.visHits.textContent   = `${visual.hits}H`;
  scoreEls.visMisses.textContent = `${visual.misses}M`;
  scoreEls.visFa.textContent     = `${visual.falseAlarms}FA`;
  scoreEls.audHits.textContent   = `${audio.hits}H`;
  scoreEls.audMisses.textContent = `${audio.misses}M`;
  scoreEls.audFa.textContent     = `${audio.falseAlarms}FA`;
}

function renderTrialCounter() {
  trialCounter.textContent = `Trial ${state.currentTrial + 1} / ${config.totalTrials}`;
}

const POS_LABEL = ['TL','TC','TR','ML','MR','BL','BC','BR'];

function trialOutcome(match, pressed) {
  if (match  &&  pressed) return { label: 'Hit',  cls: 'outcome-hit' };
  if (match  && !pressed) return { label: 'Miss', cls: 'outcome-miss' };
  if (!match &&  pressed) return { label: 'FA',   cls: 'outcome-fa' };
  return { label: '·', cls: 'outcome-cr' };
}

function renderResults() {
  const fmt = (s) => {
    const total = s.hits + s.misses + s.falseAlarms;
    const pct = total > 0 ? Math.round((s.hits / total) * 100) : '—';
    return [s.hits, s.misses, s.falseAlarms, total > 0 ? `${pct}%` : '—'];
  };

  const fillRow = (rowEl, vals) => {
    const tds = rowEl.closest('tr').querySelectorAll('td');
    vals.forEach((v, i) => { tds[i + 1].textContent = v; });
  };

  fillRow(document.getElementById('results-visual'), fmt(state.score.visual));
  fillRow(document.getElementById('results-audio'),  fmt(state.score.audio));

  // Build trial-by-trial log
  const log = document.getElementById('trial-log');
  log.innerHTML = '';

  const table = document.createElement('table');
  table.id = 'log-table';
  table.innerHTML = `<thead><tr>
    <th>#</th><th>Letter</th><th>Position</th>
    <th>A (Position)</th><th>L (Letter)</th>
  </tr></thead>`;
  const tbody = document.createElement('tbody');

  state.history.forEach((t, i) => {
    const tr = document.createElement('tr');
    const warmup = i < state.n;

    let visCell, audCell;
    if (warmup) {
      visCell = `<td class="outcome-warmup">warmup</td>`;
      audCell = `<td class="outcome-warmup">warmup</td>`;
    } else {
      const vis = trialOutcome(t.visualMatch, t.visualPressed);
      const aud = trialOutcome(t.audioMatch,  t.audioPressed);
      visCell = `<td class="${vis.cls}">${vis.label}</td>`;
      audCell = `<td class="${aud.cls}">${aud.label}</td>`;
    }

    tr.innerHTML = `
      <td>${i + 1}</td>
      <td class="log-letter">${t.letter}</td>
      <td class="log-pos">${POS_LABEL[t.position]}</td>
      ${visCell}${audCell}
    `;
    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  log.appendChild(table);
  resultsPanel.classList.remove('hidden');
}

// --- Scoring ---
function scoreTrial() {
  const current = state.history[state.currentTrial];
  current.visualPressed = state.visualPressed;
  current.audioPressed  = state.audioPressed;

  if (state.currentTrial < state.n) return;

  const nBack = state.history[state.currentTrial - state.n];
  const visualMatch = current.position === nBack.position;
  const audioMatch  = current.letter   === nBack.letter;

  current.visualMatch = visualMatch;
  current.audioMatch  = audioMatch;

  const score = (match, pressed, bucket) => {
    if (match && pressed)   bucket.hits++;
    else if (match)         bucket.misses++;
    else if (pressed)       bucket.falseAlarms++;
  };

  score(visualMatch, state.visualPressed, state.score.visual);
  score(audioMatch,  state.audioPressed,  state.score.audio);
}

// --- Feedback ---
function applyFeedbackClass(btn, match, pressed) {
  if (!match && !pressed) return;
  btn.classList.add(match === pressed || (match && pressed) ? 'correct' : 'incorrect');
  if (match && !pressed)  btn.classList.add('incorrect');
  if (!match && pressed)  btn.classList.add('incorrect');
  if (match && pressed)   { btn.classList.remove('incorrect'); btn.classList.add('correct'); }
}

function showFeedback() {
  state.phase = 'feedback';
  clearGrid();

  btnVisual.classList.remove('pressed');
  btnAudio.classList.remove('pressed');

  if (state.currentTrial >= state.n) {
    const current = state.history[state.currentTrial];
    const nBack   = state.history[state.currentTrial - state.n];
    const visMatch = current.position === nBack.position;
    const audMatch = current.letter   === nBack.letter;

    if (visMatch || state.visualPressed) {
      btnVisual.classList.add(visMatch && state.visualPressed ? 'correct' : 'incorrect');
    }
    if (audMatch || state.audioPressed) {
      btnAudio.classList.add(audMatch && state.audioPressed ? 'correct' : 'incorrect');
    }
  }

  state.timerId = setTimeout(() => {
    btnVisual.classList.remove('correct', 'incorrect');
    btnAudio.classList.remove('correct', 'incorrect');

    state.currentTrial++;

    if (state.currentTrial >= config.totalTrials) {
      endGame();
    } else {
      nextTrial();
    }
  }, config.feedbackDurationMs);
}

// --- Trial lifecycle ---
function nextTrial() {
  state.phase = 'playing';
  state.visualPressed = false;
  state.audioPressed  = false;

  renderTrialCounter();

  const trial = generateTrial(state.history, state.n, config.matchChance);
  state.history.push(trial);

  renderGrid(trial.position);
  speak(trial.letter);

  state.timerId = setTimeout(() => {
    scoreTrial();
    showFeedback();
  }, config.trialDurationMs);
}

// --- Game control ---
function startGame() {
  state.phase = 'playing';
  state.n = parseInt(nSelect.value, 10);
  state.history = [];
  state.currentTrial = 0;
  state.visualPressed = false;
  state.audioPressed  = false;
  state.score = {
    visual: { hits: 0, misses: 0, falseAlarms: 0 },
    audio:  { hits: 0, misses: 0, falseAlarms: 0 },
  };

  resultsPanel.classList.add('hidden');
  btnVisual.disabled = false;
  btnAudio.disabled  = false;
  nSelect.disabled   = true;
  btnStart.textContent = 'Stop';
  btnStart.classList.remove('hidden');

  renderScore();
  nextTrial();
}

function endGame() {
  state.phase = 'results';
  clearGrid();
  btnVisual.disabled = true;
  btnAudio.disabled  = true;
  nSelect.disabled   = false;
  btnStart.classList.add('hidden');
  trialCounter.textContent = `Done — ${config.totalTrials} trials`;
  renderScore();
  renderResults();
}

function stopGame() {
  clearTimeout(state.timerId);
  state.phase = 'idle';
  clearGrid();
  btnVisual.disabled = true;
  btnAudio.disabled  = true;
  btnVisual.classList.remove('pressed', 'correct', 'incorrect');
  btnAudio.classList.remove('pressed', 'correct', 'incorrect');
  nSelect.disabled   = false;
  btnStart.textContent = 'Start';
  btnStart.classList.remove('hidden');
  trialCounter.textContent = 'Trial — / —';
}

// --- Input ---
function handleKeyDown(e) {
  if (state.phase !== 'playing') return;
  const key = e.key.toLowerCase();

  if (key === 'a' && !state.visualPressed) {
    state.visualPressed = true;
    btnVisual.classList.add('pressed');
  } else if (key === 'l' && !state.audioPressed) {
    state.audioPressed = true;
    btnAudio.classList.add('pressed');
  }
}

// --- Init ---
function initGame() {
  document.addEventListener('keydown', handleKeyDown);

  btnVisual.addEventListener('click', () => {
    if (state.phase !== 'playing' || state.visualPressed) return;
    state.visualPressed = true;
    btnVisual.classList.add('pressed');
  });

  btnAudio.addEventListener('click', () => {
    if (state.phase !== 'playing' || state.audioPressed) return;
    state.audioPressed = true;
    btnAudio.classList.add('pressed');
  });

  btnStart.addEventListener('click', () => {
    if (state.phase === 'idle') {
      startGame();
    } else {
      stopGame();
    }
  });

  btnRestart.addEventListener('click', () => startGame());
}

document.addEventListener('DOMContentLoaded', initGame);
