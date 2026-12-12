import { findDeduction, generatePuzzle, inspect, LEVELS } from './engine.js';

const $ = id => document.getElementById(id);
const challenge = window.PocketChallenge;
const date = PocketDay.today();
const prefix = 'room-for-play:neon:';
const statsKey = prefix + 'stats';
const instructionsKey = 'pocket-playroom:instructions:v2:binario';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const cycle = [null, 0, 1];
const legacyVariants = ['balanced-v1', 'balanced-v2'];
let round, puzzle, state, cells, key, info, stats, neon;
let history = [], flagged = new Set(), hintIndex = null;
let errorTimer, surgeTimer, clockStart = null, savedSecond = -1, activePage = true;

function read(key, legacy = false) {
  try { return JSON.parse(legacy ? challenge.storage.legacyItem(key) : challenge.storage.getItem(key)); }
  catch { return null; }
}

function write(key, value) {
  try { challenge.storage.setItem(key, JSON.stringify(value)); }
  catch {
    $('storage-notice').textContent = 'Browser saving is unavailable. You can still play this visit.';
    $('storage-notice').hidden = false;
  }
}

function validCount(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= 1000000000 ? value : 0;
}

function legacyBoard(board, size) {
  if (!Array.isArray(board) || board.length !== size ||
      board.some(row => !Array.isArray(row) || row.length !== size)) return null;
  return board.flat().map(v => v === 'C' ? 0 : v === 'M' ? 1 : v);
}

function hydrate(saved) {
  const initial = { board: [...puzzle.clues], elapsed: 0, started: false, hinted: new Set(), moves: 0, completed: false };
  if (!saved || saved.difficulty !== puzzle.variant) return initial;
  const board = oldRules() ? legacyBoard(saved.board, puzzle.size) : saved.board;
  if (!Array.isArray(board) || board.length !== initial.board.length ||
      board.some((v, i) => !cycle.includes(v) || (puzzle.clues[i] !== null && puzzle.clues[i] !== v))) return initial;
  return {
    ...initial, board, elapsed: validCount(saved.elapsed), started: saved.started === true,
    hinted: new Set((Array.isArray(saved.hinted) ? saved.hinted : [])
      .filter(i => Number.isInteger(i) && i >= 0 && i < board.length && puzzle.clues[i] === null)),
    moves: validCount(saved.moves), completed: saved.completed === true && inspect(board, puzzle).solved,
  };
}

function oldRules() { return puzzle.variant !== 'wired-v3'; }

function persist() {
  const { board, elapsed, started, hinted, moves, completed } = state;
  const saved = oldRules() ? {
    board: Array.from({ length: puzzle.size }, (_, r) => board.slice(r * puzzle.size, (r + 1) * puzzle.size)
      .map(v => v === null ? null : v === 0 ? 'C' : 'M')),
    moves,
  } : { board, elapsed: Math.round(elapsed), started, hinted: [...hinted] };
  write(key, { ...saved, completed, difficulty: puzzle.variant });
}

const clock = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const seconds = () => Math.floor(state.elapsed / 1000) + state.hinted.size * 30;

function advanceClock() {
  const now = performance.now();
  if (clockStart !== null) state.elapsed += now - clockStart;
  clockStart = !oldRules() && state.started && !state.completed && activePage && !document.hidden ? now : null;
}

function startClock() {
  if (oldRules()) return;
  state.started = true;
  advanceClock();
  updateStats();
}

function changeVisibility() {
  if (!checkDate() || !state) return;
  advanceClock();
  updateStats();
  if (state.started) persist();
}

function streak() {
  const days = new Set(stats.days);
  let day = days.has(date) ? date : PocketDay.previous(date);
  let length = 0;
  while (days.has(day)) {
    length++;
    day = PocketDay.previous(day);
  }
  return length;
}

function updateStats() {
  $('score').textContent = oldRules() ? state.moves : clock(seconds());
  $('hints').textContent = state.hinted.size;
  $('lit').textContent = `${info.linesLit}/${puzzle.size * 2}`;
  $('streak').textContent = streak();
}

function name() { return neon ? 'Neon Logic' : 'Binario'; }
function valueName(value) { return neon ? (value === 0 ? 'Cyan' : 'Magenta') : String(value); }
function position(index) { return `row ${Math.floor(index / puzzle.size) + 1}, column ${index % puzzle.size + 1}`; }
function status(message) { $('status').textContent = message; }

