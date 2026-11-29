import { describe, expect, it } from 'vitest';
import { type Day, SEASON_DAYS, playDay, replay, startState } from '../src/engine.ts';
import { checkQuality, makePuzzle, makeSeason, puzzleNumber } from '../src/generate.ts';
import { casual, greedy, solve } from '../src/solver.ts';

/** Tries every one of the 3^12 lines, to check the memo solver. */
function bruteForce(days: Day[]): number {
  let top = 0;
  const go = (s: ReturnType<typeof startState>) => {
    if (s.day === SEASON_DAYS) { top = Math.max(top, s.honey); return; }
    for (let c = 0; c < 3; c++) go(playDay(s, days[s.day], c).state);
  };
  go(startState());
  return top;
}

describe('generator', () => {
  it('the same seed always gives the same season', () => {
    expect(makeSeason('a')).toEqual(makeSeason('a'));
    expect(makeSeason('a')).not.toEqual(makeSeason('b'));
  });

  it('makes 12 days of 3 different cards, sunny on day 1', () => {
    const days = makeSeason('shape');
    expect(days).toHaveLength(SEASON_DAYS);
    expect(days[0].weather).toBe('sun');
    for (const d of days) {
      expect(new Set(d.cards.map(c => c.kind)).size).toBe(3);
    }
  });

  it('numbers puzzles from launch day', () => {
    expect(puzzleNumber('2026-12-01')).toBe(1);
    expect(puzzleNumber('2026-12-12')).toBe(12);
  });

  it('daily puzzles pass the quality check and store the true best', () => {
    for (const date of ['2026-12-01', '2026-12-02', '2026-12-25']) {
      const p = makePuzzle(date);
      expect(checkQuality(p.days).ok).toBe(true);
      expect(p.best).toBe(solve(p.days).honey);
    }
  });
});

describe('solver', () => {
  it('matches brute force over every line', () => {
    for (const seed of ['bf1', 'bf2']) {
      const days = makeSeason(seed);
      expect(solve(days).honey).toBe(bruteForce(days));
    }
  });

  it('its picks replay to its score, and it beats both simple players', () => {
    const days = makeSeason('replay');
    const best = solve(days);
    expect(replay(days, best.picks).honey).toBe(best.honey);
    expect(best.honey).toBeGreaterThanOrEqual(greedy(days).honey);
    expect(best.honey).toBeGreaterThanOrEqual(casual(days).honey);
  });
});
