# Hiveday

A daily honeycomb puzzle. Everyone gets the same board and the same tiles.

- Place all of today's hives, flowers and ponds on the honeycomb.
- Each flower touching a hive makes 1 honey (touching two hives makes 2).
- Flowers next to a pond make double.

Move tiles as much as you like, then submit once. Your score is % of the best possible garden, and better scores grow your own garden faster.

## Dev

```
npm install
npm run dev
npm test            # rules, solver, generator, garden/streak tests
npm run generate    # writes puzzles/YYYY-MM-DD.json (60 days from launch)
```

Each puzzle is generated from the date and checked by an exact solver; it's rerolled if the obvious answer is already perfect (too easy) or far off (too hard).
