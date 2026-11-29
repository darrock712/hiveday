import { describe, expect, it } from 'vitest';
import { type Board, CELLS, NEIGHBOURS, decode, emptyBoard, encode, medalFor, percentOfBest, remaining, score } from '../src/garden.ts';
import { checkQuality, isBugSunday, makeBoard, makePuzzle, puzzleNumber } from '../src/generate.ts';
import { bestFlowers, obvious, solve } from '../src/solver.ts';

const centre = CELLS.findIndex(([q, r]) => q === 0 && r === 0);
const [n0, n1, n2] = NEIGHBOURS[centre];

describe('board', () => {
  it('is a radius-3 honeycomb with 6 neighbours in the middle', () => {
    expect(CELLS).toHaveLength(37);
    expect(NEIGHBOURS[centre]).toHaveLength(6);
  });
});

describe('score', () => {
  it('a flower touching a hive makes 1 honey', () => {
    const b: Board = emptyBoard({ rocks: [], bugs: [] });
    b[centre] = 'hive'; b[n0] = 'flower';
    expect(score(b).honey).toBe(1);
  });
  it('a flower touching two hives makes 1 for each', () => {
    const b: Board = emptyBoard({ rocks: [], bugs: [] });
    b[n0] = 'hive'; b[n1] = 'hive';
    // a cell touching both n0 and n1
    const both = NEIGHBOURS[n0].find(c => NEIGHBOURS[n1].includes(c) && c !== centre)!;
    b[both] = 'flower';
    expect(score(b).honey).toBe(2);
  });
  it('a pond doubles the flowers it touches', () => {
    const b: Board = emptyBoard({ rocks: [], bugs: [] });
    b[centre] = 'hive'; b[n0] = 'flower';
    const pondSpot = NEIGHBOURS[n0].find(c => c !== centre)!;
    b[pondSpot] = 'pond';
    expect(score(b).honey).toBe(2);
  });
  it('flowers away from hives make nothing and are not working', () => {
    const b: Board = emptyBoard({ rocks: [], bugs: [] });
    b[centre] = 'hive'; b[0] = 'flower';
    const s = score(b);
    expect(s.honey).toBe(0);
    expect(s.working.has(0)).toBe(false);
    expect(s.perHive.get(centre)).toBe(0);
  });
  it('a flower next to a bug makes nothing, even next to a hive', () => {
    const b: Board = emptyBoard({ rocks: [], bugs: [n1] });
    b[centre] = 'hive';
    const both = NEIGHBOURS[centre].find(c => NEIGHBOURS[n1].includes(c))!;
    b[both] = 'flower';
    expect(score(b).honey).toBe(0);
    expect(score(b).working.has(both)).toBe(false);
  });
  it('encodes and decodes a board', () => {
    const b: Board = emptyBoard({ rocks: [3], bugs: [n1] });
    b[centre] = 'hive'; b[n0] = 'flower'; b[n2] = 'pond';
    expect(decode(encode(b))).toEqual(b);
    expect(encode(b)).toHaveLength(37);
  });
  it('counts what is left in the tray', () => {
    const b: Board = emptyBoard({ rocks: [5], bugs: [] });
    b[centre] = 'hive'; b[n2] = 'flower';
    expect(remaining({ tray: { hive: 2, flower: 5, pond: 1 } }, b)).toEqual({ hive: 1, flower: 4, pond: 1 });
  });
  it('medals and percent', () => {
    expect(percentOfBest(95, 100)).toBe(95);
    expect(medalFor(0)).toBe('bronze');
    expect(medalFor(100)).toBe('diamond');
  });
});

