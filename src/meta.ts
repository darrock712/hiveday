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

export interface Review { why: string; tip: string }

/**
 * Explains a finished run in plain words: the biggest thing that cost honey, and one thing to try tomorrow.
 * Checks the most costly mistakes first.
 */
export function review(days: Day[], picks: number[], pct: number): Review {
  const kinds = picks.map((c, i) => days[i].cards[c].kind);
  let s = { bees: 3, flowers: 1, queens: 0 };
  let sleptBeeDays = 0;
  let beeDays = 0;
  let peakSleeping = 0;
  let rainLoss = 0; // honey a rained-out Harvest would have made on a sunny day
  picks.forEach((c, i) => {
    const card = days[i].cards[c];
    s = { ...s, bees: s.bees + s.queens };
    if (card.kind === 'hatch') s.bees += card.bees;
    if (card.kind === 'plant') s.flowers += card.flowers;
    if (card.kind === 'queen') s.queens += 1;
    const sleeping = Math.max(0, s.bees - s.flowers * BEES_PER_FLOWER);
    sleptBeeDays += sleeping;
    beeDays += s.bees;
    peakSleeping = Math.max(peakSleeping, sleeping);
    if (card.kind === 'harvest' && days[i].weather === 'rain') rainLoss += (s.bees - sleeping) * card.mult;
  });

  const rainedHarvest = picks.findIndex((_, i) => kinds[i] === 'harvest' && days[i].weather === 'rain');
  const queenOfferedEarly = days.slice(0, 4).some(d => d.cards.some(c => c.kind === 'queen'));
  const bloomHarvest = picks.some((_, i) => kinds[i] === 'harvest' && days[i].weather === 'bloom');
  const bloomWithHarvest = days.some(d => d.weather === 'bloom' && d.cards.some(c => c.kind === 'harvest'));

  if (pct >= 100) return { why: 'You found the best hive there is.', tip: 'Come back tomorrow for a new season.' };
  // Blame whichever mistake cost more honey: a rained-out Harvest or sleeping bees.
  if (rainedHarvest >= 0 && rainLoss >= sleptBeeDays) {
    return { why: `Your Harvest on day ${rainedHarvest + 1} was rained out: no honey that day.`, tip: 'Save Harvest for a sunny or 🌸 Bloom day.' };
  }
  if (beeDays > 0 && sleptBeeDays / beeDays >= 0.25) {
    return { why: `Up to ${peakSleeping} bees were sleeping with no flower to work on.`, tip: 'Plant flowers as your hive grows, so every bee can work.' };
  }
  if (!kinds.includes('harvest')) {
    return { why: 'You never used a Harvest.', tip: 'Grow early, then Harvest near the end when your hive is big.' };
  }
  if (queenOfferedEarly && !kinds.slice(0, 4).includes('queen')) {
    return { why: 'You skipped the early 👑 Queen.', tip: 'Take a Queen early: she adds a bee every morning all season.' };
  }
  if (bloomWithHarvest && !bloomHarvest) {
    return { why: 'You missed a 🌸 Bloom Harvest.', tip: 'A Harvest on a Bloom day makes ×6 honey.' };
  }
  if (pct >= 90) return { why: 'So close to the best hive!', tip: 'Try moving your Harvests a day or two.' };
  return { why: 'Your hive grew, but late.', tip: 'Grow harder in the first half, then Harvest in the second.' };
}

/** The next medal to aim for, as a short goal line. */
export function nextGoal(pct: number): string {
  if (pct >= 100) return 'You beat the beekeeper!';
  if (pct >= 90) return 'Next: 💎 Diamond at 100%';
  if (pct >= 70) return 'Next: 🥇 Gold at 90%';
  return 'Next: 🥈 Silver at 70%';
}
