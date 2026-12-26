# Gates: where the world's roads meet a town's streets

- **A road ends at a gate and a boat at a dock, never at the town's marker** (Deovandski, 2026-12-26: "Let's formalize a world road to city/kingdom internal roads", and of the proposal: "Definitely in the right direction! Approved"). They are `gates` in `drafts/layouts/<city>.json`; the format is in [drafts/layouts/README.md](../../drafts/layouts/README.md) and the rules are in [white paper 14](../../docs/white-paper/14-where-roads-meet-streets.md).
  - **Nothing is counted on a gate.** Circles, days and fares are the roads' and stay as they are. Wingas use no gates, and a village has none: it is one dot.
  - **`src/atlas/gates.ts` is the one place that knows them.** Anything that draws or walks a road to a town asks `roadLine()` or `wayIn()`, never the marker's x and y.
  - **`tools/data/steps/gates.ts` stops the build** when a road in HusbandOutWorld's `content/paths.json` reaches a city that has no gate for it. Add the stretch to a gate's `joins`; don't loosen the check.
  - **`exits` stay.** The games count on their ids. A gate is a separate list, so moving one never changes a town's picture.
- **Small roads** (`small_roads` in HusbandOutWorld's `content/world-map.json`) lead to the places no main road reaches. They have a length, and no circles or days until Deovandski rules on it. Most are proposed.
- **Sanbi's streets come from the tracking map** (`World Map Metadata.png`), not from the older Sanbi City Map: Deovandski's note on the Roads sketch says "See World Map for accurate roads".
