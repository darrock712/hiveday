// Things that last between days: streaks and the garden you grow. Pure functions.
import { type Board, type Medal, NEIGHBOURS, score } from './garden.ts';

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

// ---------- the garden you collect ----------

/** Plants earned for a day. Better days grow the garden faster; every day grows something. */
export const PLANTS_FOR: Record<Medal, number> = { bronze: 1, silver: 2, gold: 3, diamond: 5 };

export interface GardenLevel { name: string; from: number; size: number; plants: string[] }

/** Garden sizes. Each one is a bigger plot with new kinds of plants. */
export const LEVELS: GardenLevel[] = [
  { name: 'Flower pot', from: 0, size: 4, plants: ['🌱', '🌼'] },
  { name: 'Window box', from: 5, size: 9, plants: ['🌼', '🌷'] },
  { name: 'Flower bed', from: 15, size: 16, plants: ['🌼', '🌷', '🌻'] },
  { name: 'Cottage garden', from: 35, size: 30, plants: ['🌼', '🌷', '🌻', '🌹', '🪻'] },
  { name: 'Wild meadow', from: 70, size: 48, plants: ['🌼', '🌷', '🌻', '🌹', '🪻', '🌺', '🍀'] },
  { name: 'Royal orchard', from: 120, size: 70, plants: ['🌼', '🌷', '🌻', '🌹', '🪻', '🌺', '🍀', '🌳', '🍎'] },
];

export function levelFor(plants: number): { level: GardenLevel; next?: GardenLevel; index: number } {
  let index = 0;
  LEVELS.forEach((l, i) => { if (plants >= l.from) index = i; });
  return { level: LEVELS[index], next: LEVELS[index + 1], index };
}

export function totalPlants(medals: Medal[]): number {
  return medals.reduce((t, m) => t + PLANTS_FOR[m], 0);
}

/** The garden as a list of plants to draw, oldest first. Deterministic so it looks the same every visit. */
export function gardenPlants(plants: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < plants; i++) {
    const { level } = levelFor(i);
    out.push(level.plants[(i * 7 + 3) % level.plants.length]);
  }
  return out;
}

export function nextGoal(pct: number): string {
  if (pct >= 100) return 'You found the perfect garden!';
  if (pct >= 90) return 'Next: 💎 Diamond at 100%';
  if (pct >= 70) return 'Next: 🥇 Gold at 90%';
  return 'Next: 🥈 Silver at 70%';
}

// ---------- gentle hints while placing ----------

/** One short, live hint about the board as it is now, or null when there's nothing to point out. */
export function liveHint(b: Board): string | null {
  const s = score(b);
  const idleFlower = b.some((t, i) => t === 'flower' && !s.working.has(i));
  const lonelyHive = [...s.perHive.values()].some(v => v === 0);
  const dryPond = b.some((t, i) => t === 'pond' && !NEIGHBOURS[i].some(n => b[n] === 'flower' && s.working.has(n)));
  if (lonelyHive) return 'A hive has no flowers next to it yet.';
  if (idleFlower) return 'A flower isn\'t touching any hive, so it makes nothing.';
  if (dryPond && b.includes('flower')) return 'Ponds only help working flowers right next to them.';
  return null;
}