function createBoard() {
  const board = $('board');
  const size = puzzle.size;
  board.style.setProperty('--size', size);
  board.dataset.size = size;
  board.setAttribute('aria-label', `${round === 'extra' ? 'Extra' : 'Daily'} puzzle, ${size} rows and columns`);
  const wireLabels = puzzle.clues.map(() => []);
  const outgoing = new Map();
  for (const wire of puzzle.wires) {
    const { a, b, same } = wire;
    const kind = same ? 'solid wire, must match' : 'broken wire, must differ from';
    wireLabels[a].push(`${kind} ${position(b)}`);
    wireLabels[b].push(`${kind} ${position(a)}`);
    if (!outgoing.has(a)) outgoing.set(a, []);
    outgoing.get(a).push(wire);
  }
  cells = puzzle.clues.map((clue, i) => {
    const button = document.createElement('button');
    const mark = document.createElement('span');
    button.type = 'button';
    button.className = clue === null ? 'cell' : 'cell fixed';
    button.dataset.cell = i;
    button.style.setProperty('--diagonal', Math.floor(i / size) + i % size);
    mark.className = 'mark';
    mark.setAttribute('aria-hidden', 'true');
    button.append(mark);
    for (const { b, same } of outgoing.get(i) || []) {
      const line = document.createElement('span');
      line.className = `wire ${b === i + size ? 'vertical' : 'horizontal'} ${same ? 'solid' : 'broken'}`;
      line.setAttribute('aria-hidden', 'true');
      button.append(line);
    }
    button.addEventListener('click', () => tap(i));
    return { button, mark, wires: wireLabels[i] };
  });
  board.replaceChildren(...cells.map(cell => cell.button));
}

function render() {
  cells.forEach(({ button, mark, wires }, i) => {
    const v = state.board[i];
    const fixed = puzzle.clues[i] !== null;
    button.dataset.value = v ?? '';
    mark.textContent = !neon && v !== null ? v : '';
    button.disabled = fixed || state.completed;
    button.classList.toggle('lit', info.lit.has(i));
    button.classList.toggle('hinted', hintIndex === i);
    button.classList.toggle('error', flagged.has(i));
    if (flagged.has(i)) button.setAttribute('aria-invalid', 'true');
    else button.removeAttribute('aria-invalid');
    const label = [position(i), v === null ? (neon ? 'unlit' : 'blank') : valueName(v)];
    if (fixed) label.push('starting tile');
    button.setAttribute('aria-label', [...label, ...wires].join(', '));
  });
  $('undo').disabled = !history.length || state.completed;
  $('hint').disabled = state.completed;
  $('restart').disabled = state.completed;
  $('results').hidden = !state.completed;
  const extraSave = round === 'daily' && savedRound('extra');
  $('extra').textContent = round === 'extra' ? '← Back to daily puzzle'
    : extraSave?.completed ? 'View extra round' : extraSave ? 'Resume extra round' : 'Extra round';
  updateStats();
}

function applyMode() {
  document.documentElement.classList.toggle('classic', !neon);
  document.title = `${name()} · Pocket Playroom Testing`;
  $('title').textContent = name();
  $('mode').setAttribute('aria-checked', String(neon));
  $('mode').textContent = neon ? 'Neon Logic: On' : 'Neon Logic: Off';
  $('rules-title').textContent = `How to play ${name()}`;
  const values = neon ? 'Cyan tiles and Magenta tiles' : 'zeros and ones';
  $('balance-rule').textContent = `Each row and column needs ${puzzle.size / 2} of each: ${values}.`;
  $('cycle-rule').textContent = neon ? 'Tap to cycle unlit → Cyan → Magenta → unlit. Starting tiles stay fixed.'
    : 'Tap to cycle blank → 0 → 1 → blank. Starting tiles stay fixed.';
  if (state.completed) updateResult();
  render();
}

function updateErrors() {
  clearTimeout(errorTimer);
  info = inspect(state.board, puzzle);
  flagged = new Set([...flagged].filter(i => info.errors.has(i)));
  if (!info.errors.size) return;
  errorTimer = setTimeout(() => {
    flagged = new Set(info.errors);
    status('Check the outlined tiles.');
    render();
  }, 1000);
}

function checkDate() {
  if (PocketDay.today() === date) return true;
  location.reload();
  return false;
}

function savedRound(which) {
  const saveKey = prefix + (which === 'extra' ? 'extra:' : '') + date;
  const test = read(saveKey);
  if (test) return test;
  const legacy = read(saveKey, true);
  return legacyVariants.includes(legacy?.difficulty) ? legacy : null;
}

