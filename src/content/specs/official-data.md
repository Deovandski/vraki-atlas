---
title: Gathering the map
order: 40
group: map
summary: How the official map and the drafts come together at every build, without a second copy in this repository.
chart:
  title: npm run data
  steps:
    - { kind: start, icon: "⚙️", title: "A build starts" }
    - { icon: "📖", title: "The official map", text: "from the newest commit of HusbandOutWorld" }
    - { icon: "🧩", title: "One step for each kind of data", text: "backers, danger, details, drafts, gates, life, people, scenery, widgets", code: "tools/data/steps/" }
    - { kind: decision, title: "Does every road that reaches a city have a gate?", branches: [
        { label: "Yes", steps: [{ kind: store, title: "The editor’s data", code: "public/data/" }] },
        { label: "No", steps: [{ kind: warn, title: "The build stops", text: "and says which gate is missing" }] } ] }
sheet:
  reads: "`world-map.json`, `zones.json`, `paths.json`, `travel.json`, `habitats.json` and the map’s pictures from HusbandOutWorld, and `data/backers.json` from The Lenders of Vraki"
  writes: "`public/data/`, which is never committed"
  checked: "The build itself, and `npm run danger`"
  code: ["tools/data.ts", "tools/data/official.ts", "tools/data/steps/"]
why:
  - { what: "The map is copied at every build, and never committed here", because: "HusbandOutWorld is the source of truth. A second copy would drift apart from it." }
  - { what: "Each kind of data has a file of its own, found by itself", because: "Two pull requests that each add one don’t meet on the same line." }
  - { what: "The website is also built once a day", because: "It follows the official map, even when nothing changed here." }
papers: [one-world-many-games]
---

The tool asks GitHub for the newest commit of HusbandOutWorld. When that commit was copied before, nothing is downloaded again. When GitHub can’t be reached, the build goes on with the copy it has, and says so.

The data files are copied as they are. The pictures are made smaller for the web, and Deovandski’s own tracking map, 8000 by 4000 pixels, is cut into tiles, so a phone only opens the ones on its screen.

After that come the steps, one file for each kind of data. Most of them write something for a page. One writes nothing and only checks: every road that reaches a city must end at a gate there.
