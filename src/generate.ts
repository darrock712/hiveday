// Seeded puzzle generator. The same date always gives the same board and tray.
import { type Puzzle, type Tray, CELLS, encode } from './garden.ts';
import { obvious, solve } from './solver.ts';
import { type ThemeKey, dayTheme, isBugSunday } from './puzzles.ts';

export { isBugSunday };

export const LAUNCH_DATE = '2026-11-29'; // puzzle #1

/** Small fast seeded RNG (mulberry32) from a string (FNV-1a hash). */
export function rngFrom(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tuning knobs.
export const TUNING = {
  rocks: [3, 5], // inclusive range
  bugs: [2, 4], // hungry bugs anywhere on the board, at most one in the middle ring
  /** Weekday twists (see dayTheme): each one changes a single knob. */
  themes: {
    plain: {},
    bug: { bugs: [4, 5] }, // Bug Sunday (double water in the game)
    twoPond: { ponds: [2, 2] },
    windy: { ponds: [0, 0] },
    tight: { rocks: [6, 8] },
    flower: { flowers: [10, 11] }, // more flowers than 3 hives can use: choose which to waste
  } as Record<ThemeKey, Partial<Record<'rocks' | 'bugs' | 'ponds' | 'flowers', number[]>>>,
  hives: [3, 3],
  ponds: [1, 2],
  flowers: [7, 9], // about one hive-load each: space and hive size make every flower count
  /** The obvious answer must leave room for a better one, but not be hopeless. */
  obviousRange: [0.7, 0.92] as const,
};

const between = (rng: () => number, [lo, hi]: number[]) => lo + Math.floor(rng() * (hi - lo + 1));

export function makeBoard(seed: string, theme: ThemeKey | boolean = 'plain'): Pick<Puzzle, 'rocks' | 'bugs' | 'tray'> {
  const key: ThemeKey = theme === true ? 'bug' : theme === false ? 'plain' : theme;
  const t = { ...TUNING, ...TUNING.themes[key] };
  const rng = rngFrom(seed);
  const ids = CELLS.map((_, i) => i);
  const inner = new Set(ids.filter(i => { const [q, r] = CELLS[i]; return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= 1; }));
  const taken = new Set<number>();
  const pickFrom = (from: number[], n: number) => {
    const out: number[] = [];
    while (out.length < n) {
      const c = from[Math.floor(rng() * from.length)];
      if (!taken.has(c)) { taken.add(c); out.push(c); }
    }
    return out.sort((a, b) => a - b);
  };
  const rocks = pickFrom(ids, between(rng, t.rocks));
  // Bugs go anywhere, but at most one in the middle ring, so there's no fixed "ring around the bugs" recipe.
  const bugs: number[] = [];
  const nBugs = between(rng, t.bugs);
  while (bugs.length < nBugs) {
    const [c] = pickFrom(ids, 1);
    if (inner.has(c) && bugs.some(b => inner.has(b))) { taken.delete(c); continue; }
    bugs.push(c);
  }
  bugs.sort((a, b) => a - b);
  const tray: Tray = {
    hive: between(rng, t.hives),
    pond: between(rng, t.ponds),
    flower: between(rng, t.flowers),
  };
  return { rocks, bugs, tray };
}

export interface Quality { ok: boolean; best: number; obvious: number; ratio: number; sameHives: boolean }

export function checkQuality(p: Pick<Puzzle, 'rocks' | 'bugs' | 'tray'>): Quality & { layout: string } {
  const sol = solve(p);
  const best = sol.honey;
  const obv = obvious(p);
  const ob = obv.honey;
  const ratio = best > 0 ? ob / best : 1;
  const [lo, hi] = TUNING.obviousRange;
  // If the best garden puts its hives where the obvious answer does, the puzzle is just "polish the obvious".
  const hivesOf = (b: typeof sol.board) => b.map((t, i) => (t === 'hive' ? i : -1)).filter(i => i >= 0).join(',');
  const sameHives = hivesOf(sol.board) === hivesOf(obv.board);
  return { ok: best > 0 && ratio >= lo && ratio <= hi && !sameHives, best, obvious: ob, ratio, sameHives, layout: encode(sol.board) };
}

export function puzzleNumber(date: string): number {
  const ms = Date.parse(`${date}T00:00:00Z`) - Date.parse(`${LAUNCH_DATE}T00:00:00Z`);
  return Math.round(ms / 86400000) + 1;
}

/** The puzzle for a date, rerolling the seed until the obvious answer can be beaten. */
/**
 * The puzzle for a date, rerolling the seed until the obvious answer can be beaten.
 * Some themes (like no-pond days) rarely pass; after MAX_ATTEMPTS we keep the board whose
 * obvious answer fell furthest short of the best, so a day is never left without a puzzle.
 */
export const MAX_ATTEMPTS = 600;

export function makePuzzle(date: string): Puzzle & { attempts: number; obvious: number } {
  let fallback: (Puzzle & { attempts: number; obvious: number; ratio: number }) | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const p = makeBoard(`hiveday-garden:${date}:${attempt}`, dayTheme(date).key);
    const q = checkQuality(p);
    const puzzle = { number: puzzleNumber(date), date, ...p, best: q.best, layout: q.layout, attempts: attempt + 1, obvious: q.obvious };
    if (q.ok) return puzzle;
    if (q.best > 0 && !q.sameHives && (!fallback || q.ratio < fallback.ratio)) fallback = { ...puzzle, ratio: q.ratio };
  }
  if (!fallback) throw new Error(`no usable puzzle found for ${date}`);
  const { ratio: _ratio, ...best } = fallback;
  return best;
}
