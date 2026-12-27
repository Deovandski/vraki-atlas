# The seasons on the world map

- **The seasons** (Deovandski, 2026-12-26: "have the four seasons of world map and be able to transition between them"): the days and the snow are `seasons/seasons.json`, the steps `src/atlas/seasons.ts`, and what draws them `src/scripts/atlas/seasons.ts`, a `Painter` of `life.ts` with a WebGL canvas of its own under the pictures of the map. The format is in [seasons/README.md](../../seasons/README.md). It follows the map's clock and the day's weather, like everything else on the map.
  - **Summer is the official map,** never a copy. A season painted by hand would go in `seasons/by-hand/` and win, but none is needed (Deovandski, 2026-12-26: "I don't think we're going to need additional illustrations"). Never edit `seasons/generated/`.
  - **Keep the map's Clip Studio file, its PSD and their layers out of this repository.** They are the illustrators' source, and Deovandski hasn't said that they may be public.
  - **Rulings of 2026-12-26** (Deovandski) on how a season looks:
    - Leaves turn orange, fall, and grow back: "those trees in the spring will start to grow leaves, but not be at full blown yet, and only be there in the summer". So spring is never brighter than summer, and has no confetti of flowers.
    - Spring's ground is "between winter and summer", with "just a little bit of the spring".
    - Cliffs and mountains stay stone in every season. Never paint them green.
    - The desert and its oases change too, and so does Endlessfog: some trees turn orange and lose leaves there, but it has no snow.
    - The large pines stay green in fall, as on Earth: "I'm fine leaving that, because it does add a good variety".
    - The Wood People change their colour: "your changes make sense. And I'll stay as is".
    - Snow comes only from the weather, never from the season: "for this continent it doesn't make sense to be completely snowy".
    - The rest, the days of the turns and how fast snow melts among it, was approved with the whole: "Otherwise, this is approved."
  - **Say how it was made, wherever the seasons are shown or explained** (Deovandski, 2026-12-26: "make sure to put it in writing"): the original world map was drawn by Mitsukiven and Feiourm, and on top of it AI was used to change its layers, for the seasons and above all for the transition between them.
  - **The games take the seasons from HusbandOutWorld,** which copies this folder (`tools/seasons.py` there). They count on the names and the size of the pictures, on `format`, and on the numbers in `turn.webp`: tell the Sinoi the Fisherman and The Lenders of Vraki projects before changing any of them. A change to a step goes in `src/atlas/seasons.ts`, `seasons/seasons.gd`, `seasons/season_map.gdshader` and HusbandOutWorld's `site/js/season-map.js`; then `npm run seasons` writes the examples again.
  - **The pixel towns only change their greens,** to the colour that the map has around them (`wear()`), so they follow a new picture by themselves. Their files in `views/` stay in summer, because the games count on them.
