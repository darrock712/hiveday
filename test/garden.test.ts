import { describe, expect, it } from 'vitest';
import {
  type Board, CELLS, HIVE_SIZE, NEIGHBOURS, decode, emptyBoard, encode, feed, flowerValue, medalFor, percentOfBest, remaining, score,
} from '../src/garden.ts';
import { checkQuality, isBugSunday, makeBoard, makePuzzle, puzzleNumber } from '../src/generate.ts';
import { bestFlowers, obvious, solve } from '../src/solver.ts';

const centre = CELLS.findIndex(([q, r]) => q === 0 && r === 0);
const ring = NEIGHBOURS[centre];
const [n0, n1, n2] = ring;
const blank = () => emptyBoard({ rocks: [], bugs: [] });

describe('board', () => {
  it('is a radius-3 honeycomb with 6 neighbours in the middle', () => {
    expect(CELLS).toHaveLength(37);
    expect(ring).toHaveLength(6);
  });
});

describe('score: full hives', () => {
  it('a flower next to a hive makes 1 honey', () => {
    const b = blank();
    b[centre] = 'hive'; b[n0] = 'flower';
    expect(score(b).honey).toBe(1);
  });
  it('a hive uses at most 3 flowers', () => {
    const b = blank();
    b[centre] = 'hive';
    for (const c of ring) b[c] = 'flower'; // 6 flowers around one hive
    const s = score(b);
    expect(s.honey).toBe(HIVE_SIZE);
    expect([...s.state.values()].filter(x => x === 'full')).toHaveLength(3);
  });
  it('a flower between two hives feeds only one of them', () => {
    const b = blank();
    b[n0] = 'hive'; b[n1] = 'hive';
    const both = NEIGHBOURS[n0].find(c => NEIGHBOURS[n1].includes(c) && c !== centre)!;
    b[both] = 'flower';
    expect(score(b).honey).toBe(1);
  });
  it('a full hive hands a flower to another hive when that makes room', () => {
    // The centre hive has 4 flowers next to it; one of them also touches a second hive.
    const b = blank();
    b[centre] = 'hive';
    const other = NEIGHBOURS[n0].find(c => !ring.includes(c) && c !== centre)!;
    b[other] = 'hive';
    b[n0] = 'flower'; // touches both hives
    b[n2] = 'flower'; b[ring[3]] = 'flower'; b[ring[4]] = 'flower'; // only the centre hive
    expect(score(b).honey).toBe(4);
  });
  it('a pond makes the flowers next to it worth 2', () => {
    const b = blank();
    b[centre] = 'hive'; b[n0] = 'flower';
    b[NEIGHBOURS[n0].find(c => c !== centre)!] = 'pond';
    expect(score(b).honey).toBe(2);
  });
  it('a flower next to a bug makes nothing', () => {
    const b = emptyBoard({ rocks: [], bugs: [n1] });
    b[centre] = 'hive';
    const both = ring.find(c => NEIGHBOURS[n1].includes(c))!;
    b[both] = 'flower';
    expect(score(b).honey).toBe(0);
    expect(score(b).state.get(both)).toBe('eaten');
  });
  it('a flower away from every hive makes nothing', () => {
    const b = blank();
    b[centre] = 'hive'; b[0] = 'flower';
    expect(score(b).state.get(0)).toBe('idle');
    expect(score(b).perHive.get(centre)).toBe(0);
  });
  it('encodes and decodes a board', () => {
    const b = emptyBoard({ rocks: [3], bugs: [n1] });
    b[centre] = 'hive'; b[n0] = 'flower'; b[n2] = 'pond';
    expect(decode(encode(b))).toEqual(b);
  });
  it('counts what is left in the tray', () => {
    const b = emptyBoard({ rocks: [5], bugs: [] });
    b[centre] = 'hive'; b[n2] = 'flower';
    expect(remaining({ tray: { hive: 2, flower: 5, pond: 1 } }, b)).toEqual({ hive: 1, flower: 4, pond: 1 });
  });
  it('medals and percent', () => {
    expect(percentOfBest(95, 100)).toBe(95);
    expect(medalFor(0)).toBe('bronze');
    expect(medalFor(100)).toBe('diamond');
  });
});

/** Tries every way to give each flower to one of its hives (or none), respecting hive size. */
function bruteFeed(b: Board): number {
  const flowers = b.map((t, i) => (t === 'flower' ? i : -1)).filter(i => i >= 0);
  let top = 0;
  const load = new Map<number, number>();
  const go = (k: number, sum: number) => {
    if (k === flowers.length) { top = Math.max(top, sum); return; }
    go(k + 1, sum);
    const f = flowers[k];
    const v = flowerValue(b, f);
    if (v === 0) return;
    for (const h of NEIGHBOURS[f]) {
      if (b[h] !== 'hive' || (load.get(h) ?? 0) >= HIVE_SIZE) continue;
      load.set(h, (load.get(h) ?? 0) + 1);
      go(k + 1, sum + v);
      load.set(h, load.get(h)! - 1);
    }
  };
  go(0, 0);
  return top;
}

/** A small seeded random board around the middle, for the brute-force checks. */
function randomBoard(seed: number): Board {
  let x = seed;
  const rnd = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  const b = blank();
  const tiles = ['hive', 'hive', 'hive', 'pond', 'flower', 'flower', 'flower', 'flower', 'flower', 'flower', 'flower', 'flower', 'bug'] as const;
  const near = [...new Set([centre, ...ring, ...ring.flatMap(c => NEIGHBOURS[c])])];
  for (const t of tiles) {
    const free = near.filter(c => b[c] === null);
    b[free[Math.floor(rnd() * free.length)]] = t;
  }
  return b;
}

