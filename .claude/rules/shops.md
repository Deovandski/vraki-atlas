# Shops and markets

- **Every shop has a place on the map** (Deovandski, 2026-12-30: "have physical locations for the different type of markets. And you can actually pull the different type of markets from [Sinoi] the game alongside common medieval ones like blacksmith", "so that we establish all those points on the actual map"). `shops/shops.json` is the one list of the types, and says which towns have each and what it looks like; the format is in [shops/README.md](../../shops/README.md). Where a shop stands is a spot in its town's layout, whose `kind` is the type's id. Never write a second list of shops or of where they are.
  - **Deovandski named the markets of the game and the blacksmith.** The other medieval trades, the rule of four people, the looks and every spot are proposals. A type that Deovandski turns down leaves the list and the layouts.
  - **`npm run shops -- --write` places them,** and only the ones that have no spot yet. It never moves a spot, so one that was dragged in the editor stays. A shop never makes a place that was there before move either: `spread()` in `src/atlas/pixel/view.ts` settles the shops last.
  - **Never invent a name for one.** A shop without a name shows its type.
  - **A new type** is a line in the list with its `front`, a word in `PART_KINDS` in `src/atlas/actions.ts`, then `npm run shops -- --write` and `npm run views`. `tools/test-shops.ts` says what was forgotten.
  - **The ids are in the games and in Vraki-Wanderer:** never rename one, and tell those projects about a new one. What a shop does, its prices and its hours belong to each game.
  - The layer on the world map is `src/atlas/shops.ts` (where, without a screen) and `src/scripts/atlas/draw-shops.ts`. It is only in the Atlas (`own`), because the spots are drafts.
