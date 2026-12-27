---
title: The big picture
order: 10
group: map
summary: One place where the world is worked out, so that a fact is the same in the books, the games and the campaign.
chart:
  title: From a decision to a game
  steps:
    - { kind: start, icon: "✏️", title: "Deovandski changes the map", text: "in the browser, on this website" }
    - { kind: store, icon: "📄", title: "A JSON file", text: "only what changed" }
    - { icon: "🔍", title: "Claude checks it", text: "and opens a pull request" }
    - { kind: decision, title: "Whose fact is it?", branches: [
        { label: "In words", steps: [{ kind: store, title: "Husband\u00ADOutWorld", text: "the novels and the World Lore" }] },
        { label: "Data", steps: [{ kind: store, title: "Vraki Atlas", text: "the map, zones, towns, people" }] },
        { label: "Game design", steps: [{ kind: store, title: "The Lenders of Vraki", text: "backers" }] } ] }
    - { kind: end, icon: "🎮", title: "Every game takes it from there", text: "at its next build or copy" }
sheet:
  reads: "The official map and the drafts kept here, the lore of HusbandOutWorld, and the backers of The Lenders of Vraki"
  writes: "The map, the travel rules, city views, people, faces, danger, weather and trade, as data for any game"
  code: ["src/pages/index.astro", "world/", "drafts/", "tools/data.ts", "tools/apply.ts"]
why:
  - { what: "HusbandOutWorld keeps the text, and the Atlas the data", because: "Deovandski, 2026-12-27: “the HusbandOutWorld repo has the legacy, the novels, the text, while the atlas holds all the “database” like items”." }
  - { what: "The Atlas holds truths and limits, and no game", because: "Deovandski, 2026-12-25: “with the [Vraki] Atlas being the boundary, the truths, etc., determining the mechanics, so to speak. Rather than just fully implementing a gamified version of it”." }
papers: [one-world-many-games]
see: { page: "about/", name: "The About page" }
---

Several websites and games share one world. When each of them works out alone where a village is, a village moves in one and stays put in another. So every fact has one home, and everybody else copies it when they build. Nobody edits a copy.

- **HusbandOutWorld** keeps the text: the novels, the World Lore and every ruling. It wins wherever something disagrees with it.
- **The Atlas** keeps the data: the official map with its zones, roads and travel rules, and what is still being worked out, such as town layouts, faction history, people, danger, weather, trade and fact sheets.
- **Each game** keeps how it plays: its rules, its numbers and its look.

Every line in the drafts says whose word it is. **Written** is in the lore, and names its source. **Ruled** is Deovandski’s decision, with the day. **Proposed** is a suggestion by Claude that waits for Deovandski.
