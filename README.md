# Hiveday

[![deploy](https://github.com/darrock712/hiveday/actions/workflows/deploy.yml/badge.svg)](https://github.com/darrock712/hiveday/actions/workflows/deploy.yml)

A daily honeycomb puzzle. Everyone gets the same board and the same tiles.

**Play today's puzzle: https://darrock712.github.io/hiveday/** (no sign-up, works on phones)

<img src="docs/board.jpg" alt="Today's Hiveday board" width="300">

## How to play

- Place all of today's hives, flowers and ponds on the honeycomb.
- Each flower next to a hive makes 1 honey. A hive uses up to 3 flowers, and each flower feeds only one hive.
- Flowers next to a pond are worth 2. Flowers next to a 🐛 bug (they come with the board) make nothing.

Move tiles as much as you like, then submit once. Your score is % of the best possible garden. Every day you play waters your tree; better scores water it more. Tomorrow you can see today's best garden.

## How it's built

- **TypeScript + Vite**, no framework; pixel sprites drawn in code. Progress and streaks are saved in `localStorage`, so there is no backend or account.
- **Puzzle generator + exact solver** (`src/generate.ts`, `src/solver.ts`): each day's board is seeded from the date. The solver tries every hive and pond placement and fills the best flower cells, so the game knows the best possible score. Boards that are too easy or too hard are rerolled.
- **59 Vitest tests** cover the scoring rules, solver, generator, streaks and sprites.
- **GitHub Actions** runs the tests and type check on every push, then deploys to GitHub Pages.

## Dev

```
npm install
npm run dev
npm test            # rules, solver, generator, garden/streak tests
npm run generate    # writes puzzles/YYYY-MM-DD.json (60 days from launch)
# dev only: /?today=2026-12-05 pretends it is another day; /dev/tree.html shows every tree stage
```

Each puzzle is generated from the date and checked by an exact solver; it's rerolled if the obvious answer is already perfect (too easy) or far off (too hard).
