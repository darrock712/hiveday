// Seeded puzzle generator. The same date always gives the same board and tray.
import { type Puzzle, type Tray, CELLS } from './garden.ts';
import { obvious, solve } from './solver.ts';

export const LAUNCH_DATE = '2026-12-01'; // puzzle #1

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
  rocks: [4, 8], // inclusive range
  hives: [2, 3],
  ponds: [1, 2],
  flowers: [8, 12],
  /** The obvious answer must leave room for a better one, but not be hopeless. */
  obviousRange: [0.7, 0.96] as const,
};

const between = (rng: () => number, [lo, hi]: number[]) => lo + Math.floor(rng() * (hi - lo + 1));

export function makeBoard(seed: string): Pick<Puzzle, 'rocks' | 'tray'> {
  const rng = rngFrom(seed);
  const ids = CELLS.map((_, i) => i);
  const rocks: number[] = [];
  const nRocks = between(rng, TUNING.rocks);
  while (rocks.length < nRocks) {
    const c = ids[Math.floor(rng() * ids.length)];
    if (!rocks.includes(c)) rocks.push(c);
  }
  const tray: Tray = {
    hive: between(rng, TUNING.hives),
    pond: between(rng, TUNING.ponds),
    flower: between(rng, TUNING.flowers),
  };
  return { rocks: rocks.sort((a, b) => a - b), tray };
}

export interface Quality { ok: boolean; best: number; obvious: number; ratio: number }

export function checkQuality(p: Pick<Puzzle, 'rocks' | 'tray'>): Quality {
  const best = solve(p).honey;
  const ob = obvious(p).honey;
  const ratio = best > 0 ? ob / best : 1;
  const [lo, hi] = TUNING.obviousRange;
  return { ok: best > 0 && ratio >= lo && ratio <= hi, best, obvious: ob, ratio };
}

export function puzzleNumber(date: string): number {
  const ms = Date.parse(`${date}T00:00:00Z`) - Date.parse(`${LAUNCH_DATE}T00:00:00Z`);
  return Math.round(ms / 86400000) + 1;
}

/** The puzzle for a date, rerolling the seed until the obvious answer can be beaten. */
export function makePuzzle(date: string): Puzzle & { attempts: number; obvious: number } {
  for (let attempt = 0; attempt < 300; attempt++) {
    const p = makeBoard(`hiveday-garden:${date}:${attempt}`);
    const q = checkQuality(p);
    if (q.ok) return { number: puzzleNumber(date), date, ...p, best: q.best, attempts: attempt + 1, obvious: q.obvious };
  }
  throw new Error(`no good puzzle found for ${date}`);
}
