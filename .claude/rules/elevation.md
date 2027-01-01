# Heights and depths

- **How high the ground is and how deep the water is `elevation/`** (Deovandski, 2027-01-01: "stablish a default elevation system across the map on grid system that makes sense that retains just enough info for all the different users of the data to build from", and "Also go ahead and do the ocean/lake too"). The format, and how to read a height, are in [elevation/README.md](../../elevation/README.md), and the research is white paper 22.
  - **Never edit `elevation/made/`.** The defaults are `elevation/elevation.json`, and what Deovandski changed in the editor is `elevation/changes.json`, which always wins: never move one of those heights into the rules. After an edit of either, of a zone, of a place or of `drafts/scenery.json`, run `npm run elevation` (CI runs `--check`), and look at it with `-- --look <file>.png`.
  - **What Deovandski said,** and it holds for every later default: Sanbi, Forway and Cruro "does not have much elevation". Aldemeri, Freeish and the south around it, Endlessfog and Tastyleaf have some. The numbers for it are `proposed`, and so is nearly everything else. `drawn` is only for a height that is written on the world map, and `stated` only for the World Lore.
  - **Read a height with `Heights` in `src/atlas/relief.ts`,** never straight from the grid: it keeps to one side of a cliff.
  - **The wind still reads `weather/ground.json`,** which has its own list of mountains. Making it from these heights changes every game's wind, so that waits for Deovandski (issue #157). It never changes which weather it is.
  - **Gandew's terraces and Waterfall's halves stay in their layouts** (`height` on a `level`), and a town's own height is `places`. Never write them a second time.
  - **Nothing smaller than 15 km goes in.** Hills beside a town, river beds and steps belong to a layout or to each game, which has `relief` to go by.
  - **The games count on** the keys, on `step`, on the letters of `water` and on `format`. A new key may come at any time. Tell the projects before changing one.
  - The layer is only in the Atlas (`own`), until Deovandski wants it on the other websites.
