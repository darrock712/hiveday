# Hiveday

A daily honeycomb puzzle. Everyone gets the same board and the same tiles.

- Place all of today's hives, flowers and ponds on the honeycomb.
- Each flower next to a hive makes 1 honey. A hive uses up to 3 flowers, and each flower feeds only one hive.
- Flowers next to a pond are worth 2. Flowers next to a 🐛 bug (they come with the board) make nothing.

Move tiles as much as you like, then submit once. Your score is % of the best possible garden. Every day you play waters your tree; better scores water it more. Tomorrow you can see today's best garden.

## Dev

```
npm install
npm run dev
npm test            # rules, solver, generator, garden/streak tests
npm run generate    # writes puzzles/YYYY-MM-DD.json (60 days from launch)
# dev only: /?today=2026-12-05 pretends it is another day; /dev/tree.html shows every tree stage
```

Each puzzle is generated from the date and checked by an exact solver; it's rerolled if the obvious answer is already perfect (too easy) or far off (too hard).
