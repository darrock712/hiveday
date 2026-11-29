// Hiveday rules: arrange today's tiles on the honeycomb to make the most honey.
// Pure functions only; the game, the solver and the tests all use this file.

export const RADIUS = 3;

/** Board cells as axial hex coordinates [q, r], in a fixed order (index = cell id). */
export const CELLS: [number, number][] = [];
for (let r = -RADIUS; r <= RADIUS; r++) {
  for (let q = -RADIUS; q <= RADIUS; q++) {
    if (Math.abs(q + r) <= RADIUS) CELLS.push([q, r]);
  }
}
const INDEX = new Map(CELLS.map(([q, r], i) => [`${q},${r}`, i]));
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

/** Neighbour cell ids for every cell. */
export const NEIGHBOURS: number[][] = CELLS.map(([q, r]) =>
  DIRS.map(([dq, dr]) => INDEX.get(`${q + dq},${r + dr}`)).filter((i): i is number => i !== undefined));

export type Tile = 'hive' | 'flower' | 'pond';
export const TILES: Tile[] = ['hive', 'flower', 'pond'];
export type Tray = Record<Tile, number>;

export interface Puzzle {
  number: number;
  date: string; // YYYY-MM-DD
  rocks: number[]; // blocked cells
  bugs: number[]; // hungry bugs already on the board: flowers next to them make nothing
  tray: Tray; // tiles to place today
  best: number; // solver's best honey
  layout: string; // solver's best board, one letter per cell (see encode)
}

/** What is on each cell: a tile, a 'rock' or 'bug' that came with the board, or null for empty. */
export type Board = (Tile | 'rock' | 'bug' | null)[];

export type Fixed = Pick<Puzzle, 'rocks' | 'bugs'>;

export function emptyBoard(p: Fixed): Board {
  const b: Board = CELLS.map(() => null);
  for (const r of p.rocks) b[r] = 'rock';
  for (const g of p.bugs) b[g] = 'bug';
  return b;
}

const LETTER = { hive: 'h', flower: 'f', pond: 'p', rock: 'r', bug: 'b' } as const;
const FROM_LETTER: Record<string, Board[number]> = { h: 'hive', f: 'flower', p: 'pond', r: 'rock', b: 'bug', '.': null };

/** A board as a short string, one letter per cell ('.' = empty). */
export function encode(b: Board): string {
  return b.map(t => (t ? LETTER[t] : '.')).join('');
}

export function decode(s: string): Board {
  return [...s].map(c => FROM_LETTER[c] ?? null);
}

/** Is this cell part of the board itself (can't be moved)? */
export const isFixed = (t: Board[number]) => t === 'rock' || t === 'bug';

/**
 * How much honey one flower on this cell makes: 1 per touching hive, doubled if it touches a pond,
 * and nothing at all if it touches a bug.
 */
export function flowerValue(b: Board, cell: number): number {
  let hives = 0;
  let pond = false;
  for (const n of NEIGHBOURS[cell]) {
    if (b[n] === 'bug') return 0;
    if (b[n] === 'hive') hives++;
    else if (b[n] === 'pond') pond = true;
  }
  return pond ? hives * 2 : hives;
}

/** Is this flower being eaten by a bug next to it? */
export const eaten = (b: Board, cell: number) => NEIGHBOURS[cell].some(n => b[n] === 'bug');

export interface Score {
  honey: number;
  perHive: Map<number, number>; // honey each hive collects
  working: Set<number>; // flowers that touch a hive (and no bug)
}

/** Every flower touching a hive makes 1 honey for that hive (2 if the flower also touches a pond). */
export function score(b: Board): Score {
  const perHive = new Map<number, number>();
  const working = new Set<number>();
  let honey = 0;
  b.forEach((t, i) => {
    if (t !== 'flower' || eaten(b, i)) return;
    const pond = NEIGHBOURS[i].some(n => b[n] === 'pond');
    for (const n of NEIGHBOURS[i]) {
      if (b[n] !== 'hive') continue;
      const v = pond ? 2 : 1;
      perHive.set(n, (perHive.get(n) ?? 0) + v);
      working.add(i);
      honey += v;
    }
  });
  b.forEach((t, i) => { if (t === 'hive' && !perHive.has(i)) perHive.set(i, 0); });
  return { honey, perHive, working };
}

/** Tiles still in the tray after what's on the board. */
export function remaining(p: Pick<Puzzle, 'tray'>, b: Board): Tray {
  const left = { ...p.tray };
  for (const t of b) if (t && !isFixed(t)) left[t as Tile]--;
  return left;
}

export function percentOfBest(honey: number, best: number): number {
  return best <= 0 ? 100 : Math.floor((honey / best) * 100);
}

export type Medal = 'bronze' | 'silver' | 'gold' | 'diamond';

export function medalFor(pct: number): Medal {
  if (pct >= 100) return 'diamond';
  if (pct >= 90) return 'gold';
  if (pct >= 70) return 'silver';
  return 'bronze'; // every submitted day earns at least bronze
}
