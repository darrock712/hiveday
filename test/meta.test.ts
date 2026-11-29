import { describe, expect, it } from 'vitest';
import { CELLS, NEIGHBOURS, emptyBoard } from '../src/garden.ts';
import { addDays, gardenPlants, levelFor, liveHint, nextGoal, streak, totalPlants } from '../src/meta.ts';

describe('streak', () => {
  it('counts days in a row and survives until a whole day is missed', () => {
    expect(streak(['2026-12-01', '2026-12-02', '2026-12-03'], '2026-12-03')).toBe(3);
    expect(streak(['2026-12-01', '2026-12-02'], '2026-12-03')).toBe(2);
    expect(streak(['2026-12-01', '2026-12-02'], '2026-12-04')).toBe(0);
  });
  it('crosses year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('garden', () => {
  it('better days grow more plants, but every day grows one', () => {
    expect(totalPlants(['bronze'])).toBe(1);
    expect(totalPlants(['diamond', 'gold', 'silver'])).toBe(10);
  });
  it('grows into bigger gardens', () => {
    expect(levelFor(0).level.name).toBe('Flower pot');
    expect(levelFor(5).level.name).toBe('Window box');
    expect(levelFor(4).next?.from).toBe(5);
    expect(levelFor(500).next).toBeUndefined();
  });
  it('draws the same garden every time', () => {
    expect(gardenPlants(12)).toEqual(gardenPlants(12));
    expect(gardenPlants(12)).toHaveLength(12);
  });
  it('gives the next medal goal', () => {
    expect(nextGoal(50)).toContain('Silver');
    expect(nextGoal(100)).toContain('perfect');
  });
});

describe('liveHint', () => {
  const centre = CELLS.findIndex(([q, r]) => q === 0 && r === 0);
  it('points out a lonely hive, then an idle flower', () => {
    const b = emptyBoard({ rocks: [] });
    b[centre] = 'hive';
    expect(liveHint(b)).toContain('no flowers');
    b[NEIGHBOURS[centre][0]] = 'flower';
    b[0] = 'flower';
    expect(liveHint(b)).toContain('isn\'t touching');
  });
  it('is quiet when everything works', () => {
    const b = emptyBoard({ rocks: [] });
    b[centre] = 'hive';
    b[NEIGHBOURS[centre][0]] = 'flower';
    expect(liveHint(b)).toBeNull();
  });
});
