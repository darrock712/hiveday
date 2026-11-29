# Hiveday

A 2-minute daily bee puzzle. Everyone gets the same 12-day season.

- Each flower feeds 3 bees. Each fed bee makes 1 honey a day.
- Every day, pick 1 of 3 cards: Hatch, Plant, Queen or Harvest.
- Make the most honey in 12 days. Your score is % of the best possible run.

## Dev

```
npm install
npm test            # engine, generator and solver tests
npm run balance     # stats on how hard raw seasons are
npm run generate    # writes puzzles/YYYY-MM-DD.json (60 days from launch)
```

Each day's puzzle is generated from the date, checked by an exact solver, and rerolled if it's too easy or too flat. See PLAN.md.
