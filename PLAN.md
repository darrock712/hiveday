# Hiveday plan

Daily bee puzzle: 12 days, pick 1 of 3 cards a day, make the most honey. Full design: vault note `01-Projects/Hiveday project.md`.

- [x] **1. Engine + tests:** 4 cards, 3 weathers, flower cap, scoring. *Done when* tests cover every card and weather and a fixed seed replays exactly. *Files:* `src/engine.ts`, `test/engine.test.ts`
- [ ] **2. Generator + solver:** seeded days, exact solver, quality check, 60 days of JSON. *Done when* the script makes valid puzzles and rejects boring seeds. *Files:* `src/generate.ts`, `src/solver.ts`, `tools/generate.ts`, `puzzles/`
- [ ] **3. Balance pass:** greedy play scores ~65-80%, early Queen and Harvest-on-Bloom win top scores. *Done when* 10 sample seeds pass. *Files:* `src/engine.ts`, `src/generate.ts` (constants only)
- [ ] **4. UI:** hive, sleeping bees, weather strip, 3 cards with "+X honey today", undo/restart, submit. Clean, flat look inspired by enclose.horse (own art and layout). *Done when* a full day plays on desktop. *Files:* `src/ui/`, `index.html`
- [ ] **5. Meta:** medals, share text, streak, meadow, 3-line how-to, first-play hints. *Done when* share text copies and the meadow survives a reload. *Files:* `src/meta.ts`
- [ ] **6. Phone pass + deploy:** one-handed at 375px; GitHub Pages + analytics. *Done when* it's live and plays on a real phone.
