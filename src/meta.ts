// Things that last between days: streaks, the meadow, first-play hints. Pure functions.
import { type Day, type Medal, type State, BEES_PER_FLOWER, medalFor, percentOfBest } from './engine.ts';

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Days in a row with a submitted puzzle. The streak stays alive until a whole day is missed,
 * so it still counts from yesterday when today isn't played yet.
 */
export function streak(played: Iterable<string>, today: string): number {
  const set = new Set(played);
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) { n++; day = addDays(day, -1); }
  return n;
}

export interface MeadowFlower { date: string; number: number; pct: number; medal: Medal }

/** One flower per submitted day, oldest first. Every submitted day grows one, even a bad one. */
export function meadow(results: { date: string; number: number; honey: number; best: number }[]): MeadowFlower[] {
  return results
    .map(r => { const pct = percentOfBest(r.honey, r.best); return { date: r.date, number: r.number, pct, medal: medalFor(pct) }; })
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * A gentle suggestion for brand-new players on their first days: feed sleeping bees,
 * get a queen early, otherwise grow. Returns the card index, or null if nothing fits.
 */
export function hint(s: State, day: Day): number | null {
  const morningBees = s.bees + s.queens;
  const find = (k: string) => day.cards.findIndex(c => c.kind === k);
  const order = morningBees >= s.flowers * BEES_PER_FLOWER ? ['plant', 'queen', 'hatch'] : ['queen', 'hatch', 'plant'];
  for (const k of order) { const i = find(k); if (i >= 0) return i; }
  return null;
}

export function hintReason(kind: string): string {
  switch (kind) {
    case 'plant': return 'Your flowers are full: plant more so new bees can work.';
    case 'queen': return 'A queen early keeps adding bees all season.';
    case 'hatch': return 'You have room on your flowers: hatch more bees.';
    default: return '';
  }
}
