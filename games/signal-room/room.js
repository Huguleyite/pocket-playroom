"use strict";

// Each relay is [column, row, width, height, switched on, belongs to a sliding row].
const levels = [
  {
    name: "First light", objective: "Switch on the dark relay to close the gap.", moves: 2,
    source: [0, 2], receiver: [6, 2],
    relays: [[1, 2, 2, 1], [3, 2, 1, 1, false], [4, 2, 2, 1], [1, 4, 1, 1], [4, 0, 2, 1]]
  },
  {
    name: "Crossing", objective: "Slide the tall relay into the gap between the two paths.", moves: 2,
    source: [6, 2], receiver: [6, 1],
    relays: [[4, 2, 2, 1], [4, 1, 2, 1], [2, 1, 1, 2, true, true], [0, 0, 2, 1], [5, 4, 1, 1]]
  },
  {
    name: "Return line", objective: "A lit branch can still end in empty space. Find the return route.", moves: 4,
    source: [0, 3], receiver: [0, 2],
    relays: [[1, 3, 1, 1], [2, 3, 1, 1, false], [1, 2, 1, 1, false], [2, 2, 1, 1],
      [5, 2, 1, 2, true, true], [6, 1, 1, 2], [6, 3, 1, 1], [4, 1, 2, 1, false]]
  },
  {
    name: "Switchback", objective: "Trace back from the receiver before spending a move.", moves: 4,
    source: [2, 1], receiver: [6, 3],
    relays: [[3, 1, 2, 1], [6, 1, 1, 2, true, true], [2, 2, 1, 1, false], [3, 2, 2, 1],
      [0, 2, 1, 2, true, true], [2, 3, 2, 1], [4, 3, 2, 1, false],
      [0, 0, 1, 2], [1, 1, 1, 1], [1, 0, 2, 1, false], [0, 4, 3, 1]]
  },
  {
    name: "Coupled lines", objective: "Each arrow moves both marked relays. Decide which one belongs in the route.", moves: 5,
    source: [0, 1], receiver: [3, 3],
    relays: [[1, 1, 2, 1, false], [4, 1, 1, 2, true, true], [5, 1, 1, 1, false, true],
      [0, 2, 1, 2], [1, 2, 2, 1, false], [1, 3, 1, 1, false], [2, 3, 1, 1, false],
      [5, 2, 1, 2], [6, 3, 1, 1, false], [4, 4, 2, 1]]
  },
  {
    name: "Full transmission", objective: "Carry one signal across three rows. Use the free pulse to check your progress.", moves: 6,
    source: [6, 3], receiver: [0, 1],
    relays: [[4, 3, 2, 1, false], [2, 2, 1, 2, true, true], [4, 2, 1, 1, false],
      [5, 1, 1, 2, true, true], [1, 1, 2, 1, false], [3, 1, 2, 1, false],
      [0, 2, 2, 1], [0, 3, 2, 1, false], [0, 4, 2, 1]],
    preset: { 1: 1 }
  },
  ...campaignBoards.map(parseCampaignBoard),
  ...expansionBoards.map(parseCampaignBoard)
];
const campaignLength = chapterNames.length * 6;

const { width, height, makeBoard, slide, pulse } = signalCircuit;
const byId = id => document.getElementById(id);
const grid = byId("grid");
const rows = byId("rows");
const sendButton = byId("send");
const nextButton = byId("next");
const picker = byId("puzzle-select");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const progressKey = "signal-room.completed";
const expertKey = "signal-room.expert-best";
let completed = 0;
let expertBest = [];
try {
  const saved = Number(localStorage.getItem(progressKey));
  if (Number.isInteger(saved) && saved >= 0 && saved <= campaignLength) completed = saved;
} catch {
  // Progress remains available for the current session when storage is blocked.
}
try {
  const saved = JSON.parse(localStorage.getItem(expertKey));
  expertBest = levels.slice(campaignLength).map((level, i) =>
    Number.isInteger(saved?.[i]) && saved[i] > 0 && saved[i] <= level.moves ? saved[i] : null);
} catch { /* Invalid saves and blocked storage can be ignored. */ }
let levelIndex = 0;
let board, moves, startingBoard, slidingRows;
let history = [];
let busy = false;
let solved = false;
let swipe = null;
let trace = [];
const tileElements = [];
const rowButtons = [];

