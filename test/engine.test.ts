import { describe, expect, it } from 'vitest';
import {
  type Card, type Day, type Weather, SEASON_DAYS, medalFor, percentOfBest, playDay, replay, startState,
} from '../src/engine.ts';

const hatch: Card = { kind: 'hatch', bees: 2 };
const plant: Card = { kind: 'plant', flowers: 1 };
const queen: Card = { kind: 'queen' };
const harvest: Card = { kind: 'harvest', mult: 3 };
const day = (weather: Weather = 'sun', cards: Day['cards'] = [hatch, plant, queen]): Day => ({ weather, cards });

describe('playDay', () => {
  it('fed bees make 1 honey each on a sunny day', () => {
    const r = playDay(startState(), day(), 1); // plant: 3 bees, 2 flowers
    expect(r.fed).toBe(3);
    expect(r.honeyToday).toBe(3);
    expect(r.state.flowers).toBe(2);
  });

  it('bees beyond the flower cap sleep and make nothing', () => {
    const r = playDay(startState(), day(), 0); // hatch: 5 bees, 1 flower feeds 3
    expect(r.fed).toBe(3);
    expect(r.sleeping).toBe(2);
    expect(r.honeyToday).toBe(3);
  });

  it('a queen adds one bee every morning after she is played', () => {
    let s = playDay(startState(), day(), 2).state; // queen
    expect(s.bees).toBe(3);
    s = playDay(s, day(), 1).state; // next morning +1 bee
    expect(s.bees).toBe(4);
    s = playDay(s, day(), 1).state;
    expect(s.bees).toBe(5);
  });

  it('queens stack', () => {
    let s = playDay(startState(), day(), 2).state;
    s = playDay(s, day(), 2).state; // +1 this morning, 2 queens now
    s = playDay(s, day(), 1).state; // +2 this morning
    expect(s.queens).toBe(2);
    expect(s.bees).toBe(6);
  });

  it('harvest multiplies today only', () => {
    const d = day('sun', [harvest, plant, queen]);
    let r = playDay(startState(), d, 0);
    expect(r.honeyToday).toBe(9);
    r = playDay(r.state, d, 1);
    expect(r.honeyToday).toBe(3); // 3 bees, back to x1
  });

  it('rain makes no honey but cards still work', () => {
    const r = playDay(startState(), day('rain'), 1);
    expect(r.honeyToday).toBe(0);
    expect(r.state.flowers).toBe(2);
  });

  it('bloom doubles honey, and harvest on bloom gives x6', () => {
    expect(playDay(startState(), day('bloom'), 1).honeyToday).toBe(6);
    expect(playDay(startState(), day('bloom', [harvest, plant, queen]), 0).honeyToday).toBe(18);
  });

  it('never changes the input state', () => {
    const s = startState();
    playDay(s, day(), 0);
    expect(s).toEqual(startState());
  });

  it('refuses to play past the end of the season', () => {
    const s = { ...startState(), day: SEASON_DAYS };
    expect(() => playDay(s, day(), 0)).toThrow();
  });
});

describe('replay', () => {
  it('replays a fixed season exactly', () => {
    const days = Array.from({ length: SEASON_DAYS }, (_, i) =>
      day(i === 9 ? 'bloom' : i === 4 ? 'rain' : 'sun', [hatch, plant, i >= 9 ? harvest : queen]));
    const picks = [2, 1, 0, 1, 0, 1, 0, 1, 0, 2, 2, 2];
    const a = replay(days, picks);
    const b = replay(days, picks);
    expect(a).toEqual(b);
    expect(a.day).toBe(SEASON_DAYS);
    expect(a.honey).toBeGreaterThan(0);
  });
});

describe('scoring', () => {
  it('percent of best rounds down and allows beating the solver', () => {
    expect(percentOfBest(94, 100)).toBe(94);
    expect(percentOfBest(999, 1000)).toBe(99);
    expect(percentOfBest(120, 100)).toBe(120);
  });

  it('every run earns at least bronze', () => {
    expect(medalFor(0)).toBe('bronze');
    expect(medalFor(70)).toBe('silver');
    expect(medalFor(90)).toBe('gold');
    expect(medalFor(100)).toBe('diamond');
  });
});
