# The map on other websites

- **One map for every website** (Deovandski, 2026-12-26: "share the same world map engine, but with different views and options pre selected by default", and of the order: "Shared map first, Astro afterwards"). The Atlas's own map, without its editor, is published as files under `map/` on this site. HusbandOutWorld and the Vraki West March campaign copy them. The entry is `src/shared-map/vraki-map.ts`, and its top comment says how a page uses it.
  - **It is the same code as the editor's,** never a copy: `MapView` in `src/scripts/atlas/map.ts`, `begin()` in `start.ts`, and `src/styles/map.css`. What changes the map is in `hands.ts`, and only the editor has it. A map on another website has `guest` on its `App`.
  - **So look at `map/example.html` after a change to the map** (`npm run build`, then `npm run preview`): two maps on a page that isn't the Atlas's. Nothing in `map.ts` and what it loads may look something up in the whole document, because the shared map lives in a shadow root and a page can have two.
  - **A need of one website is an option here** (`src/shared-map/options.ts`), never a change to its copy.
  - **What is handed over is only what is official.** `src/shared-map/data.ts` picks it field by field: 1039 A.G. and nothing later, no drafts, no notes, no backers, and no district that is still proposed. A new field is added there by name, and `tools/test-shared-map.ts` checks that nothing else gets through.
  - **A new layer** needs its words in `src/shared-map/words.ts`, or `own: true` in `src/atlas/layers.ts` when it is only for the Atlas. `npm test` says so.
  - **The websites count on** the names of the options and the layers, on `vraki-map:press` and what it carries, on `map/index.json` with its groups, and on `format`. Raise `FORMAT` in `data.ts` when an older script couldn't read the new data.
  - **It saves nothing and sends nothing,** and it loads nothing from another site: each website serves its own copy.
