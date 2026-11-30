// Exact solver. Once hives and ponds are placed, each free cell's flower worth is fixed, and the best
// flowers are the most valuable cells that the hives still have room for (see bestFlowers).
// So we only need to try every spot for the hives and ponds, which runs offline for each puzzle.
import { type Board, type Puzzle, CELLS, NEIGHBOURS, emptyBoard, feed, flowerValue } from './garden.ts';

export interface Solution { honey: number; board: Board }

function* combos(items: number[], k: number, start = 0, picked: number[] = []): Generator<number[]> {
  if (picked.length === k) { yield picked; return; }
  for (let i = start; i <= items.length - (k - picked.length); i++) {
    picked.push(items[i]);
    yield* combos(items, k, i + 1, picked);
    picked.pop();
  }
}

/**
 * Best honey from adding `count` flowers to the free cells of a board, given its hives and ponds.
 * Tries the most valuable cells first and keeps a cell only if a hive still has room for it
 * (handing flowers between hives when that makes room). Exact, because a cell's worth doesn't
 * depend on which hive uses it. Leftover flowers go on any free cells; they make nothing.
 */
export function bestFlowers(b: Board, count: number): { honey: number; cells: number[] } {
  const ranked: [number, number][] = [];
  b.forEach((t, i) => { if (t === null) { const val = flowerValue(b, i); if (val > 0) ranked.push([val, i]); } });
  ranked.sort((a, z) => z[0] - a[0] || a[1] - z[1]);
  const chosen: number[] = [];
  let honey = 0;
  const work = [...b];
  for (const [val, i] of ranked) {
    if (chosen.length >= count) break;
    work[i] = 'flower';
    const used = feed(work, [...chosen, i]);
    if (used.size === chosen.length + 1) { chosen.push(i); honey += val; }
    else work[i] = null;
  }
  for (let i = 0; i < b.length && chosen.length < count; i++) if (work[i] === null) { work[i] = 'flower'; chosen.push(i); }
  return { honey, cells: chosen };
}

export function solve(p: Pick<Puzzle, 'rocks' | 'bugs' | 'tray'>): Solution {
  const base = emptyBoard(p);
  const free = CELLS.map((_, i) => i).filter(i => base[i] === null);
  let best: Solution = { honey: -1, board: base };

  for (const hives of combos(free, p.tray.hive)) {
    const b = [...base];
    for (const h of hives) b[h] = 'hive';
    // Ponds only help within two steps of a hive. Far spots are all alike (they help nobody),
    // so a few of them are enough to let a spare pond stay out of the way.
    const open = free.filter(i => b[i] === null);
    const isNear = (i: number) => NEIGHBOURS[i].some(n => NEIGHBOURS[n].some(m => b[m] === 'hive'));
    const pondSpots = [...open.filter(isNear), ...open.filter(i => !isNear(i)).slice(0, p.tray.pond)];
    for (const ponds of combos(pondSpots, p.tray.pond)) {
      for (const q of ponds) b[q] = 'pond';
      const f = bestFlowers(b, p.tray.flower);
      if (f.honey > best.honey) {
        const out = [...b];
        for (const c of f.cells) out[c] = 'flower';
        best = { honey: f.honey, board: out };
      }
      for (const q of ponds) b[q] = null;
    }
  }
  return best;
}

/**
 * A sensible player: puts each hive (then each pond) wherever it helps most right now,
 * then fills the best flower spots. This is the "obvious" answer a puzzle should beat.
 */
export function obvious(p: Pick<Puzzle, 'rocks' | 'bugs' | 'tray'>): Solution {
  const b = emptyBoard(p);
  const place = (tile: 'hive' | 'pond', n: number) => {
    for (let k = 0; k < n; k++) {
      let top = -1;
      let spot = -1;
      b.forEach((t, i) => {
        if (t !== null) return;
        b[i] = tile;
        const v = bestFlowers(b, p.tray.flower).honey;
        b[i] = null;
        if (v > top) { top = v; spot = i; }
      });
      if (spot >= 0) b[spot] = tile;
    }
  };
  place('hive', p.tray.hive);
  place('pond', p.tray.pond);
  const f = bestFlowers(b, p.tray.flower);
  for (const c of f.cells) b[c] = 'flower';
  return { honey: f.honey, board: b };
}
