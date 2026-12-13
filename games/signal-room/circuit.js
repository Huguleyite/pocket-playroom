"use strict";

const signalCircuit = (() => {
  const width = 7;
  const height = 5;

  function terminal([x, y], kind, symbol, label) {
    return { x, y, w: 1, h: 1, kind, symbol, label, on: true };
  }

  function makeBoard(level) {
    const receivers = [level.receiver, ...(level.otherReceivers || [])];
    return [
      terminal(level.source, "source", "▶", "Pulse source"),
      ...receivers.map((pos, i) => receivers.length === 1
        ? terminal(pos, "receiver", "◎", "Pulse receiver")
        : terminal(pos, "receiver", String(i + 1), `Receiver ${i + 1}`)),
      ...(level.protectedTerminal ? [terminal(level.protectedTerminal, "protected", "×", "Protected terminal. Keep dark.")] : []),
      ...level.relays.map(([x, y, w, h, on = true, sliding = false]) => ({
        x: x + (sliding ? (level.preset?.[y] || 0) : 0), y, w, h, on, sliding, kind: "relay"
      }))
    ];
  }

  function overlaps(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  }

  function slide(tiles, row, step) {
    const onRow = tile => tile.sliding && tile.y === row;
    if (!tiles.some(onRow)) return null;
    const shifted = tiles.map(tile => onRow(tile) ? { ...tile, x: tile.x + step } : tile);
    return shifted.some((tile, index) => onRow(tile) &&
      (tile.x < 0 || tile.x + tile.w > width || shifted.some((other, j) => index !== j && overlaps(tile, other))))
      ? null : shifted;
  }

  function adjacent(a, b) {
    // Only side contacts connect. Tall relays bridge neighboring rows.
    const side = a.x + a.w === b.x || b.x + b.w === a.x;
    return side && a.y < b.y + b.h && b.y < a.y + a.h;
  }

  function pulse(tiles) {
    const distances = new Map([[0, 0]]);
    const queue = [0];
    let required = 0;
    let delivered = 0;
    let protectedHit = false;
    for (const tile of tiles) if (tile.kind === "receiver") required++;
    for (const i of queue) {
      tiles.forEach((tile, j) => {
        if (!tile.on || distances.has(j) || !adjacent(tiles[i], tile)) return;
        distances.set(j, distances.get(i) + 1);
        // Endpoints receive but never relay the pulse.
        if (tile.kind === "receiver") delivered++;
        else if (tile.kind === "protected") protectedHit = true;
        else queue.push(j);
      });
    }
    return { distances, required, delivered, protectedHit, solved: delivered === required && !protectedHit };
  }

  return { width, height, makeBoard, slide, overlaps, adjacent, pulse };
})();