function addBoardElements() {
  grid.replaceChildren();
  rows.replaceChildren();
  tileElements.length = 0;
  rowButtons.length = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.style.gridArea = `${y + 1} / ${x + 1}`;
      cell.setAttribute("aria-hidden", "true");
      grid.append(cell);
    }
  }
  board.forEach((tile, index) => {
    const block = document.createElement(tile.kind === "relay" ? "button" : "div");
    if (tile.kind === "relay") {
      block.type = "button";
      block.addEventListener("click", () => toggle(index));
    } else {
      block.setAttribute("role", "img");
    }
    block.textContent = tile.symbol || (tile.sliding ? "↔" : "");
    tileElements.push(block);
    grid.append(block);
  });
  for (const y of slidingRows) {
    for (const [step, arrow, direction] of [[-1, "←", "left"], [1, "→", "right"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = arrow;
      button.dataset.row = y + 1;
      button.style.gridArea = `${y + 1} / ${step < 0 ? 1 : 2}`;
      button.setAttribute("aria-label", `Slide row ${y + 1} ${direction}`);
      button.addEventListener("click", () => shiftRow(y, step));
      rows.append(button);
      rowButtons.push({ button, y, step });
    }
  }
}

function render() {
  const locked = busy || solved;
  board.forEach((tile, index) => {
    const block = tileElements[index];
    block.className = `tile ${tile.kind}${tile.on ? "" : " off"}${trace.includes(index) ? " traced" : ""}`;
    block.style.gridArea = `${tile.y + 1} / ${tile.x + 1} / span ${tile.h} / span ${tile.w}`;
    if (tile.kind === "relay") {
      const shape = tile.h > 1 ? "Tall" : tile.w > 1 ? "Long" : "Short";
      block.disabled = locked || moves === 0;
      block.setAttribute("aria-pressed", tile.on);
      block.setAttribute("aria-label", `${tile.sliding ? "Sliding " : ""}${shape.toLowerCase()} relay, row ${tile.y + 1}, column ${tile.x + 1}`);
    } else {
      block.setAttribute("aria-label", tile.label);
    }
  });
  for (const { button, y, step } of rowButtons) {
    button.disabled = locked || moves === 0 || !slide(board, y, step);
  }
  byId("moves").textContent = moves;
  byId("undo").disabled = locked || history.length === 0;
  byId("reset").disabled = busy;
  picker.disabled = busy;
  sendButton.disabled = busy;
  sendButton.hidden = solved;
  nextButton.hidden = !solved;
}

function say(message) {
  byId("status").textContent = message;
}

function updateGoals(result) {
  const goal = byId("goal-progress");
  const dual = board.filter(tile => tile.kind === "receiver").length > 1;
  const protectedTerminal = board.some(tile => tile.kind === "protected");
  goal.hidden = !dual && !protectedTerminal;
  const parts = [];
  if (dual) parts.push(result ? result.delivered + " / " + result.required + " receivers reached" : "Both receivers required");
  if (protectedTerminal) parts.push(result ? (result.protectedHit ? "Protected terminal hit" : "Protected terminal stayed dark") : "Keep × dark");
  goal.textContent = parts.join(" · ");
}

function showExpertBest() {
  const status = byId("expert-score");
  const best = expertBest[levelIndex - campaignLength];
  status.hidden = !best;
  if (best) status.textContent = "Best: " + best + " moves · Target: " + expertTargets[levelIndex - campaignLength];
}

function loadLevel(index) {
  levelIndex = index;
  const level = levels[index];
  startingBoard = makeBoard(level);
  board = startingBoard;
  slidingRows = [...new Set(board.filter(tile => tile.sliding).map(tile => tile.y))];
  rows.hidden = slidingRows.length === 0;
  byId("console").classList.toggle("no-shifts", rows.hidden);
  moves = level.moves;
  history = [];
  trace = [];
  solved = false;
  busy = false;
  const expert = index >= campaignLength;
  byId("stage").textContent = expert
    ? "Expert · " + (index - campaignLength + 1) + " / " + expertTargets.length
    : chapterNames[Math.floor(index / 6)] + " · " + (index + 1) + " / " + campaignLength;
  byId("level-name").textContent = level.name;
  byId("objective").textContent = level.objective;
  nextButton.textContent = index === campaignLength - 1 ? "Try Expert puzzles →"
    : index === levels.length - 1 ? "Replay first puzzle" : "Next puzzle →";
  picker.value = index;
  say("Ready to send.");
  addBoardElements();
  updateGoals();
  showExpertBest();
  render();
  byId("level-name").focus({ preventScroll: true });
}

function unlockLevels() {
  const last = completed === campaignLength ? levels.length - 1 : completed;
  let group;
  for (let index = picker.options.length; index <= last; index++) {
    if (index === campaignLength) {
      group = document.createElement("optgroup");
      group.label = "Optional Expert puzzles";
      picker.append(group);
    }
    const option = document.createElement("option");
    option.value = index;
    option.textContent = (index < campaignLength ? (index + 1) : "Expert " + (index - campaignLength + 1)) + ". " + levels[index].name;
    (group || picker).append(option);
  }
}

function changeBoard(next, message) {
  history.push(board);
  board = next;
  moves--;
  trace = [];
  updateGoals();
  say(moves ? message : "Last move used. Send the pulse or undo a move.");
  render();
}

function toggle(index) {
  if (busy || solved || !moves) return;
  const on = !board[index].on;
  signalAudio.play("tap", on);
  changeBoard(board.map((tile, i) => i === index ? { ...tile, on } : tile),
    on ? "Relay switched on." : "Relay switched off.");
}

function shiftRow(row, step) {
  if (busy || solved || !moves) return;
  const shifted = slide(board, row, step);
  if (shifted) {
    signalAudio.play("slide");
    changeBoard(shifted, `Row ${row + 1} shifted ${step < 0 ? "left" : "right"}.`);
  }
  else say("That row has no room to slide in this direction.");
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function sendPulse() {
  if (busy || solved) return;
  signalAudio.play("send");
  busy = true;
  trace = [];
  say("Pulse in flight…");
  render();
  const result = pulse(board);
  const { distances } = result;
  const advanced = result.required > 1 || board.some(tile => tile.kind === "protected");
  const max = advanced ? Math.max(...distances.values()) : (distances.get(1) ?? Math.max(...distances.values()));
  for (let hop = 0; hop <= max; hop++) {
    const reached = [...distances].filter(([, distance]) => distance === hop).map(([index]) => index);
    // Reduced motion completes immediately; avoid stacking all hop sounds.
    if (hop > 0 && !reduceMotion.matches) signalAudio.play("hop");
    trace.push(...reached);
    for (const index of reached) tileElements[index].classList.add("fired");
    if (!reduceMotion.matches) await delay(135);
    for (const index of reached) {
      tileElements[index].classList.remove("fired");
      tileElements[index].classList.add("traced");
    }
  }
  if (reduceMotion.matches) await delay(320);
  solved = result.solved;
  updateGoals(result);
  signalAudio.play(solved ? "success" : "stop");
  busy = false;
  if (solved) {
    if (levelIndex === completed && levelIndex < campaignLength) {
      completed++;
      try { localStorage.setItem(progressKey, completed); } catch { /* Storage is optional. */ }
      unlockLevels();
    }
    if (levelIndex >= campaignLength) {
      const expertIndex = levelIndex - campaignLength;
      const used = levels[levelIndex].moves - moves;
      expertBest[expertIndex] = Math.min(used, expertBest[expertIndex] ?? Infinity);
      try { localStorage.setItem(expertKey, JSON.stringify(expertBest)); } catch { /* Storage is optional. */ }
      showExpertBest();
      say((expertBest.filter(Boolean).length === expertTargets.length ? "All Expert puzzles cleared. " : "Expert signal received. ") +
        (used === expertTargets[expertIndex] ? "Target met in " : "Solved in ") + used + " moves.");
    } else {
      say(levelIndex === campaignLength - 1 ? "Campaign complete. Six optional Expert puzzles are unlocked." : "Signal received.");
    }
  } else if (result.protectedHit) {
    say("The pulse hit the × terminal. Switch off or reroute that branch" + (moves ? "." : ", or undo a move."));
  } else if (result.required > 1 && result.delivered > 0) {
    say("Only one receiver lit. Reach both in the same pulse" + (moves ? "." : ", or undo a move."));
  } else {
    say(moves ? "Signal stopped. Check where the illuminated route ends." : "Signal stopped. Undo a move or reset the puzzle.");
  }
  render();
  (solved ? nextButton : sendButton).focus({ preventScroll: true });
}

const confirmation = byId("confirm-rules");
const startButton = byId("start");
confirmation.checked = false;
if (completed > 0 && completed < campaignLength) startButton.textContent = "Continue game →";
confirmation.addEventListener("change", () => { startButton.disabled = !confirmation.checked; });
function startGame() {
  byId("intro").hidden = true;
  byId("game").hidden = false;
  byId("help-button").hidden = false;
  unlockLevels();
  if (completed === campaignLength) {
    loadLevel(campaignLength - 1);
    say("Campaign complete. Choose an Expert puzzle from the menu.");
  } else {
    loadLevel(completed);
  }
}
const instructionsKey = "signal-room.instructions-read";
startButton.addEventListener("click", () => {
  if (!confirmation.checked) return;
  try { localStorage.setItem(instructionsKey, "true"); } catch { /* Storage is optional. */ }
  signalAudio.ready();
  startGame();
});
// Existing saved progress also identifies a player who has already played.
let instructionsRead = completed > 0;
try { instructionsRead ||= localStorage.getItem(instructionsKey) === "true"; } catch { /* Storage is optional. */ }
if (instructionsRead) startGame();
byId("help-copy").append(document.querySelector(".instructions").cloneNode(true));
byId("help-button").addEventListener("click", () => byId("help").showModal());
byId("undo").addEventListener("click", () => {
  if (!history.length || busy || solved) return;
  signalAudio.play("tap", false);
  board = history.pop();
  moves++;
  trace = [];
  updateGoals();
  say("Move undone.");
  render();
});
byId("reset").addEventListener("click", () => loadLevel(levelIndex));
sendButton.addEventListener("click", sendPulse);
nextButton.addEventListener("click", () => loadLevel((levelIndex + 1) % levels.length));
picker.addEventListener("change", () => loadLevel(Number(picker.value)));

grid.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  const bounds = grid.getBoundingClientRect();
  const tile = board[tileElements.indexOf(event.target)];
  const y = tile?.sliding ? tile.y : Math.floor((event.clientY - bounds.top) / bounds.height * height);
  swipe = { id: event.pointerId, x: event.clientX, startY: event.clientY, y, consumed: false };
});
grid.addEventListener("pointercancel", () => { swipe = null; });
grid.addEventListener("pointerup", event => {
  if (!swipe || swipe.id !== event.pointerId) return;
  const dx = event.clientX - swipe.x;
  const dy = event.clientY - swipe.startY;
  if (Math.abs(dx) < 27 || Math.abs(dx) < 1.25 * Math.abs(dy)) return;
  swipe.consumed = true;
  if (slidingRows.includes(swipe.y)) shiftRow(swipe.y, Math.sign(dx));
});
grid.addEventListener("click", event => {
  if (event.detail > 0 && swipe?.consumed) event.stopImmediatePropagation();
  swipe = null;
}, true);
