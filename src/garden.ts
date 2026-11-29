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
  tray: Tray; // tiles to place today
  best: number; // solver's best honey
}

/** What is on each cell: a tile, 'rock', or null for empty. */
export type Board = (Tile | 'rock' | null)[];

export function emptyBoard(p: Pick<Puzzle, 'rocks'>): Board {
  const b: Board = CELLS.map(() => null);
  for (const r of p.rocks) b[r] = 'rock';
  return b;
}

/** How much honey one flower on this cell makes: 1 per touching hive, doubled if it touches a pond. */
export function flowerValue(b: Board, cell: number): number {
  let hives = 0;
  let pond = false;
  for (const n of NEIGHBOURS[cell]) {
    if (b[n] === 'hive') hives++;
    else if (b[n] === 'pond') pond = true;
  }
  return pond ? hives * 2 : hives;
}

export interface Score {
  honey: number;
  perHive: Map<number, number>; // honey each hive collects
  working: Set<number>; // flowers that touch a hive
}

/** Every flower touching a hive makes 1 honey for that hive (2 if the flower also touches a pond). */
export function score(b: Board): Score {
  const perHive = new Map<number, number>();
  const working = new Set<number>();
  let honey = 0;
  b.forEach((t, i) => {
    if (t !== 'flower') return;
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
  for (const t of b) if (t && t !== 'rock') left[t]--;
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
