---
title: From a saved file to the official map
order: 30
group: map
summary: How a JSON file from the editor is checked, written into the right repository and approved.
chart:
  title: What happens to a saved file
  steps:
    - { kind: start, icon: "📄", title: "The saved file", code: "vraki-atlas-2026-12-24-1530.json" }
    - { icon: "🔍", title: "A dry run", text: "says what would change, and writes nothing", code: "node tools/apply.ts" }
    - { kind: decision, title: "Did the map change since?", branches: [
        { label: "Not there", steps: [{ title: "The change fits" }] },
        { label: "The same field", steps: [{ kind: warn, title: "A clash", text: "listed, to be looked at" }] } ] }
    - { icon: "✍️", title: "Write it", text: "only the lines that changed", code: "--write" }
    - { icon: "👀", title: "A pull request in each repository", text: "Deovandski reads it and merges it" }
    - { kind: end, icon: "✅", title: "Official" }
sheet:
  reads: "The saved file, and clones of HusbandOutWorld and, for backers, The Lenders of Vraki"
  writes: "`content/world-map.json` and `content/zones.json` in HusbandOutWorld, `drafts/`, `danger/` and `views/` here, and `data/backers.json` in the game"
  checked: "`tools/test-atlas.ts`"
  code: ["tools/apply.ts", "src/atlas/apply.ts", "src/atlas/model.ts"]
why:
  - { what: "The file holds only the changes, with the version they were made on", because: "It still fits when the map has moved on.", guess: true }
  - { what: "Every data file has one item on each line", because: "Two people can change the same town without getting in each other’s way, and a pull request shows exactly what moved." }
  - { what: "A file, and not a button that publishes", because: "Deovandski, 2026-12-24: “generate a JSON file that I’ll drop for you to make it official”." }
papers: [one-world-many-games]
see: { page: "guide/", name: "The Guide" }
---

A change in the file names its list, its id and only the fields that differ, with what they were and what they are now. It also carries the notes left for Claude. The file says which commit of the official map it was made on.

When the file is opened again, in the editor or by the tool, each change goes on top of today’s map:

1. A field that became official in the meantime drops out by itself.
2. A field that was changed in both places is kept as the file has it, and listed as a clash.
3. A newer official field that the file doesn’t touch stays.

The tool also lists what a program can’t do, such as a road circle that has to follow a border that moved. A change to a town’s layout draws its picture again.
