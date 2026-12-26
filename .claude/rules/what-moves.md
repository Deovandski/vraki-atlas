# What moves on the map

- **What moves** (Deovandski, 2026-12-26: "we could start with simple black dots representing movement, which then zoom in to reveal detailed animations at different levels"): Flingas, Wingas, traders and the people in the towns. The rules and numbers are `life/life.json`, `written`, `ruled` or `proposed` as everywhere; the format is in [life/README.md](../../life/README.md).
  - **On the world map everything comes from the date** (`src/atlas/clock.ts`, `src/atlas/life.ts`): no `Math.random`, nothing saved, and the same day looks the same everywhere. A town's people (`src/atlas/strolls.ts`) go by real seconds, on the `walk` of its city view.
  - **The screen part** is `src/scripts/atlas/life.ts`: one canvas over the map with one loop, which stops when it is paused or the page is hidden, and starts paused for reduced motion. Anything else that moves by the same clock is a `Painter` there (`add()`), under or over the animals, and never a second loop.
  - The sprites in `life/pixel/` are drawn by `src/atlas/pixel/creatures.ts`: `npm run life`, look at `-- --look <file>.png`, and commit them. One made by hand goes in `life/by-hand/<type>/` and wins.