function load(which) {
  clearTimeout(errorTimer);
  clearTimeout(surgeTimer);
  clockStart = null;
  savedSecond = -1;
  round = which;
  key = prefix + (round === 'extra' ? 'extra:' : '') + date;
  const saved = savedRound(round);
  const variant = challenge.incoming
    ? challenge.incoming.variant ?? 'balanced-v2'
    : legacyVariants.includes(saved?.difficulty) ? saved.difficulty : 'wired-v3';
  puzzle = generatePuzzle(date, round, variant);
  challenge.setVariant(variant);
  state = hydrate(saved);
  history = [];
  flagged = new Set();
  hintIndex = null;
  $('complete').close();
  $('board').classList.remove('surge');
  $('levels').hidden = oldRules();
  $('legacy-banner').hidden = !oldRules() || Boolean(challenge.incoming);
  $('score-label').textContent = oldRules() ? 'Moves' : 'Time';
  $('hint-stat').hidden = oldRules();
  $('hint').textContent = oldRules() ? 'Hint' : 'Hint (+30 sec)';
  $('time-rule').hidden = oldRules();
  $('wire-key').hidden = !puzzle.wires.length;
  $('extra').hidden = Boolean(challenge.incoming) || (oldRules() && !neon && round !== 'extra');
  createBoard();
  [...$('levels').children].forEach((node, i) => {
    if (LEVELS[i] === puzzle.level) node.setAttribute('aria-current', 'true');
    else node.removeAttribute('aria-current');
  });
  updateErrors();
  if (info.solved) state.completed = true;
  if (challenge.incoming || challenge.invalid) {
    $('challenge-banner').hidden = false;
    $('challenge-banner').textContent = challenge.incoming ?
      `Beat ${oldRules() ? `${challenge.incoming.target} moves` : clock(challenge.incoming.target)} · ${date} · ${round === 'extra' ? 'Extra round' : 'Daily puzzle'}`
      : 'This challenge link is unavailable. Today’s puzzle is open.';
  }
  status(state.completed ? 'Circuit complete.' : oldRules() ? 'Choose an empty tile to begin.'
    : state.started ? 'Continue your saved puzzle.' : 'Timer starts on your first tap or hint.');
  applyMode();
  advanceClock();
}

function tap(i) {
  if (state.completed || puzzle.clues[i] !== null || !checkDate()) return;
  startClock();
  hintIndex = null;
  history.push({ index: i, prior: state.board[i], moves: state.moves });
  state.board[i] = cycle[(cycle.indexOf(state.board[i]) + 1) % cycle.length];
  if (oldRules()) state.moves++;
  window.roomHaptic();
  status('');
  updateErrors();
  if (info.solved) {
    finish();
    return;
  }
  persist();
  render();
}

function explain(step) {
  const line = `${step.axis === 0 ? 'Row' : 'Column'} ${step.line + 1}`;
  const value = valueName(step.value);
  switch (step.rule) {
    case 'wrong': return 'This tile is incorrect; clear it and try again.';
    case 'wire': return `The ${step.same ? 'solid wire means this tile matches' : 'broken wire means this tile differs from'} ${position(step.partner)}.`;
    case 'triple': return `Put ${value} here to prevent three identical tiles in a row.`;
    case 'balance': return `${line} already has ${puzzle.size / 2} of the other value, so this tile must be ${value}.`;
    case 'pattern': return `Every pattern that fits ${line.toLowerCase()} puts ${value} in this tile.`;
    case 'duplicate': return `To keep ${line.toLowerCase()} different from completed ${step.axis === 0 ? 'rows' : 'columns'}, this tile must be ${value}.`;
  }
}

function hint() {
  if (state.completed || !checkDate()) return;
  startClock();
  const wrong = state.board.findIndex((v, i) => v !== null && v !== puzzle.solution[i]);
  const step = wrong === -1 ? findDeduction(state.board, puzzle) : { rule: 'wrong', index: wrong };
  if (step) {
    hintIndex = step.index;
    state.hinted.add(step.index);
    status(explain(step));
  } else status('No hint is available for this position.');
  persist();
  render();
}

function undo() {
  if (state.completed || !history.length || !checkDate()) return;
  advanceClock();
  const { index, prior, moves } = history.pop();
  state.board[index] = prior;
  state.moves = moves;
  hintIndex = null;
  updateErrors();
  status('');
  persist();
  render();
}

function restart() {
  if (state.completed || !checkDate() || !confirm('Restart this puzzle and clear your tile entries?')) return;
  advanceClock();
  history = [];
  state.board = [...puzzle.clues];
  state.moves = 0;
  hintIndex = null;
  updateErrors();
  status(oldRules() ? 'Puzzle restarted.' : 'Puzzle restarted. Time and hints are kept.');
  persist();
  render();
}

function resultText() {
  const edition = oldRules() ? 'Classic puzzle' : puzzle.level.name;
  const title = `${name()} · ${date} · ${edition}${round === 'extra' ? ' · Extra round' : ''}`;
  const score = oldRules() ? `${state.moves} moves`
    : [clock(seconds()), `${state.hinted.size} ${state.hinted.size === 1 ? 'hint' : 'hints'}`,
      state.hinted.size ? null : 'Clean circuit'].filter(Boolean).join(' · ');
  const suffix = round === 'daily' ? ` · ${streak()} day streak` : '';
  const grid = Array.from({ length: puzzle.size }, (_, r) =>
    puzzle.clues.slice(r * puzzle.size, (r + 1) * puzzle.size)
      .map((clue, c) => clue !== null ? '⬛' : state.hinted.has(r * puzzle.size + c) ? '⬜' : '🟨').join(''));
  return [title, score + suffix, '', ...grid].join('\n');
}

