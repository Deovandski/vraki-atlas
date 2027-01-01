---
title: What moves on the map
order: 130
group: world
summary: Flingas, Wingas, traders and townspeople, without a computer that keeps track of any of them.
chart:
  title: Where is this trader now?
  steps:
    - { kind: start, icon: "📅", title: "A date and a time" }
    - { icon: "🎲", title: "Did one leave on that road that day?", text: "dice that the date decides" }
    - { icon: "🛤️", title: "How far is it by now?", text: "a trader walks one road circle a day, and sleeps there" }
    - { kind: decision, title: "How close is the map?", branches: [
        { label: "Far", steps: [{ title: "A black dot" }] },
        { label: "Closer", steps: [{ title: "A small sprite" }] },
        { label: "Close", steps: [{ title: "A larger one" }] } ] }
sheet:
  reads: "`life/life.json`, the roads, `world/paths.json` for the boats, the Winga mail rule and the weather"
  writes: "The sprites in `life/pixel/`"
  keeps: "Whether it was stopped, in `vraki-atlas-look`"
  checked: "`tools/test-life.ts`, `tools/test-boats.ts` and `npm run life -- --check`"
  code: ["life/README.md", "src/atlas/life.ts", "src/atlas/boats.ts", "src/atlas/clock.ts", "src/atlas/pace.ts", "src/atlas/strolls.ts", "src/scripts/atlas/life.ts", "src/scripts/atlas/sky.ts"]
why:
  - { what: "Nothing is remembered", because: "Where a trader is on day four of a trip is a sum. The same date shows the same traders in the same places, wherever it is opened." }
  - { what: "Dots from afar, drawings close by", because: "Deovandski, 2026-12-26: “since the world is so vast, we could start with simple black dots representing movement, which then zoom in to reveal detailed animations at different levels”." }
  - { what: "Everybody goes by the same clock", because: "Deovandski, 2026-12-26: “synch up all elements on screen like winga, flinga, merchants to the time”. So traders sleep at night, and the streets empty at dusk." }
  - { what: "Letters never stop for the night", because: "Deovandski, 2026-12-26: “the same letter can be exchanged to another winga and that keeps on flying”. That is what the rest stops are for." }
  - { what: "Wingas and wagons go right into the Sunpathing Towers", because: "Deovandski, 2026-12-30: “it would make more sense to actually have that go into the towers where the wynga themselves goes there”. Before, they passed by at the road circle." }
  - { what: "One loop for everything that moves", because: "It can be stopped in one place, and it rests when the page is hidden.", guess: true }
papers: [a-map-that-moves]
see: { page: "", name: "The map" }
---

Traders follow the roads and sea lanes. Wingas fly between the embassies and take as long as the mail rule says. Flingas go from one spot to the next in fourteen days, because the lore gives them no route.

When the map is close enough to show a town, people walk in its streets, on the squares that the city view marks as walkable. Most of them go home at dusk. Forway’s main roads have more people than other streets, and a trader at each gate. Who is out isn’t worked out from the date, because they are only there to look at.

The days that a trip takes never change. A trader walks from sunrise to sunset and sleeps at a road circle, or in the Sunpathing Tower or inn beside it. On the water a boat follows the river or the coast, also where the road circle itself is drawn on land. Letters fly day and night at one pace. At every stop on the way a fresh Winga takes them, and the tired one stays there for a few hours.

It starts paused for whoever has asked their device for less motion, and everybody can stop it, or make the days go by faster or slower. That counts for everything on the map, though people and rain follow it only part of the way, or they would race. How many there are, and how often one leaves, is proposed, and so are the nights of the Wingas and of the towns.
