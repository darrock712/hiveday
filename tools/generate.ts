// Writes puzzles/YYYY-MM-DD.json for a run of days.
// Usage: npm run generate -- [startDate] [days]   (defaults: launch date, 60 days)
import { mkdirSync, writeFileSync } from 'node:fs';
import { LAUNCH_DATE, makePuzzle } from '../src/generate.ts';

const start = process.argv[2] ?? LAUNCH_DATE;
const count = Number(process.argv[3] ?? 60);
mkdirSync('puzzles', { recursive: true });

let rerolls = 0;
for (let i = 0; i < count; i++) {
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + i);
  const date = d.toISOString().slice(0, 10);
  const { attempts, obvious: _obvious, ...puzzle } = makePuzzle(date);
  rerolls += attempts - 1;
  writeFileSync(`puzzles/${date}.json`, JSON.stringify(puzzle) + '\n');
}
console.log(`wrote ${count} puzzles from ${start} (${rerolls} seeds rerolled by the quality check)`);
