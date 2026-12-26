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
        { label: "Official map", steps: [{ kind: store, title: "Husband\u00ADOutWorld", text: "places, zones, roads" }] },
        { label: "Still a draft", steps: [{ kind: store, title: "Vraki Atlas", text: "layouts, factions, people" }] },
        { label: "Game design", steps: [{ kind: store, title: "The Lenders of Vraki", text: "backers" }] } ] }
    - { kind: end, icon: "🎮", title: "Every game takes it from there", text: "at its next build or copy" }
sheet:
  reads: "The official map of HusbandOutWorld, the backers of The Lenders of Vraki, and the drafts kept here"
  writes: "City views, people, faces, danger, weather and trade, as data for any game"
  code: ["src/pages/index.astro", "drafts/", "tools/data.ts", "tools/apply.ts"]
why:
  - { what: "HusbandOutWorld keeps the official map, and the Atlas keeps drafts", because: "Each fact has one home, so no two copies drift apart.", guess: true }
  - { what: "The Atlas holds truths and limits, and no game", because: "Deovandski, 2026-12-25: “with the [Vraki] Atlas being the boundary, the truths, etc., determining the mechanics, so to speak. Rather than just fully implementing a gamified version of it”." }
papers: [one-world-many-games]
see: { page: "about/", name: "The About page" }
---

Several websites and games share one world. When each of them works out alone where a village is, a village moves in one and stays put in another. So every fact has one home, and everybody else copies it when they build. Nobody edits a copy.

- **HusbandOutWorld** keeps what is official: the lore, the places, the zones, the roads and the travel rules.
- **The Atlas** keeps what is still being worked out, and what only games need: town layouts, faction history, people, danger, weather, trade and fact sheets.
- **Each game** keeps how it plays: its rules, its numbers and its look.

Every line in the drafts says whose word it is. **Written** is in the lore, and names its source. **Ruled** is Deovandski’s decision, with the day. **Proposed** is a suggestion by Claude that waits for Deovandski.
