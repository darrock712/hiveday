// Seeded puzzle generator. The same date always gives the same season.
import { type Card, type Day, type Puzzle, type Weather, SEASON_DAYS } from './engine.ts';
import { casual, greedy, solve } from './solver.ts';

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

type Kind = Card['kind'];

// Tuning knobs (balance pass changes these only).
export const TUNING = {
  rainChance: 0.15,
  bloomChance: 0.15,
  maxRain: 2,
  hatch: [2, 2, 3],
  plant: [1, 1, 1, 2],
  harvest: [2, 3, 3],
  /** Card weights by day: queens early, harvests late. */
  weight(kind: Kind, day: number): number {
    switch (kind) {
      case 'hatch': return 3;
      case 'plant': return 3;
      case 'queen': return day <= 4 ? 3 : day <= 7 ? 1 : 0;
      case 'harvest': return day <= 3 ? 1 : day <= 7 ? 2 : 4;
    }
  },
  maxGreedyRatio: 0.85,
  /** A sensible casual player should land between these (silver range, not a free diamond). */
  casualRange: [0.6, 0.92] as const,
};

function pick<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)];
}

function weighted(rng: () => number, kinds: Kind[], day: number): Kind {
  const total = kinds.reduce((t, k) => t + TUNING.weight(k, day), 0);
  let r = rng() * total;
  for (const k of kinds) {
    r -= TUNING.weight(k, day);
    if (r < 0) return k;
  }
  return kinds[kinds.length - 1];
}

function makeCard(rng: () => number, kind: Kind): Card {
  switch (kind) {
    case 'hatch': return { kind, bees: pick(rng, TUNING.hatch) };
    case 'plant': return { kind, flowers: pick(rng, TUNING.plant) };
    case 'queen': return { kind };
    case 'harvest': return { kind, mult: pick(rng, TUNING.harvest) };
  }
}

export function makeSeason(seed: string): Day[] {
  const rng = rngFrom(seed);
  const days: Day[] = [];
  let rains = 0;
  for (let d = 0; d < SEASON_DAYS; d++) {
    let weather: Weather = 'sun';
    const r = rng();
    if (d > 0 && r < TUNING.rainChance && rains < TUNING.maxRain) { weather = 'rain'; rains++; }
    else if (d > 0 && r > 1 - TUNING.bloomChance) weather = 'bloom';

    const pool: Kind[] = ['hatch', 'plant', 'queen', 'harvest'].filter(k => TUNING.weight(k as Kind, d) > 0) as Kind[];
    const kinds: Kind[] = [];
    while (kinds.length < 3) {
      const k = weighted(rng, pool.filter(p => !kinds.includes(p)), d);
      kinds.push(k);
    }
    days.push({ weather, cards: kinds.map(k => makeCard(rng, k)) as Day['cards'] });
  }
  return days;
}

export interface Quality {
  ok: boolean;
  best: number;
  greedy: number;
  greedyRatio: number;
  casualRatio: number;
  hasBloom: boolean;
  queenMatters: boolean;
}

/** Reject seasons that are too easy or where the interesting cards don't matter. */
export function checkQuality(days: Day[]): Quality {
  const best = solve(days).honey;
  const g = greedy(days).honey;
  const noQueen = solve(days, (d, c) => days[d].cards[c].kind !== 'queen').honey;
  const hasBloom = days.some(d => d.weather === 'bloom');
  const greedyRatio = g / best;
  const casualRatio = casual(days).honey / best;
  const [lo, hi] = TUNING.casualRange;
  const queenMatters = noQueen < best;
  return {
    ok: greedyRatio <= TUNING.maxGreedyRatio && casualRatio >= lo && casualRatio <= hi && hasBloom && queenMatters,
    best, greedy: g, greedyRatio, casualRatio, hasBloom, queenMatters,
  };
}

export function puzzleNumber(date: string): number {
  const ms = Date.parse(`${date}T00:00:00Z`) - Date.parse(`${LAUNCH_DATE}T00:00:00Z`);
  return Math.round(ms / 86400000) + 1;
}

/** Make the puzzle for a date, rerolling the seed until it passes the quality check. */
export function makePuzzle(date: string): Puzzle & { attempts: number } {
  for (let attempt = 0; attempt < 200; attempt++) {
    const days = makeSeason(`hiveday:${date}:${attempt}`);
    const q = checkQuality(days);
    if (q.ok) return { number: puzzleNumber(date), date, days, best: q.best, attempts: attempt + 1 };
  }
  throw new Error(`no good season found for ${date}`);
}
