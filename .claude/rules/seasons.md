# The seasons on the world map

- **The seasons** (Deovandski, 2026-12-26: "have the four seasons of world map and be able to transition between them"): the days and the snow are `seasons/seasons.json`, the steps `src/atlas/seasons.ts`, and what draws them `src/scripts/atlas/seasons.ts`, a `Painter` of `life.ts` with a WebGL canvas of its own under the pictures of the map. The format is in [seasons/README.md](../../seasons/README.md). It follows the map's clock and the day's weather, like everything else on the map.
  - **Summer is the official map,** never a copy. A season by Mitsukiven and Feiourm goes in `seasons/by-hand/` and wins. Never edit theirs, and never edit `seasons/generated/`.
  - **Keep the map's Clip Studio file, its PSD and their layers out of this repository.** They are the illustrators' source, and Deovandski hasn't said that they may be public.
  - **Rulings of 2026-12-26** (Deovandski) on how a season looks:
    - Leaves turn orange, fall, and grow back: "those trees in the spring will start to grow leaves, but not be at full blown yet, and only be there in the summer". So spring is never brighter than summer, and has no confetti of flowers.
    - Spring's ground is "between winter and summer", with "just a little bit of the spring".
    - Cliffs and mountains stay stone in every season. Never paint them green.
    - The desert and its oases change too, and so does Endlessfog: some trees turn orange and lose leaves there, but it has no snow.
  - **Proposed, and waiting for Deovandski:** the days of the turns, how fast snow melts, the pines that stay green in fall, and that the Wood People change their colour.
  - **The pixel towns only change their greens,** to the colour that the map has around them (`wear()`), so they follow a new picture by themselves. Their files in `views/` stay in summer, because the games count on them.
