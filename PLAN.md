# Hiveday plan

Daily honeycomb puzzle. Everyone gets the same board (rocks) and tray (hives, flowers, ponds). Place every tile; each flower touching a hive makes 1 honey per hive, doubled if it touches a pond. Score = % of the solver's best. Full design: vault note `01-Projects/Hiveday project.md`.

v2 (2026-11-28): replaced the 12-day card game. Feedback was that drip-fed random cards plus "here's what to change" at the end wasted the player's time. Now everything is visible from the start and you rearrange freely until you submit, like NYT Pips and enclose.horse.

- [x] **1. Rules + tests:** board, scoring, tray. *Files:* `src/garden.ts`, `test/garden.test.ts`
- [x] **2. Solver + generator:** exact solver (try every hive/pond spot, then the best flower cells; matches brute force), "obvious answer" baseline, quality check (obvious lands at 70-96% of best), 60 days of JSON. *Files:* `src/solver.ts`, `src/generate.ts`, `tools/generate.ts`, `puzzles/`
- [x] **3. Game screen:** tap a tile, tap a cell; tap a placed tile to pick it up; live honey per hive; working flowers glow; live hint; draft saved on reload; submit once. *Files:* `src/ui/`
- [x] **4. Garden you grow:** every submitted day adds plants (🥉1 🥈2 🥇3 💎5); the garden grows from a flower pot to a royal orchard with new plants at each size. Streaks. *Files:* `src/meta.ts`
- [ ] **5. Critic pass + playtest:** one critic round, then a week of friends playing. Tune `TUNING` (rocks, tray sizes, obvious range).
- [ ] **6. Phone pass + deploy:** one-handed at 375px; GitHub Pages + analytics. *Done when* it's live and plays on a real phone.
