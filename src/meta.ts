// Things that last between days: streaks and the tree you grow. Pure functions.
import { type Board, type Medal, NEIGHBOURS, eaten, score } from './garden.ts';

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Days in a row with a submitted puzzle. Stays alive until a whole day is missed. */
export function streak(played: Iterable<string>, today: string): number {
  const set = new Set(played);
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) { n++; day = addDays(day, -1); }
  return n;
}

/** The longest run of days in a row ever played. */
export function bestStreak(played: Iterable<string>): number {
  const set = new Set(played);
  let best = 0;
  for (const d of set) {
    if (set.has(addDays(d, -1))) continue; // only count from the start of a run
    let n = 0;
    let day = d;
    while (set.has(day)) { n++; day = addDays(day, 1); }
    best = Math.max(best, n);
  }
  return best;
}

// ---------- the tree you grow ----------

/** Water earned for a day. Every day waters the tree; better days water it more. */
export const DROPS_FOR: Record<Medal, number> = { bronze: 2, silver: 3, gold: 4, diamond: 5 };

export interface Stage { name: string; from: number }

/** The tree's growth stages, by total water. */
export const STAGES: Stage[] = [
  { name: 'Seed', from: 0 },
  { name: 'Sprout', from: 4 },
  { name: 'Sapling', from: 12 },
  { name: 'Young tree', from: 28 },
  { name: 'Blossom tree', from: 55 },
  { name: 'Honey tree', from: 100 },
];

export interface Growth { index: number; stage: Stage; next?: Stage; progress: number }

export function growth(drops: number): Growth {
  let index = 0;
  STAGES.forEach((s, i) => { if (drops >= s.from) index = i; });
  const stage = STAGES[index];
  const next = STAGES[index + 1];
  const progress = next ? (drops - stage.from) / (next.from - stage.from) : 1;
  return { index, stage, next, progress };
}

export function totalDrops(medals: Medal[]): number {
  return medals.reduce((t, m) => t + DROPS_FOR[m], 0);
}

/** Blossom colours. A new one unlocks for every 7 days in a row you've ever played. */
export const BLOSSOMS = [
  { name: 'Pink', colour: '#f5a3c4' },
  { name: 'Snow', colour: '#ffffff' },
  { name: 'Lilac', colour: '#c7a4f0' },
  { name: 'Gold', colour: '#ffd24a' },
];

export function blossomFor(best: number): number {
  return Math.min(BLOSSOMS.length - 1, Math.floor(best / 7));
}

export function cheer(pct: number): string {
  if (pct >= 100) return 'Perfect garden!';
  if (pct >= 90) return 'Brilliant!';
  if (pct >= 70) return 'Lovely garden!';
  return 'Nice start!';
}

export function nextGoal(pct: number): string {
  if (pct >= 100) return 'You found the best garden there is.';
  if (pct >= 90) return 'Next: 💎 Diamond at 100%';
  if (pct >= 70) return 'Next: 🥇 Gold at 90%';
  return 'Next: 🥈 Silver at 70%';
}

// ---------- hints ----------

/** One short, live hint about the board as it is now, or null when there's nothing to point out. */
export function liveHint(b: Board): string | null {
  const s = score(b);
  const chewed = b.some((t, i) => t === 'flower' && eaten(b, i));
  const idleFlower = b.some((t, i) => t === 'flower' && !eaten(b, i) && !s.working.has(i));
  const lonelyHive = [...s.perHive.values()].some(v => v === 0);
  if (chewed) return '🐛 A bug is eating a flower. Move it away from the bug.';
  if (lonelyHive) return 'A hive has no flowers next to it yet.';
  if (idleFlower) return 'A flower isn\'t touching any hive, so it makes nothing.';
  return null;
}

/** After submitting: the one thing most worth trying next time. */
export function afterHint(b: Board, pct: number): string {
  if (pct >= 100) return 'Come back tomorrow for a new garden.';
  const s = score(b);
  const chewed = b.filter((t, i) => t === 'flower' && eaten(b, i)).length;
  const idle = b.filter((t, i) => t === 'flower' && !eaten(b, i) && !s.working.has(i)).length;
  const dryPond = b.some((t, i) => t === 'pond' && !NEIGHBOURS[i].some(n => s.working.has(n)));
  const double = b.some((t, i) => t === 'flower' && NEIGHBOURS[i].filter(n => b[n] === 'hive').length >= 2);
  if (chewed) return `${chewed} flower${chewed > 1 ? 's were' : ' was'} next to a bug. Keep flowers away from bugs.`;
  if (idle) return `${idle} flower${idle > 1 ? 's' : ''} didn't touch a hive. Every flower can help.`;
  if (dryPond) return 'Your pond wasn\'t next to a working flower. Put it where it doubles the most.';
  if (!double) return 'A flower between two hives makes honey for both.';
  return 'Try your pond in a different spot: it doubles every flower it touches.';
}
