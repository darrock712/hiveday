import { describe, expect, it } from 'vitest';
import { CELLS, NEIGHBOURS, emptyBoard } from '../src/garden.ts';
import {
  addDays, afterHint, bestStreak, blossomFor, cheer, growth, liveHint, nextGoal, streak, totalDrops,
} from '../src/meta.ts';

const centre = CELLS.findIndex(([q, r]) => q === 0 && r === 0);
const [n0, n1] = NEIGHBOURS[centre];

describe('streaks', () => {
  it('counts days in a row and survives until a whole day is missed', () => {
    expect(streak(['2026-12-01', '2026-12-02', '2026-12-03'], '2026-12-03')).toBe(3);
    expect(streak(['2026-12-01', '2026-12-02'], '2026-12-03')).toBe(2);
    expect(streak(['2026-12-01', '2026-12-02'], '2026-12-04')).toBe(0);
  });
  it('finds the longest run ever', () => {
    expect(bestStreak(['2026-12-01', '2026-12-02', '2026-12-05', '2026-12-06', '2026-12-07'])).toBe(3);
    expect(bestStreak([])).toBe(0);
  });
  it('crosses year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('tree', () => {
  it('every day waters the tree; better days water it more', () => {
    expect(totalDrops(['bronze'])).toBe(2);
    expect(totalDrops(['diamond', 'gold', 'silver'])).toBe(12);
  });
  it('grows through stages with progress to the next one', () => {
    expect(growth(0).stage.name).toBe('Seed');
    expect(growth(4).stage.name).toBe('Sprout');
    expect(growth(8).progress).toBeCloseTo(0.5);
    expect(growth(500).next).toBeUndefined();
    expect(growth(500).progress).toBe(1);
  });
  it('unlocks a blossom colour every 7 days in a row', () => {
    expect(blossomFor(6)).toBe(0);
    expect(blossomFor(7)).toBe(1);
    expect(blossomFor(100)).toBe(3);
  });
  it('cheers every result', () => {
    expect(cheer(10)).toBe('Nice start!');
    expect(cheer(100)).toContain('Perfect');
    expect(nextGoal(50)).toContain('Silver');
  });
});

describe('hints', () => {
  it('points out a bug eating a flower first', () => {
    const b = emptyBoard({ rocks: [], bugs: [n1] });
    b[centre] = 'hive';
    const both = NEIGHBOURS[centre].find(c => NEIGHBOURS[n1].includes(c))!;
    b[both] = 'flower';
    expect(liveHint(b)).toContain('bug');
    expect(afterHint(b, 40)).toContain('next to a bug');
  });
  it('points out a lonely hive, then an idle flower', () => {
    const b = emptyBoard({ rocks: [], bugs: [] });
    b[centre] = 'hive';
    expect(liveHint(b)).toContain('no flowers');
    b[n0] = 'flower';
    b[0] = 'flower';
    expect(liveHint(b)).toContain('isn\'t touching');
  });
  it('is quiet when everything works', () => {
    const b = emptyBoard({ rocks: [], bugs: [] });
    b[centre] = 'hive';
    b[n0] = 'flower';
    expect(liveHint(b)).toBeNull();
  });
  it('suggests flowers between two hives when none are', () => {
    const b = emptyBoard({ rocks: [], bugs: [] });
    b[centre] = 'hive';
    b[n0] = 'flower';
    expect(afterHint(b, 60)).toContain('two hives');
  });
});
