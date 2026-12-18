import { generatePuzzle as generateLegacy, mulberry32 } from '../../games/binario/engine.js';

export const LEVELS = [
  { name: 'Spark', days: 'Mon–Tue', size: 6, wires: 0, logic: 1 },
  { name: 'Current', days: 'Wed–Thu', size: 6, wires: 6, logic: 1 },
  { name: 'Surge', days: 'Fri', size: 6, wires: 6, logic: 3 },
  { name: 'Overload', days: 'Sat–Sun', size: 8, wires: 10, logic: 3 },
];

const indexList = n => Array.from({ length: n }, (_, i) => i);
const models = new Map();

export function levelFor(date) {
  const day = new Date(date + 'T12:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(+day) || day.toISOString().slice(0, 10) !== date) {
    throw new RangeError('Invalid puzzle date');
  }
  return LEVELS[[3, 0, 0, 1, 1, 2, 3][day.getUTCDay()]];
}

function model(size) {
  if (models.has(size)) return models.get(size);
  const positions = indexList(size);
  const rows = positions.map(r => positions.map(c => r * size + c));
  const cols = positions.map(c => positions.map(r => r * size + c));
  const patterns = indexList(2 ** size).map(mask => positions.map(i => (mask >> i) & 1))
    .filter(line => line.reduce((sum, v) => sum + v, 0) === size / 2 &&
      line.every((v, i) => i < 2 || v !== line[i - 1] || v !== line[i - 2]));
  const edges = [...rows, ...cols].flatMap(line => line.slice(1).map((b, i) => [line[i], b]));
  const result = { rows, cols, patterns, edges };
  models.set(size, result);
  return result;
}

