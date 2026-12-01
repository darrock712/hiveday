import { describe, expect, it } from 'vitest';
import { CELLS, NEIGHBOURS, emptyBoard } from '../src/garden.ts';
import {
  addDays, afterHint, bestMove, bestStreak, blossomFor, cheer, growth, liveHint, nextGoal, streak, streakInfo, totalDrops,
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
  it('a rain day covers one missed day after 7 played days', () => {
    const week = Array.from({ length: 7 }, (_, i) => addDays('2026-12-01', i)); // 1st..7th
    const info = streakInfo([...week, '2026-12-09'], '2026-12-09'); // missed the 8th
    expect(info.current).toBe(8);
    expect(info.rainDays).toEqual(['2026-12-08']);
    // only 6 days played: no rain day yet, so a miss breaks it
    expect(streak([...week.slice(0, 6), '2026-12-08'], '2026-12-08')).toBe(1);
  });
  it('says when a rain day is ready', () => {
    const week = Array.from({ length: 7 }, (_, i) => addDays('2026-12-01', i));
    expect(streakInfo(week, '2026-12-07').rainReady).toBe(true);
    expect(streakInfo(week.slice(0, 3), '2026-12-03').rainReady).toBe(false);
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
  });
  it('never stops growing: a fruit every 50 drops after the Honey tree', () => {
    expect(growth(100).fruit).toBe(0);
    expect(growth(149).fruit).toBe(0);
    expect(growth(150).fruit).toBe(1);
    expect(growth(160).toNextFruit).toBe(40);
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
  it('finds the single move that helps most', () => {
    const b = emptyBoard({ rocks: [], bugs: [] });
    b[centre] = 'hive';
    b[n0] = 'flower';
    b[0] = 'flower'; // far away, makes nothing
    const m = bestMove(b);
    expect(m?.tile).toBe('flower');
    expect(m?.gain).toBe(1);
  });
  it('returns null when nothing helps', () => {
    const b = emptyBoard({ rocks: [], bugs: [] });
    b[centre] = 'hive';
    b[n0] = 'flower';
    expect(bestMove(b)).toBeNull();
  });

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
    expect(liveHint(b)).toContain('isn\'t next to');
  });
  it('is quiet when everything works', () => {
    const b = emptyBoard({ rocks: [], bugs: [] });
    b[centre] = 'hive';
    b[n0] = 'flower';
    expect(liveHint(b)).toBeNull();
  });
  it('points out full hives', () => {
    const b = emptyBoard({ rocks: [], bugs: [] });
    b[centre] = 'hive';
    for (const c of NEIGHBOURS[centre].slice(0, 4)) b[c] = 'flower';
    expect(liveHint(b)).toContain('full');
    expect(afterHint(b, 60)).toContain('full hives');
  });
  it('suggests filling hives with room', () => {
    const b = emptyBoard({ rocks: [], bugs: [] });
    b[centre] = 'hive';
    b[n0] = 'flower';
    expect(afterHint(b, 60)).toContain('room');
  });
});

import { compareTip, medalOf, targets, untilMidnight } from '../src/meta.ts';

describe('targets and comparing', () => {
  it('turns medal tiers into honey numbers', () => {
    expect(targets(12)).toEqual({ silver: 9, gold: 11, diamond: 12 });
    expect(targets(10)).toEqual({ silver: 7, gold: 9, diamond: 10 });
    expect(targets(8)).toEqual({ silver: 6, gold: 7, diamond: 8 }); // gold stays below the best
    expect(targets(3)).toEqual({ silver: 1, gold: 2, diamond: 3 });
  });
  it('names the biggest difference from the best garden', () => {
    const best = emptyBoard({ rocks: [], bugs: [] });
    best[centre] = 'hive';
    for (const c of NEIGHBOURS[centre].slice(0, 3)) best[c] = 'flower';
    const mine = emptyBoard({ rocks: [], bugs: [] });
    mine[centre] = 'hive';
    mine[NEIGHBOURS[centre][0]] = 'flower';
    mine[0] = 'flower'; mine[1] = 'flower';
    expect(compareTip(mine, best, 33)).toContain('from 3 flowers, yours from 1');
    expect(compareTip(best, best, 100)).toContain('best garden there is');
  });
  it('counts down to midnight', () => {
    expect(untilMidnight(new Date(2026, 11, 1, 16, 48))).toBe('7h 12m');
    expect(untilMidnight(new Date(2026, 11, 1, 23, 50))).toBe('10m');
  });
});

describe('medals from honey', () => {
  it('matches the targets', () => {
    expect(medalOf(5, 8)).toBe('bronze');
    expect(medalOf(6, 8)).toBe('silver');
    expect(medalOf(7, 8)).toBe('gold');
    expect(medalOf(8, 8)).toBe('diamond');
  });
});
