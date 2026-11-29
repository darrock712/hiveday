import { describe, expect, it } from 'vitest';
import { type Day, startState } from '../src/engine.ts';
import { addDays, hint, meadow, streak } from '../src/meta.ts';

describe('streak', () => {
  it('counts days in a row ending today', () => {
    expect(streak(['2026-12-01', '2026-12-02', '2026-12-03'], '2026-12-03')).toBe(3);
  });
  it('stays alive until a whole day is missed', () => {
    expect(streak(['2026-12-01', '2026-12-02'], '2026-12-03')).toBe(2);
    expect(streak(['2026-12-01', '2026-12-02'], '2026-12-04')).toBe(0);
  });
  it('stops at a gap', () => {
    expect(streak(['2026-11-29', '2026-12-01', '2026-12-02'], '2026-12-02')).toBe(2);
  });
  it('crosses month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(streak(['2026-12-31', '2027-01-01'], '2027-01-01')).toBe(2);
  });
});

describe('meadow', () => {
  it('grows one flower per day, oldest first, with at least bronze', () => {
    const m = meadow([
      { date: '2026-12-02', number: 2, honey: 95, best: 100 },
      { date: '2026-12-01', number: 1, honey: 10, best: 100 },
    ]);
    expect(m.map(f => f.date)).toEqual(['2026-12-01', '2026-12-02']);
    expect(m.map(f => f.medal)).toEqual(['bronze', 'gold']);
  });
});

describe('hint', () => {
  const day = (kinds: ('hatch' | 'plant' | 'queen' | 'harvest')[]): Day => ({
    weather: 'sun',
    cards: kinds.map(k => k === 'hatch' ? { kind: k, bees: 2 } : k === 'plant' ? { kind: k, flowers: 1 } : k === 'harvest' ? { kind: k, mult: 3 } : { kind: k }) as Day['cards'],
  });

  it('suggests planting when the flowers are full', () => {
    expect(hint(startState(), day(['hatch', 'queen', 'plant']))).toBe(2); // 3 bees, 1 flower: full
  });
  it('suggests a queen when there is room', () => {
    const s = { ...startState(), flowers: 2 };
    expect(hint(s, day(['hatch', 'queen', 'plant']))).toBe(1);
  });
  it('never suggests harvest', () => {
    expect(hint(startState(), day(['harvest', 'hatch', 'queen']))).not.toBe(0);
  });
});

import { nextGoal, review } from '../src/meta.ts';
import type { Card } from '../src/engine.ts';

describe('review', () => {
  const c = {
    hatch: { kind: 'hatch', bees: 3 } as Card, plant: { kind: 'plant', flowers: 1 } as Card,
    queen: { kind: 'queen' } as Card, harvest: { kind: 'harvest', mult: 3 } as Card,
  };
  const season = (weather: ('sun' | 'rain' | 'bloom')[] = []): Day[] => Array.from({ length: 12 }, (_, i) =>
    ({ weather: weather[i] ?? 'sun', cards: [c.hatch, c.plant, i < 4 ? c.queen : c.harvest] }));

  it('blames a rained-out harvest first', () => {
    const days = season(['sun', 'sun', 'sun', 'sun', 'sun', 'rain']);
    const r = review(days, [2, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1], 40);
    expect(r.why).toContain('day 6');
  });
  it('points out sleeping bees', () => {
    const r = review(season(), Array(12).fill(0), 20);
    expect(r.tip).toContain('Plant');
  });
  it('notices a run with no harvest', () => {
    const r = review(season(), [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 50);
    expect(r.why).toContain('never used a Harvest');
  });
  it('celebrates a perfect run', () => {
    expect(review(season(), Array(12).fill(1), 100).why).toContain('best hive');
  });
  it('gives the next medal goal', () => {
    expect(nextGoal(23)).toContain('Silver');
    expect(nextGoal(95)).toContain('Diamond');
  });
});
