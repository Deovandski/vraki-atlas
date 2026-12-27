---
title: Zones
order: 50
group: map
summary: One set of borders under every layer. Animals, factions, danger and climates are all lists of zones.
chart:
  title: One border, many layers
  across: true
  steps:
    - { kind: store, icon: "🗺️", title: "The zones", text: "no gap, no overlap" }
    - { icon: "📋", title: "A layer names zones", text: "“this zone, this value”" }
    - { icon: "🧮", title: "The shapes are filled in", text: "at the build" }
    - { kind: end, icon: "🎨", title: "The layer shows on the map" }
sheet:
  reads: "`world/zones.json`"
  writes: "Changes to it, through a saved file"
  checked: "`npm run world` and `tools/test-world.ts`, which say which corner is wrong and between which zones"
  code: ["src/atlas/model.ts", "src/scripts/atlas/draw.ts", "src/world/check.ts"]
why:
  - { what: "One zoning under everything", because: "Deovandski, 2026-12-24: “That way, we establish the zoning and all the structural for fauna, beasts, factions, hash, and everything else on top of the same universal zoning”. Before that, the layers had 112 outlines that didn’t fit each other." }
  - { what: "An id never changes, and a name may", because: "Deovandski can rename a zone in the editor without breaking a game that points at it." }
papers: [one-set-of-borders]
see: { page: "", name: "The map, with Zones on in the Layers panel" }
---

Every spot of the world map is in exactly one zone, on land and at sea. Two neighbours share one border, corner by corner. In the editor, moving, adding or removing a corner does it in both zones at once, so no gap can open. A change that would leave a zone with no ground is refused.

A layer never draws a border. It says which zones it is about. So the faction history, the danger levels and the climates of the weather needed no new outline, and when a border moves, they all move with it.

Two outlines are left that no set of zones can say: the coast, and the fringe of the desert.
