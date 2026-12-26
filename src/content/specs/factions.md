---
title: Factions through the years
order: 90
group: world
summary: Who holds which ground in any year from 680 to 1390 A.G., from lists of zones and years.
chart:
  title: From a year to a coloured map
  across: true
  steps:
    - { kind: start, icon: "🎚️", title: "A year on the slider" }
    - { icon: "📏", title: "Find the two steps around it", text: "for each faction and zone" }
    - { icon: "📈", title: "Go in a straight line between them", text: "a strength from 0 to 3" }
    - { kind: end, icon: "🎨", title: "Colour the zones" }
sheet:
  reads: "`drafts/factions.json`"
  writes: "Changes to it, through a saved file. What Deovandski approves goes into the World Lore"
  checked: "`tools/test-atlas.ts`"
  code: ["drafts/factions.json", "src/atlas/factions.ts", "src/scripts/atlas/history.ts", "src/scripts/atlas/draw-factions.ts"]
why:
  - { what: "Strength is stored as a few steps, and not year by year", because: "“Slowly pushed out over forty years” is two numbers, and any year in between can still be asked for." }
  - { what: "A faction that was turned down stays on the list", because: "Otherwise somebody would propose it again." }
  - { what: "Only factions change with the years", because: "The cities, the kingdoms and the coast stay as they are, so a player who comes back after three hundred years still finds the way." }
papers: [seven-centuries-of-factions]
see: { page: "", name: "The map, with the Factions panel open" }
---

The history is three lists. **Factions** says who they are, and when each begins and ends. **Holds** says how strong one of them is in one zone or town over the years. **Events** says what happened, in which year, and whose word that is.

Because a hold names a zone, a faction that grows needs no new border, only another line. A solid border on the map is in the lore or approved by Deovandski, and a dashed one is a proposal.

The Lenders of Vraki reads this file when it is built. The danger levels of other years are worked out from it as well.
