---
title: Gathering the map
order: 40
group: map
summary: How the official map and the drafts come together at every build.
chart:
  title: npm run data
  steps:
    - { kind: start, icon: "⚙️", title: "A build starts" }
    - { icon: "📖", title: "The official map", text: "with its pictures from HusbandOutWorld", code: "world/" }
    - { icon: "🧩", title: "One step for each kind of data", text: "backers, danger, details, drafts, gates, life, people, scenery, widgets", code: "tools/data/steps/" }
    - { kind: decision, title: "Does every road that reaches a city have a gate?", branches: [
        { label: "Yes", steps: [{ kind: store, title: "The editor’s data", code: "public/data/" }] },
        { label: "No", steps: [{ kind: warn, title: "The build stops", text: "and says which gate is missing" }] } ] }
sheet:
  reads: "`world/`, the map’s pictures from HusbandOutWorld, and `data/backers.json` from The Lenders of Vraki"
  writes: "`public/data/`, which is never committed"
  checked: "The build itself, `npm run danger`, and `npm run world`, which says what in `world/` doesn’t fit together"
  code: ["world/README.md", "tools/data.ts", "tools/data/official.ts", "tools/data/steps/", "tools/world.ts", "src/world/check.ts", "src/world/waypoints.ts"]
why:
  - { what: "The data lives here, and the lore in HusbandOutWorld", because: "Deovandski, 2026-12-27: “That way the HusbandOutWorld repo has the legacy, the novels, the text, while the atlas holds all the “database” like items”. Before that, a change made in the editor had to be carried to another repository and copied back." }
  - { what: "Each kind of data has a file of its own, found by itself", because: "Two pull requests that each add one don’t meet on the same line." }
  - { what: "The website is also built once a day", because: "It follows the pictures of the map and the backers of the game, even when nothing changed here." }
papers: [one-world-many-games]
---

The official map is a handful of files: the places and roads, the zones, the waters, where creatures live, the travel rules, and the list of paths, which is made from the others. Beside them are the calendar and what a fisherman catches, whose numbers the World Lore also says in sentences: a program in HusbandOutWorld compares the two and says where they differ. One more says where a reader would stand to see each picture of the novels, for the 3D walk through Vraki. HusbandOutWorld keeps a copy of them, which it brings up to date once a day, because its own map and the games read them there.

The pictures of the map are HusbandOutWorld’s. The tool asks GitHub for its newest commit. When that one was copied before, nothing is downloaded again. When GitHub can’t be reached, the build goes on with the pictures it has, and says so. They are made smaller for the web, and Deovandski’s own tracking map, 8000 by 4000 pixels, is cut into tiles, so a phone only opens the ones on its screen.

After that come the steps, one file for each kind of data. Most of them write something for a page. One writes nothing and only checks: every road that reaches a city must end at a gate there.
