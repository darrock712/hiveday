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

/** How many flowers one hive can use. */
export const HIVE_SIZE = 3;

/** Is this flower being eaten by a bug next to it? */
export const eaten = (b: Board, cell: number) => NEIGHBOURS[cell].some(n => b[n] === 'bug');

/**
 * What one flower on this cell is worth to a hive: 2 next to a pond, otherwise 1,
 * and 0 if a bug is next to it or no hive is.
 */
export function flowerValue(b: Board, cell: number): number {
  let hive = false;
  let pond = false;
  for (const n of NEIGHBOURS[cell]) {
    if (b[n] === 'bug') return 0;
    if (b[n] === 'hive') hive = true;
    else if (b[n] === 'pond') pond = true;
  }
  if (!hive) return 0;
  return pond ? 2 : 1;
}

/**
 * Feeds flowers to hives: each flower feeds at most one hive it touches, each hive takes at most
 * HIVE_SIZE flowers. Flowers are tried best first, and a full hive can hand a flower over to another
 * hive it touches. Because a flower's worth doesn't depend on which hive it feeds, this greedy is exact.
 * Returns flower -> hive for every flower that gets used.
 */
export function feed(b: Board, flowers: number[]): Map<number, number> {
  const feeds = new Map<number, number>();
  const load = new Map<number, number[]>(); // hive -> flowers feeding it
  const hivesOf = (f: number) => NEIGHBOURS[f].filter(n => b[n] === 'hive');
  const place = (f: number, seen: Set<number>): boolean => {
    for (const h of hivesOf(f)) {
      if (seen.has(h)) continue;
      seen.add(h);
      const list = load.get(h) ?? [];
      if (list.length < HIVE_SIZE) { list.push(f); load.set(h, list); feeds.set(f, h); return true; }
      for (const g of list) {
        if (place(g, seen)) { // move g to another hive, then f takes its spot
          list.splice(list.indexOf(g), 1, f);
          feeds.set(f, h);
          return true;
        }
      }
    }
    return false;
  };
  const ranked = flowers.map(f => [flowerValue(b, f), f] as const).filter(([v]) => v > 0).sort((a, z) => z[0] - a[0] || a[1] - z[1]);
  for (const [, f] of ranked) place(f, new Set());
  return feeds;
}

export type FlowerState = 'working' | 'eaten' | 'full' | 'idle';

export interface Score {
  honey: number;
  perHive: Map<number, number>; // how many flowers each hive is using
  working: Set<number>; // flowers feeding a hive
  feeds: Map<number, number>; // flower -> the hive it feeds
  value: Map<number, number>; // honey each flower makes
  state: Map<number, FlowerState>;
}

/**
 * Full hives: each flower next to a hive makes honey (2 next to a pond, 0 next to a bug),
 * but each hive only uses up to 3 flowers and each flower feeds only one hive.
 */
export function score(b: Board): Score {
  const flowers = b.map((t, i) => (t === 'flower' ? i : -1)).filter(i => i >= 0);
  const feeds = feed(b, flowers);
  const perHive = new Map<number, number>();
  const value = new Map<number, number>();
  const state = new Map<number, FlowerState>();
  let honey = 0;
  b.forEach((t, i) => { if (t === 'hive') perHive.set(i, 0); });
  for (const f of flowers) {
    const h = feeds.get(f);
    if (h !== undefined) {
      const v = flowerValue(b, f);
      value.set(f, v);
      honey += v;
      perHive.set(h, (perHive.get(h) ?? 0) + 1);
      state.set(f, 'working');
    } else {
      value.set(f, 0);
      const touchesHive = NEIGHBOURS[f].some(n => b[n] === 'hive');
      state.set(f, eaten(b, f) ? 'eaten' : touchesHive ? 'full' : 'idle');
    }
  }
  return { honey, perHive, working: new Set(feeds.keys()), feeds, value, state };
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
