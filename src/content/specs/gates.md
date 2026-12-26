---
title: Roads, gates and small roads
order: 80
group: towns
summary: Where the roads of the world map end and a city’s own streets begin.
chart:
  title: Where a road goes when it reaches a place
  steps:
    - { kind: start, icon: "🛣️", title: "A road reaches a place" }
    - { kind: decision, title: "What is it?", branches: [
        { label: "A city, by land", steps: [{ title: "A gate", text: "and the street that starts there" }] },
        { label: "A city, by boat", steps: [{ title: "A dock" }] },
        { label: "A village", steps: [{ title: "Its dot", text: "a village has no gate" }] } ] }
    - { kind: end, icon: "🏙️", title: "Arrived", text: "days and fares are the road’s, never the gate’s" }
sheet:
  reads: "`gates` in `drafts/layouts/`, and `content/paths.json` and `small_roads` from HusbandOutWorld"
  checked: "The build, and `tools/test-gates.ts`"
  code: ["src/atlas/gates.ts", "tools/data/steps/gates.ts", "drafts/layouts/README.md"]
why:
  - { what: "A road ends at a gate, and not at the city’s marker", because: "Deovandski asked on 2026-12-26 to “formalize a world road to city/kingdom internal roads”. Until then a road crossed the roofs and canals to reach the middle of the picture." }
  - { what: "Nothing is counted on a gate", because: "Circles, days and fares stay as they were. The way from the gate to the middle of town is part of arriving." }
  - { what: "The build stops without a gate", because: "A road that is added in HusbandOutWorld can’t be forgotten here." }
papers: [where-roads-meet-streets]
see: { page: "", name: "The map, with Roads and circles on" }
---

A gate is a spot in a city’s layout. It names the street that starts there, and the roads that end there. Roads that arrive together share one. Wingas use none: they fly over the walls.

One file knows about gates, and everything that draws a road, or lets a trader walk along it, asks that file for the way in.

Villages that no main road reaches have a **small road**, a trail, a bridge or a short boat trip to the nearest road or town. A small road has a length and no road circles, so it costs no days until Deovandski decides whether it should. Most of them are proposed.
