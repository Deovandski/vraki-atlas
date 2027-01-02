---
title: Heights and depths
order: 55
group: map
summary: How high the ground is and how deep the water, every 15 km of the world map, with brushes to change it.
chart:
  title: From the map to a height
  steps:
    - { kind: store, icon: "📐", title: "The rules", text: "zones, peaks, lakes and seas, each with its source" }
    - { icon: "⛰️", title: "Work out the ground twice as fine", text: "the mountains keep to the painted rock, the sea is as deep as its blue is dark" }
    - { icon: "▦", title: "Keep one height every 15 km" }
    - { icon: "🖌️", title: "Put Deovandski’s changes on top", text: "they always win" }
    - { kind: store, icon: "📦", title: "One file for every game and website" }
    - { kind: decision, title: "Somebody asks for a spot. Is a cliff close by?", branches: [
        { label: "Yes", steps: [{ title: "Only the spots on the same side count" }] },
        { label: "No", steps: [{ title: "All four spots around it count" }] } ] }
    - { kind: end, icon: "📍", title: "Metres above the sea" }
sheet:
  reads: "`elevation/elevation.json`, `elevation/sea-shade.json`, `elevation/changes.json`, `world/` and `drafts/scenery.json`"
  writes: "`elevation/made/elevation.json`, by `npm run elevation`, and the heights that somebody changes, through a saved file"
  keeps: "The changed heights, with the other changes to the map, until they are saved or taken back"
  checked: "`tools/test-elevation.ts`, and `npm run elevation -- --check` in CI"
  code: ["elevation/README.md", "src/atlas/elevation.ts", "src/atlas/relief.ts", "src/atlas/brush.ts", "src/scripts/atlas/elevation.ts", "tools/elevation.ts", "tools/sea-shade.ts"]
why:
  - { what: "One map of the heights for everybody", because: "Deovandski, 2027-01-01: “stablish a default elevation system across the map on grid system that makes sense that retains just enough info for all the different users of the data to build from”." }
  - { what: "A height every 15 km", because: "It was measured against grids of 30 and 75 km. It is off by 5 metres on average, and keeps the highest peak. Every second spot is a corner of the grid that the distances are counted on." }
  - { what: "Cliffs are lines beside the grid", because: "Between two spots of a grid, the cliff of the Buhraies Plains would be a slope 15 km long." }
  - { what: "The wind reads it too", because: "It had a list of mountains of its own, which differed. Deovandski chose on 2027-01-01 that both use one map." }
  - { what: "Steep, uneven slopes at Fuhrair and even ones in the Nari Mountains", because: "Deovandski, 2027-01-02: “I would expect this kind of behavior of the nari mountains rather than where I am looking, even more so at Fuhrair”." }
  - { what: "Small hills are left to each game", because: "Deovandski, 2027-01-01: “Gives flexibility to the given game engine to tweak things as needed.”" }
papers: [how-high-the-ground-is]
see: { page: "", name: "The map, with Heights and depths on in the Layers panel" }
---

The ground is one grid of whole metres. Under water it is the floor, and each lake has one number for its surface. A second grid says what lies on each spot: nothing, the sea, a lake, or a river. Beside them are the cliffs, the exact tops of the peaks, the height of every town, and how hilly and how rugged each zone is, for a game that makes its own hills in between.

In the Fuhrair Mountains the heights keep to the painted snow: all of it lies above 3,500 metres, and the bare rock below.

On the map it is a picture of its own under the names. Far away the whole map is drawn once, and close up the part on the screen is drawn again, finer. The light comes from the north-west, as on most printed maps.

- **The brushes** raise, lower, set a height, smooth, or bring the default back. One stroke counts once, however often it goes over a spot. A brush stays on what it began on, so land never sinks below the sea, and the floor of a lake never rises above its water.
- **The cut** draws the ground along a line from the side.
- **A town** has a height of its own, under Selected, because the ground at its marker isn’t always where its streets are.
- **A change** is one line for each spot. It is laid over the defaults, so new defaults never undo it.

The wind goes around these mountains: `npm run weather` takes one height every 75 km from here.

The heights are not handed to the map on other websites yet.
