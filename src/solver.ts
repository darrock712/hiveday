// Exact solver: tries every line with memo. The state is tiny, so 3^12 lines solve in milliseconds.
import { type Day, type State, SEASON_DAYS, playDay, startState } from './engine.ts';

export interface Solution {
  honey: number;
  picks: number[];
}

/** Best possible honey for a season. `allowed` can rule cards out (used by the quality checks). */
export function solve(days: Day[], allowed: (day: number, card: number) => boolean = () => true): Solution {
  const memo = new Map<string, Solution>();

  function best(s: State): Solution {
    if (s.day >= SEASON_DAYS) return { honey: 0, picks: [] };
    const key = `${s.day},${s.bees},${s.flowers},${s.queens}`;
    const hit = memo.get(key);
    if (hit) return hit;

    let top: Solution = { honey: -1, picks: [] };
    for (let c = 0; c < 3; c++) {
      if (!allowed(s.day, c)) continue;
      const r = playDay(s, days[s.day], c);
      const rest = best(r.state);
      const total = r.honeyToday + rest.honey;
      if (total > top.honey) top = { honey: total, picks: [c, ...rest.picks] };
    }
    if (top.honey < 0) top = { honey: 0, picks: [] }; // nothing allowed (only in checks)
    memo.set(key, top);
    return top;
  }

  return best(startState());
}

/** A sensible casual player: grow for the first half (flowers when bees sleep), then harvest when offered. */
export function casual(days: Day[]): Solution {
  let s = startState();
  const picks: number[] = [];
  for (let d = 0; d < SEASON_DAYS; d++) {
    const cards = days[d].cards;
    const find = (k: string) => cards.findIndex(c => c.kind === k);
    const sleeping = s.bees + s.queens > s.flowers * 3;
    const order = d < SEASON_DAYS / 2
      ? (sleeping ? ['plant', 'queen', 'hatch', 'harvest'] : ['queen', 'hatch', 'plant', 'harvest'])
      : (sleeping ? ['harvest', 'plant', 'hatch', 'queen'] : ['harvest', 'hatch', 'plant', 'queen']);
    const pick = order.map(find).find(i => i >= 0) ?? 0;
    picks.push(pick);
    s = playDay(s, days[d], pick).state;
  }
  return { honey: s.honey, picks };
}

/** A naive player: always takes the card that makes the most honey today. */
export function greedy(days: Day[]): Solution {
  let s = startState();
  const picks: number[] = [];
  for (let d = 0; d < SEASON_DAYS; d++) {
    let pick = 0;
    let most = -1;
    for (let c = 0; c < 3; c++) {
      const h = playDay(s, days[d], c).honeyToday;
      if (h > most) { most = h; pick = c; }
    }
    picks.push(pick);
    s = playDay(s, days[d], pick).state;
  }
  return { honey: s.honey, picks };
}