/** Tries every placement of hives and ponds AND flowers: slow, so only for tiny trays. */
function bruteForce(p: { rocks: number[]; bugs: number[]; tray: { hive: number; flower: number; pond: number } }): number {
  const base = emptyBoard(p);
  const free = base.map((t, i) => (t === null ? i : -1)).filter(i => i >= 0);
  let top = 0;
  const tiles = [...Array(p.tray.hive).fill('hive'), ...Array(p.tray.pond).fill('pond'), ...Array(p.tray.flower).fill('flower')];
  const go = (k: number, b: Board, from: number[]) => {
    if (k === tiles.length) { top = Math.max(top, score(b).honey); return; }
    for (const c of from) {
      if (b[c] !== null) continue;
      b[c] = tiles[k];
      go(k + 1, b, from);
      b[c] = null;
    }
  };
  go(0, [...base], free);
  return top;
}

describe('solver', () => {
  it('matches brute force on small trays', () => {
    // Keep it near the middle so brute force stays small.
    const ring = new Set([centre, ...NEIGHBOURS[centre], ...NEIGHBOURS[n0]]);
    const rocks = CELLS.map((_, i) => i).filter(i => !ring.has(i));
    for (const tray of [{ hive: 1, pond: 1, flower: 3 }, { hive: 2, pond: 0, flower: 3 }, { hive: 2, pond: 1, flower: 2 }]) {
      expect(solve({ rocks, bugs: [], tray }).honey).toBe(bruteForce({ rocks, bugs: [], tray }));
      const bugs = [NEIGHBOURS[n0].find(c => !NEIGHBOURS[centre].includes(c) && c !== centre && ring.has(c))!];
      const rocks2 = rocks.filter(r => !bugs.includes(r));
      expect(solve({ rocks: rocks2, bugs, tray }).honey).toBe(bruteForce({ rocks: rocks2, bugs, tray }));
    }
  }, 60000);
  it('its board places every tile and scores what it says', () => {
    const p = makeBoard('solver-check');
    const s = solve(p);
    expect(score(s.board).honey).toBe(s.honey);
    expect(remaining(p, s.board)).toEqual({ hive: 0, flower: 0, pond: 0 });
  }, 60000);
  it('is never worse than the obvious answer', () => {
    const p = makeBoard('obvious-check');
    expect(solve(p).honey).toBeGreaterThanOrEqual(obvious(p).honey);
  }, 60000);
  it('bestFlowers picks the highest-value cells', () => {
    const b: Board = emptyBoard({ rocks: [], bugs: [] });
    b[centre] = 'hive';
    expect(bestFlowers(b, 6).honey).toBe(6);
    expect(bestFlowers(b, 8).honey).toBe(6);
  });
});

describe('generator', () => {
  it('the same seed always gives the same board', () => {
    expect(makeBoard('a')).toEqual(makeBoard('a'));
    expect(makeBoard('a')).not.toEqual(makeBoard('b'));
  });
  it('puts at most one bug in the middle ring', () => {
    const middle = new Set([centre, ...NEIGHBOURS[centre]]);
    for (let i = 0; i < 40; i++) {
      const p = makeBoard('bugs:' + i, i % 2 === 0);
      expect(p.bugs.filter(b => middle.has(b)).length).toBeLessThanOrEqual(1);
      expect(new Set([...p.bugs, ...p.rocks]).size).toBe(p.bugs.length + p.rocks.length);
    }
  });
  it('Bug Sundays have more bugs', () => {
    expect(isBugSunday('2026-12-06')).toBe(true);
    expect(isBugSunday('2026-12-07')).toBe(false);
    expect(makeBoard('sun', true).bugs.length).toBeGreaterThanOrEqual(3);
  });
  it('numbers puzzles from launch day', () => {
    expect(puzzleNumber('2026-11-29')).toBe(1);
  });
  it('a daily puzzle passes the quality check and stores the true best', () => {
    const p = makePuzzle('2026-12-01');
    expect(checkQuality(p).ok).toBe(true);
    expect(p.best).toBe(solve(p).honey);
    expect(score(decode(p.layout)).honey).toBe(p.best);
    for (const g of p.bugs) expect(decode(p.layout)[g]).toBe('bug');
  }, 60000);
});
