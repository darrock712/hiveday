// Things that last between days: streaks and the tree you grow. Pure functions.
import { type Board, type Medal, type Tile, NEIGHBOURS, isFixed, score } from './garden.ts';

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Days of play needed to earn a rain day: one missed day that doesn't break your streak. */
export const RAIN_EVERY = 7;

export interface StreakInfo { current: number; best: number; rainReady: boolean; rainDays: string[] }

/**
 * Streaks with a soft landing. Each run of 7 played days earns a 🌧️ rain day: the next missed day is
 * covered and the streak carries on. Today never breaks a streak (you might still play it).
 */
export function streakInfo(played: Iterable<string>, today: string): StreakInfo {
  const set = new Set(played);
  const first = [...set].sort()[0];
  if (!first) return { current: 0, best: 0, rainReady: false, rainDays: [] };
  let current = 0;
  let best = 0;
  let sinceRain = 0;
  const rainDays: string[] = [];
  for (let d = first; d <= today; d = addDays(d, 1)) {
    if (set.has(d)) { current++; sinceRain++; }
    else if (d === today) break;
    else if (sinceRain >= RAIN_EVERY) { rainDays.push(d); sinceRain = 0; }
    else { current = 0; sinceRain = 0; }
    best = Math.max(best, current);
  }
  return { current, best, rainReady: sinceRain >= RAIN_EVERY, rainDays };
}

/** Days in a row with a submitted puzzle (rain days keep it alive). */
export const streak = (played: Iterable<string>, today: string) => streakInfo(played, today).current;

