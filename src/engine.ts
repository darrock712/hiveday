// Hiveday rules. Pure functions only: the game UI and the offline solver both use this file.

export const SEASON_DAYS = 12;
export const BEES_PER_FLOWER = 3;
export const START = { bees: 3, flowers: 1 } as const;

export type Weather = 'sun' | 'rain' | 'bloom';

export type Card =
  | { kind: 'hatch'; bees: number }
  | { kind: 'plant'; flowers: number }
  | { kind: 'queen' }
  | { kind: 'harvest'; mult: number };

export interface Day {
  weather: Weather;
  cards: [Card, Card, Card];
}

export interface Puzzle {
  number: number;
  date: string; // YYYY-MM-DD
  days: Day[];
  best: number; // solver's best honey
}

export interface State {
  day: number; // index of the next day to play, 0..SEASON_DAYS
  bees: number;
  flowers: number;
  queens: number;
  honey: number;
}

export interface DayResult {
  state: State;
  honeyToday: number;
  fed: number;
  sleeping: number;
}

export function startState(): State {
  return { day: 0, bees: START.bees, flowers: START.flowers, queens: 0, honey: 0 };
}

export function weatherMult(w: Weather): number {
  return w === 'rain' ? 0 : w === 'bloom' ? 2 : 1;
}

/** Play one day: morning queen bees, then the card, then the hive makes honey. */
export function playDay(s: State, day: Day, cardIndex: number): DayResult {
  if (s.day >= SEASON_DAYS) throw new Error('season is over');
  const card = day.cards[cardIndex];
  if (!card) throw new Error(`no card at index ${cardIndex}`);

  let bees = s.bees + s.queens; // each queen lays one bee every morning
  let flowers = s.flowers;
  let queens = s.queens;
  let mult = weatherMult(day.weather);

  switch (card.kind) {
    case 'hatch': bees += card.bees; break;
    case 'plant': flowers += card.flowers; break;
    case 'queen': queens += 1; break;
    case 'harvest': mult *= card.mult; break;
  }

  const fed = Math.min(bees, flowers * BEES_PER_FLOWER);
  const honeyToday = fed * mult;
  return {
    state: { day: s.day + 1, bees, flowers, queens, honey: s.honey + honeyToday },
    honeyToday,
    fed,
    sleeping: bees - fed,
  };
}

/** Replay a whole list of picks from the start. */
export function replay(days: Day[], picks: number[]): State {
  let s = startState();
  picks.forEach((p, i) => { s = playDay(s, days[i], p).state; });
  return s;
}

export function percentOfBest(honey: number, best: number): number {
  return best <= 0 ? 100 : Math.floor((honey / best) * 100);
}

export type Medal = 'bronze' | 'silver' | 'gold' | 'diamond';

export function medalFor(pct: number): Medal {
  if (pct >= 100) return 'diamond';
  if (pct >= 90) return 'gold';
  if (pct >= 70) return 'silver';
  return 'bronze'; // every submitted run earns at least bronze
}