describe('feeding flowers to hives', () => {
  it('always finds the best way to feed them (matches brute force)', () => {
    for (let s = 1; s <= 60; s++) {
      const b = randomBoard(s);
      expect(score(b).honey).toBe(bruteFeed(b));
    }
  });
  it('never gives a hive more than 3 flowers', () => {
    for (let s = 1; s <= 30; s++) {
      const b = randomBoard(s);
      const counts = new Map<number, number>();
      for (const h of feed(b, b.map((t, i) => (t === 'flower' ? i : -1)).filter(i => i >= 0)).values()) counts.set(h, (counts.get(h) ?? 0) + 1);
      for (const c of counts.values()) expect(c).toBeLessThanOrEqual(HIVE_SIZE);
    }
  });
});

/** Tries every placement of every tile on a small area: slow, so only for tiny trays. */
function bruteSolve(p: { rocks: number[]; bugs: number[]; tray: { hive: number; flower: number; pond: number } }): number {
  const base = emptyBoard(p);
  const free = base.map((t, i) => (t === null ? i : -1)).filter(i => i >= 0);
  let top = 0;
  const tiles = [...Array(p.tray.hive).fill('hive'), ...Array(p.tray.pond).fill('pond'), ...Array(p.tray.flower).fill('flower')];
  const go = (k: number, b: Board, from: number) => {
    if (k === tiles.length) { top = Math.max(top, score(b).honey); return; }
    // tiles of the same kind go in increasing cell order, to skip duplicate layouts
    const start = k > 0 && tiles[k] === tiles[k - 1] ? from : 0;
    for (let j = start; j < free.length; j++) {
      const c = free[j];
      if (b[c] !== null) continue;
      b[c] = tiles[k];
      go(k + 1, b, j + 1);
      b[c] = null;
    }
  };
  go(0, [...base], 0);
  return top;
}

describe('solver', () => {
  it('matches brute force on small boards', () => {
    const area = new Set([centre, ...ring, ...NEIGHBOURS[n0], ...NEIGHBOURS[n2]]);
    const rocks = CELLS.map((_, i) => i).filter(i => !area.has(i));
    for (const tray of [{ hive: 1, pond: 1, flower: 4 }, { hive: 2, pond: 0, flower: 5 }, { hive: 2, pond: 1, flower: 3 }]) {
      expect(solve({ rocks, bugs: [], tray }).honey).toBe(bruteSolve({ rocks, bugs: [], tray }));
    }
    const bug = [...area].find(c => !ring.includes(c) && c !== centre)!;
    const rocks2 = rocks.filter(r => r !== bug);
    const tray = { hive: 2, pond: 1, flower: 4 };
    expect(solve({ rocks: rocks2, bugs: [bug], tray }).honey).toBe(bruteSolve({ rocks: rocks2, bugs: [bug], tray }));
  }, 300000);
  it('bestFlowers respects hive size', () => {
    const b = blank();
    b[centre] = 'hive';
    expect(bestFlowers(b, 6).honey).toBe(3);
  });
  it('its board places every tile and scores what it says; never worse than the obvious answer', () => {
    const p = makeBoard('solver-check');
    const s = solve(p);
    expect(score(s.board).honey).toBe(s.honey);
    expect(remaining(p, s.board)).toEqual({ hive: 0, flower: 0, pond: 0 });
    expect(s.honey).toBeGreaterThanOrEqual(obvious(p).honey);
  }, 120000);
});

describe('generator', () => {
  it('the same seed always gives the same board', () => {
    expect(makeBoard('a')).toEqual(makeBoard('a'));
    expect(makeBoard('a')).not.toEqual(makeBoard('b'));
  });
  it('puts at most one bug in the middle ring', () => {
    const middle = new Set([centre, ...ring]);
    for (let i = 0; i < 40; i++) {
      const p = makeBoard('bugs:' + i, i % 2 === 0);
      expect(p.bugs.filter(b => middle.has(b)).length).toBeLessThanOrEqual(1);
      expect(new Set([...p.bugs, ...p.rocks]).size).toBe(p.bugs.length + p.rocks.length);
    }
  });
  it('Bug Sundays have more bugs', () => {
    expect(isBugSunday('2026-12-06')).toBe(true);
    expect(isBugSunday('2026-12-07')).toBe(false);
    expect(makeBoard('sun', true).bugs.length).toBeGreaterThanOrEqual(4);
  });
  it('weekday themes change the board, not the rules', () => {
    expect(makeBoard('w', 'windy').tray.pond).toBe(0);
    expect(makeBoard('t', 'twoPond').tray.pond).toBe(2);
    expect(makeBoard('f', 'flower').tray.flower).toBeGreaterThanOrEqual(10);
    expect(makeBoard('r', 'tight').rocks.length).toBeGreaterThanOrEqual(6);
  });
  it('numbers puzzles from launch day', () => {
    expect(puzzleNumber('2026-11-29')).toBe(1);
  });
  it('a daily puzzle passes the quality check and stores a true best layout', () => {
    const p = makePuzzle('2026-11-30');
    expect(checkQuality(p).ok).toBe(true);
    expect(score(decode(p.layout)).honey).toBe(p.best);
    for (const g of p.bugs) expect(decode(p.layout)[g]).toBe('bug');
  }, 300000);
});
