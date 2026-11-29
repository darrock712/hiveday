// Prints how raw (un-rerolled) seasons play, to tune TUNING in src/generate.ts.
// Usage: npm run balance [-- count]
import { checkQuality, makePuzzle, makeSeason } from '../src/generate.ts';
import { casual, solve } from '../src/solver.ts';

const count = Number(process.argv[2] ?? 60);
let pass = 0;
const ratios: number[] = [];
const bests: number[] = [];
const casuals: number[] = [];
let queenInBest = 0;
let harvestOnBloom = 0;

for (let i = 0; i < count; i++) {
  const days = makeSeason(`balance:${i}`);
  const q = checkQuality(days);
  if (q.ok) pass++;
  ratios.push(q.greedyRatio);
  bests.push(q.best);
  casuals.push(casual(days).honey / q.best);
  const line = solve(days).picks;
  if (line.some((c, d) => days[d].cards[c].kind === 'queen')) queenInBest++;
  if (line.some((c, d) => days[d].cards[c].kind === 'harvest' && days[d].weather === 'bloom')) harvestOnBloom++;
}

const avg = (a: number[]) => a.reduce((t, x) => t + x, 0) / a.length;
const sorted = [...ratios].sort((a, b) => a - b);
console.log(`raw seasons: ${count}, pass quality: ${pass} (${Math.round((pass / count) * 100)}%)`);
console.log(`greedy % of best: avg ${Math.round(avg(ratios) * 100)}, min ${Math.round(sorted[0] * 100)}, median ${Math.round(sorted[count >> 1] * 100)}, max ${Math.round(sorted[count - 1] * 100)}`);
const cs = [...casuals].sort((a, b) => a - b);
console.log(`casual % of best: avg ${Math.round(avg(casuals) * 100)}, min ${Math.round(cs[0] * 100)}, median ${Math.round(cs[count >> 1] * 100)}, max ${Math.round(cs[count - 1] * 100)}`);
console.log(`best honey: avg ${Math.round(avg(bests))}, min ${Math.min(...bests)}, max ${Math.max(...bests)}`);
console.log(`best line uses a queen: ${queenInBest}/${count}, harvests on a bloom: ${harvestOnBloom}/${count}`);

const t0 = performance.now();
const p = makePuzzle('2026-12-01');
console.log(`makePuzzle 2026-12-01: best ${p.best}, attempts ${p.attempts}, ${Math.round(performance.now() - t0)} ms`);