function shuffled(items, rng) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function dateSeed(date) {
  let hash = 2166136261;
  for (const char of date) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function solutionFor(size, rng) {
  const { patterns } = model(size);
  const orders = indexList(size).map(() => shuffled(patterns, rng));
  const columns = indexList(size).map(() => []);
  const ones = columns.map(() => 0);
  const rows = [];
  function search() {
    const r = rows.length;
    if (r === size) return new Set(columns.map(line => line.join(''))).size === size;
    for (const pattern of orders[r]) {
      if (rows.includes(pattern) || pattern.some((bit, c) => {
        const sum = ones[c] + bit;
        return sum > size / 2 || r + 1 - sum > size / 2 ||
          (r >= 2 && columns[c][r - 1] === bit && columns[c][r - 2] === bit);
      })) continue;
      rows.push(pattern);
      pattern.forEach((v, c) => { columns[c].push(v); ones[c] += v; });
      if (search()) return true;
      rows.pop();
      pattern.forEach((v, c) => { columns[c].pop(); ones[c] -= v; });
    }
    return false;
  }
  if (!search()) throw new Error('Could not construct a solution');
  return rows.flat();
}

function prepare(size, wires) {
  const { rows, cols, patterns } = model(size);
  return {
    size, wires, patterns,
    axes: [rows, cols].map(lines => lines.map(cells => {
      const along = [];
      for (const { a, b, same } of wires) {
        const i = cells.indexOf(a);
        const j = cells.indexOf(b);
        if (i !== -1 && j !== -1) along.push({ i, j, same });
      }
      return { cells, along };
    })),
  };
}

export function findDeduction(board, puzzle, logic = puzzle.level.logic) {
  for (const { a, b, same } of puzzle.wires) {
    if ((board[a] === null) === (board[b] === null)) continue;
    const index = board[a] === null ? a : b;
    const partner = index === a ? b : a;
    return { rule: 'wire', index, value: same ? board[partner] : 1 - board[partner], partner, same };
  }

  for (const [axis, lines] of puzzle.axes.entries()) {
    for (const [line, { cells }] of lines.entries()) {
      const values = cells.map(i => board[i]);
      const blank = values.indexOf(null);
      if (blank === -1) continue;
      for (let i = 0; i < values.length - 2; i++) {
        const three = values.slice(i, i + 3);
        const empty = three.indexOf(null);
        if (empty === -1) continue;
        const filled = three.filter(v => v !== null);
        if (filled.length === 2 && filled[0] === filled[1]) {
          return { rule: 'triple', axis, line, index: cells[i + empty], value: 1 - filled[0] };
        }
      }
      for (const v of [0, 1]) {
        if (values.filter(value => value === v).length === puzzle.size / 2) {
          return { rule: 'balance', axis, line, index: cells[blank], value: 1 - v };
        }
      }
    }
  }
  if (logic < 2) return null;

  for (const unique of logic === 3 ? [false, true] : [false]) {
    for (const [axis, lines] of puzzle.axes.entries()) {
      const done = unique ? new Set(lines.map(({ cells }) => cells.map(i => board[i]))
        .filter(line => !line.includes(null)).map(line => line.join(''))) : null;
      for (const [line, { cells, along }] of lines.entries()) {
        if (cells.every(i => board[i] !== null)) continue;
        const fit = puzzle.patterns.filter(pattern =>
          cells.every((index, i) => board[index] === null || board[index] === pattern[i]) &&
          along.every(({ i, j, same }) => (pattern[i] === pattern[j]) === same) &&
          (!done || !done.has(pattern.join(''))));
        if (!fit.length) continue;
        const forced = cells.findIndex((index, i) =>
          board[index] === null && fit.every(pattern => pattern[i] === fit[0][i]));
        if (forced !== -1) {
          return { rule: unique ? 'duplicate' : 'pattern', axis, line, index: cells[forced], value: fit[0][forced] };
        }
      }
    }
  }
  return null;
}

export function solveByDeduction(puzzle, clues = puzzle.clues, logic = puzzle.level.logic, record = true) {
  const board = [...clues];
  const steps = [];
  for (let step; (step = findDeduction(board, puzzle, logic));) {
    board[step.index] = step.value;
    if (record) steps.push(step);
  }
  return { board, steps, solved: !board.includes(null) };
}

function fromLegacy(date, round, level, variant) {
  const { clues, solution } = generateLegacy(date, round, variant === 'balanced-v1' ? 17 : 15);
  const toBits = board => board.flat().map(v => v === null ? null : Number(v === 'M'));
  return { ...prepare(6, []), date, round, level, variant, clues: toBits(clues), solution: toBits(solution) };
}

export function generatePuzzle(date, round = 'daily', variant = 'wired-v3') {
  const level = levelFor(date);
  if (variant !== 'wired-v3' || level === LEVELS[0]) {
    return fromLegacy(date, round, variant === 'wired-v3' ? level : LEVELS[0], variant);
  }
  const { size, wires: wireCount, logic } = level;
  const seed = dateSeed(date) ^ (round === 'extra' ? 0x9e3779b9 : 0);
  const daily = round === 'extra' ? generatePuzzle(date).solution.join('') : null;
  const { edges } = model(size);
  for (let attempt = 0; attempt < 512; attempt++) {
    const rng = mulberry32((seed + Math.imul(attempt, 0x85ebca6b)) >>> 0);
    const solution = solutionFor(size, rng);
    if (solution.join('') === daily) continue;
    const wires = shuffled(edges, rng).slice(0, wireCount).map(([a, b]) => ({ a, b, same: solution[a] === solution[b] }));
    const puzzle = { ...prepare(size, wires), date, round, level, variant, solution };
    const clues = [...solution];
    for (const index of shuffled(indexList(solution.length), rng)) {
      clues[index] = null;
      if (!solveByDeduction(puzzle, clues, logic, false).solved) clues[index] = solution[index];
    }
    if (level === LEVELS[2] && solveByDeduction(puzzle, clues, 2, false).solved) continue;
    return { ...puzzle, clues };
  }
  throw new Error('Unable to generate the required logic level');
}

export function inspect(board, puzzle) {
  const errors = new Set();
  const lit = new Set();
  let linesLit = 0;
  const wireErrors = new Set();
  for (const { a, b, same } of puzzle.wires) {
    if (board[a] === null || board[b] === null || (board[a] === board[b]) === same) continue;
    wireErrors.add(a);
    wireErrors.add(b);
    errors.add(a);
    errors.add(b);
  }
  for (const lines of puzzle.axes) {
    const signatures = new Map();
    const legal = [];
    for (const { cells } of lines) {
      const values = cells.map(i => board[i]);
      let valid = true;
      for (let i = 2; i < values.length; i++) {
        const v = values[i];
        if (v !== null && values[i - 1] === v && values[i - 2] === v) {
          cells.slice(i - 2, i + 1).forEach(index => errors.add(index));
          valid = false;
        }
      }
      for (const v of [0, 1]) {
        if (values.filter(value => value === v).length <= puzzle.size / 2) continue;
        cells.filter((_, i) => values[i] === v).forEach(index => errors.add(index));
        valid = false;
      }
      if (values.includes(null)) continue;
      const signature = values.join('');
      const duplicates = signatures.get(signature) || [];
      duplicates.push(cells);
      signatures.set(signature, duplicates);
      if (valid && cells.every(i => !wireErrors.has(i))) legal.push({ cells, signature });
    }
    for (const duplicates of signatures.values()) {
      if (duplicates.length > 1) duplicates.flat().forEach(index => errors.add(index));
    }
    for (const { cells, signature } of legal) {
      if (signatures.get(signature).length !== 1) continue;
      linesLit++;
      cells.forEach(index => lit.add(index));
    }
  }
  return { errors, lit, linesLit, solved: linesLit === puzzle.size * 2 };
}


export const DIFFICULTIES = {
  easy: { name: 'Easy', logic: 1, description: 'Triples, gaps, and equal counts' },
  standard: { name: 'Standard', logic: 2, description: 'Combine the possible patterns in a line' },
  advanced: { name: 'Advanced', logic: 3, description: 'Use completed lines to rule out duplicates' },
};

// Clue removal is certified by a sound deduction solver. A full deduction path
// forces every blank, establishing uniqueness without depending on guesswork.
export function generatePractice(seed, size = 6, difficulty = 'easy', withWires = false) {
  if (![4, 6, 8].includes(size) || !DIFFICULTIES[difficulty]) throw new RangeError('Invalid puzzle options');
  if (size === 4 && difficulty !== 'easy') throw new RangeError('4×4 introduces the basic deductions; choose 6×6 or 8×8 for harder play.');
  const level = DIFFICULTIES[difficulty];
  for (let attempt = 0; attempt < 120; attempt++) {
    const rng = mulberry32(dateSeed(String(seed)) ^ Math.imul(attempt + 1, 0x85ebca6b));
    const solution = solutionFor(size, rng);
    const wires = withWires ? shuffled(model(size).edges, rng).slice(0, size === 4 ? 2 : size === 6 ? 4 : 6)
      .map(([a,b]) => ({a,b,same:solution[a] === solution[b]})) : [];
    const puzzle = { ...prepare(size, wires), level, variant: 'practice-v1', solution, seed: String(seed), difficulty };
    const clues = [...solution];
    for (const index of shuffled(indexList(solution.length), rng)) {
      clues[index] = null;
      if (!solveByDeduction(puzzle, clues, level.logic, false).solved) clues[index] = solution[index];
    }
    if (level.logic > 1 && solveByDeduction(puzzle, clues, level.logic - 1, false).solved) continue;
    const activeWires = wires.filter(({a,b}) => clues[a] === null || clues[b] === null);
    if (withWires && !activeWires.length) continue;
    const finalPuzzle = { ...puzzle, ...prepare(size, activeWires), clues };
    const path = solveByDeduction(finalPuzzle);
    return { ...finalPuzzle, techniques: [...new Set(path.steps.map(step => step.rule))] };
  }
  throw new Error('Could not create that difficulty. Please try a new puzzle.');
}
