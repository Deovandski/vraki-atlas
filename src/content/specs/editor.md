---
title: The map editor
order: 20
group: map
summary: The world map in the browser, where places, streets, borders and years can be changed and taken back.
chart:
  title: What a press on the map does
  steps:
    - { kind: start, icon: "👆", title: "A press on the map" }
    - { kind: decision, title: "What is there?", branches: [
        { label: "A place to go into", steps: [{ title: "Go in", text: "a longer press selects it" }] },
        { label: "Anything else", steps: [{ title: "Select it", text: "nothing moves" }] },
        { label: "What is selected", steps: [{ title: "Drag it", text: "or use the arrow keys" }] } ] }
    - { icon: "🧱", title: "The change lies on top of the official map", text: "field by field" }
    - { icon: "↩️", title: "One step to undo" }
    - { kind: store, icon: "💾", title: "The browser remembers it", code: "vraki-atlas-work" }
sheet:
  reads: "`index.json`, `world-map.json`, `travel.json` and `drafts.json`, all gathered at the build"
  writes: "Nothing on any server. The JSON file is made in the browser"
  keeps: "`vraki-atlas-work` (the changes) and `vraki-atlas-look` (which layers and pictures are on)"
  checked: "`tools/test-atlas.ts` and `tools/test-enter.ts`, without a screen"
  code: ["src/atlas/model.ts", "src/atlas/actions.ts", "src/atlas/enter.ts", "src/atlas/layers.ts", "src/scripts/atlas/"]
why:
  - { what: "A press on a town goes in", because: "Deovandski, 2026-12-26: “just let me enter into “enterable places” by clicking their icon on the world map inside the detailed view like the Sinoi game does”. Before that, there was a list of maps." }
  - { what: "Only what is selected can be moved", because: "Moving around the map must never move a place by accident.", guess: true }
  - { what: "The changes sit on top of the official map", because: "The official item is always still there, so any change can be taken back by itself, and only what differs has to be saved.", guess: true }
  - { what: "The part without a screen is separate", because: "It can be tested without a browser, and `tools/apply.ts` uses the same code to make a file official.", guess: true }
papers: [one-world-many-games]
see: { page: "", name: "The map" }
---

The map is an SVG drawing, which can be dragged, pinched and zoomed. The pictures lie in a second one under it. What moves, such as Wingas and clouds, is painted on a canvas between the two, and so is the night. That keeps the names readable.

Everything on the map is an item with a list and an id, such as `places/forway`. The editor never changes an official item. It keeps an edit beside it, and shows the edit. An edit that ends up the same as the official item is dropped.

A press goes into a place only while the Detailed View is on. When it is off, a press always selects.

- **Undo** goes back up to 300 steps. Nudging the same thing several times in a row counts as one step.
- **Zones** share their corners. Moving one moves it in every zone that has it.
- **A landmark** is one place on two maps, the world’s and its city’s. Moving it on one moves it on the other.
- **The panels** for factions, backers and danger are only loaded when somebody opens them.