function updateResult() {
  $('complete-title').textContent = !oldRules() && !state.hinted.size ? 'Clean circuit' : 'Circuit complete';
  $('summary').textContent = resultText();
}

function showResult() {
  if (!state.completed || $('complete').open) return;
  updateResult();
  const image = $('postgame-ad').querySelector('img[data-src]');
  if (image) {
    image.src = image.dataset.src;
    image.removeAttribute('data-src');
  }
  $('complete').showModal();
}

function finish() {
  advanceClock();
  state.completed = true;
  clockStart = null;
  flagged.clear();
  hintIndex = null;
  clearTimeout(errorTimer);
  if (round === 'daily' && !challenge.incoming) {
    window.roomComplete('binario', date);
    if (!stats.days.includes(date)) stats.days.push(date);
    write(statsKey, stats);
    window.celebrateStreak('binario', date, streak(), $('complete'));
  }
  persist();
  status('Circuit complete.');
  render();
  if (reduceMotion.matches) showResult();
  else {
    $('board').classList.add('surge');
    surgeTimer = setTimeout(() => {
      $('board').classList.remove('surge');
      showResult();
    }, (puzzle.size - 1) * 70 + 290);
  }
}

window.roomHaptic = () => { try { navigator.vibrate?.(8); } catch {} };
window.roomComplete = (id, day) => {
  if (challenge.incoming) return;
  write('room-for-play:completed:' + id, day);
  if (parent !== window) parent.postMessage({ type: 'room:completed', id, date: day }, location.origin);
};

const prior = challenge.incoming ? null : read(statsKey, true);
const testingStats = challenge.incoming ? null : read(statsKey);
const days = [prior?.days, testingStats?.days].filter(Array.isArray).flat();
stats = { ...prior, ...testingStats, days: [...new Set(days.filter(day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= date))] };
const preferences = read('room-for-play:night', true);
neon = read(prefix + 'mode') ?? preferences?.overrides?.binario ?? preferences?.global ?? read(prefix + 'mode', true) ?? true;
if (challenge.incoming && challenge.incoming.variant !== 'wired-v3') neon = true;

for (const level of LEVELS) {
  const item = document.createElement('div');
  const days = document.createElement('span');
  item.className = 'level';
  item.textContent = level.name;
  days.textContent = level.days;
  item.append(days);
  $('levels').append(item);
}

$('mode').disabled = Boolean(challenge.incoming && challenge.incoming.variant !== 'wired-v3');
$('mode').onclick = () => {
  neon = !neon;
  write(prefix + 'mode', neon);
  $('extra').hidden = Boolean(challenge.incoming) || (oldRules() && !neon && round !== 'extra');
  applyMode();
};
$('extra').onclick = () => {
  if (!checkDate()) return;
  advanceClock();
  if (state.started || oldRules() && state.moves || state.completed) persist();
  load(round === 'daily' ? 'extra' : 'daily');
};
$('undo').onclick = undo;
$('hint').onclick = hint;
$('restart').onclick = restart;
$('results').onclick = showResult;
$('instructions').onclick = () => $('rules').showModal();
$('close-rules').onclick = () => { write(instructionsKey, true); $('rules').close(); };
$('close-complete').onclick = () => $('complete').close();
$('challenge-form').onsubmit = event => {
  event.preventDefault();
  try { location.assign(challenge.previewLink($('challenge-url').value.trim())); }
  catch { $('challenge-error').hidden = false; }
};

try {
  load(challenge.incoming?.mode ?? 'daily');
  window.PocketShare.install({
    id: 'binario', title: 'Binario / Neon Logic', container: '#complete', button: '#share',
    ad: '#postgame-ad', back: '#close-complete', result: resultText,
    challenge: () => state.completed ? { day: date, mode: round, variant: puzzle.variant, value: oldRules() ? state.moves : seconds() } : null,
  });
  if (!challenge.incoming && !read(instructionsKey)) $('rules').showModal();
} catch (error) {
  console.error(error);
  status('This puzzle could not load. Refresh to try again.');
}

document.addEventListener('visibilitychange', changeVisibility);
window.addEventListener('pagehide', () => { activePage = false; changeVisibility(); });
window.addEventListener('pageshow', () => { activePage = true; changeVisibility(); });
window.addEventListener('focus', checkDate);
setInterval(() => {
  if (!state || !checkDate() || clockStart === null) return;
  advanceClock();
  updateStats();
  const value = Math.floor(state.elapsed / 1000);
  if (value !== savedSecond) {
    savedSecond = value;
    persist();
  }
}, 500);