/** The longest streak ever. */
export function bestStreak(played: Iterable<string>, today?: string): number {
  const list = [...played].sort();
  return list.length ? streakInfo(list, today ?? list[list.length - 1]).best : 0;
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

/** After the Honey tree, the tree never stops: a new golden fruit grows every 50 drops. */
export const DROPS_PER_FRUIT = 50;

export interface Growth { index: number; stage: Stage; next?: Stage; progress: number; fruit: number; toNextFruit: number }

export function growth(drops: number): Growth {
  let index = 0;
  STAGES.forEach((s, i) => { if (drops >= s.from) index = i; });
  const stage = STAGES[index];
  const next = STAGES[index + 1];
  const last = STAGES[STAGES.length - 1].from;
  const fruit = next ? 0 : Math.floor((drops - last) / DROPS_PER_FRUIT);
  const toNextFruit = next ? 0 : DROPS_PER_FRUIT - ((drops - last) % DROPS_PER_FRUIT);
  const progress = next ? (drops - stage.from) / (next.from - stage.from) : 1 - toNextFruit / DROPS_PER_FRUIT;
  return { index, stage, next, progress, fruit, toNextFruit };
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

export interface Move { tile: Tile; gain: number }

/**
 * The single move that would have helped most: lift one placed tile and put it on another empty cell.
 * Tells players a concrete tactic without showing them the whole answer.
 */
export function bestMove(b: Board): Move | null {
  const base = score(b).honey;
  let top: Move | null = null;
  b.forEach((t, from) => {
    if (!t || isFixed(t)) return;
    const work = [...b];
    work[from] = null;
    work.forEach((u, to) => {
      if (u !== null || to === from) return;
      work[to] = t;
      const gain = score(work).honey - base;
      if (gain > 0 && (!top || gain > top.gain)) top = { tile: t as Tile, gain };
      work[to] = null;
    });
  });
  return top;
}

/** One short, live hint about the board as it is now, or null when there's nothing to point out. */
export function liveHint(b: Board): string | null {
  const s = score(b);
  const states = [...s.state.values()];
  const lonelyHive = [...s.perHive.values()].some(v => v === 0);
  if (states.includes('eaten')) return 'A bug is eating a flower. Move it away from the bug.';
  if (states.includes('full')) return 'A hive is full: it only uses 3 flowers. Give the extra flower another hive.';
  if (lonelyHive) return 'A hive has no flowers next to it yet.';
  if (states.includes('idle')) return 'A flower isn\'t next to any hive, so it makes nothing.';
  return null;
}

/** After submitting: the one thing most worth trying next time. */
export function afterHint(b: Board, pct: number): string {
  if (pct >= 100) return 'Come back tomorrow for a new garden.';
  const s = score(b);
  const count = (st: string) => [...s.state.values()].filter(x => x === st).length;
  const chewed = count('eaten');
  const full = count('full');
  const idle = count('idle');
  const dryPond = b.some((t, i) => t === 'pond' && !NEIGHBOURS[i].some(n => s.working.has(n)));
  const roomy = [...s.perHive.values()].some(v => v < 3);
  if (chewed) return `${chewed} flower${chewed > 1 ? 's were' : ' was'} next to a bug. Keep flowers away from bugs.`;
  if (full) return `${full} flower${full > 1 ? 's' : ''} only touched full hives. Each hive uses just 3 flowers.`;
  if (idle) return `${idle} flower${idle > 1 ? 's' : ''} didn't touch a hive. Every flower can help.`;
  if (dryPond) return 'Your pond wasn\'t next to a working flower. A pond makes every flower it touches worth 2.';
  if (roomy) return 'A hive had room for more flowers. Try filling every hive with 3.';
  return 'Try your ponds in different spots: flowers next to them are worth 2.';
}

// ---------- honey targets and comparing with the best garden ----------

export interface Targets { silver: number; gold: number; diamond: number }

/**
 * Medal targets in honey, so players never have to work out percentages.
 * Gold always sits at least 1 below the best, and silver below gold, even on small boards.
 */
export function targets(best: number): Targets {
  const gold = Math.max(1, Math.min(Math.ceil(best * 0.9), best - 1));
  const silver = Math.max(1, Math.min(Math.ceil(best * 0.7), gold - 1));
  return { silver, gold, diamond: best };
}

/** The medal for a day's honey. Every submitted day earns at least bronze. */
export function medalOf(honey: number, best: number): Medal {
  const t = targets(best);
  if (honey >= t.diamond) return 'diamond';
  if (honey >= t.gold) return 'gold';
  if (honey >= t.silver) return 'silver';
  return 'bronze';
}

interface Summary { used: number; double: number; eaten: number; full: number; idle: number }

function summary(b: Board): Summary {
  const s = score(b);
  const states = [...s.state.values()];
  return {
    used: s.working.size,
    double: [...s.value.values()].filter(v => v === 2).length,
    eaten: states.filter(x => x === 'eaten').length,
    full: states.filter(x => x === 'full').length,
    idle: states.filter(x => x === 'idle').length,
  };
}

/**
 * After submitting: name the biggest difference between your garden and the best one,
 * in plain words, without showing the best layout itself.
 */
export function compareTip(mine: Board, best: Board, pct: number): string {
  if (pct >= 100) return 'You found the best garden there is. Come back tomorrow!';
  const m = summary(mine);
  const b = summary(best);
  if (m.eaten) return `${m.eaten} flower${m.eaten > 1 ? 's were' : ' was'} next to a bug. The best garden kept every flower away from bugs.`;
  if (b.used > m.used) {
    const why = m.full ? 'some of yours sat next to hives that were already full' : 'some of yours didn\'t touch a hive';
    return `The best garden made honey from ${b.used} flowers, yours from ${m.used}: ${why}.`;
  }
  if (b.double > m.double) return `The best garden had ${b.double} flowers next to a pond (worth 2 each). Yours had ${m.double}.`;
  return afterHint(mine, pct);
}

/** "7h 12m" until local midnight, when the next garden appears. */
export function untilMidnight(now: Date = new Date()): string {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const mins = Math.max(1, Math.round((next.getTime() - now.getTime()) / 60000));
  const h = Math.floor(mins / 60);
  return h ? `${h}h ${mins % 60}m` : `${mins}m`;
}
