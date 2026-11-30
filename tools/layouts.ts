// Prints a day's obvious and best layouts, for screenshots and reviews.
// Usage: node tools/layouts.ts [YYYY-MM-DD]
import { readFileSync } from 'node:fs';
import { decode, encode, score } from '../src/garden.ts';
import { obvious } from '../src/solver.ts';

const date = process.argv[2] ?? '2026-11-29';
const p = JSON.parse(readFileSync(`puzzles/${date}.json`, 'utf8'));
const o = obvious(p);
console.log(JSON.stringify({ obvious: encode(o.board), obviousHoney: o.honey, best: p.layout, bestHoney: score(decode(p.layout)).honey }));
