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
    - { icon: "🛤️", title: "How far is it by now?", text: "one road circle a day" }
    - { kind: decision, title: "How close is the map?", branches: [
        { label: "Far", steps: [{ title: "A black dot" }] },
        { label: "Closer", steps: [{ title: "A small sprite" }] },
        { label: "Close", steps: [{ title: "A larger one" }] } ] }
sheet:
  reads: "`life/life.json`, the roads, the Winga mail rule and the weather"
  writes: "The sprites in `life/pixel/`"
  keeps: "Whether it was stopped, in `vraki-atlas-look`"
  checked: "`tools/test-life.ts` and `npm run life -- --check`"
  code: ["life/README.md", "src/atlas/life.ts", "src/atlas/clock.ts", "src/atlas/strolls.ts", "src/scripts/atlas/life.ts", "src/scripts/atlas/sky.ts"]
why:
  - { what: "Nothing is remembered", because: "Where a trader is on day four of a trip is a sum. The same date shows the same traders in the same places, wherever it is opened." }
  - { what: "Dots from afar, drawings close by", because: "Deovandski, 2026-12-26: “since the world is so vast, we could start with simple black dots representing movement, which then zoom in to reveal detailed animations at different levels”." }
  - { what: "One loop for everything that moves", because: "It can be stopped in one place, and it rests when the page is hidden.", guess: true }
papers: [a-map-that-moves]
see: { page: "", name: "The map" }
---

Traders follow the roads and sea lanes. Wingas fly between the embassies and take as long as the mail rule says. Flingas go from one spot to the next in fourteen days, because the lore gives them no route.

When the map is close enough to show a town, people walk in its streets, on the squares that the city view marks as walkable. They are the one exception: they go by real seconds and not by the date, because they are only there to look at.

It starts paused for whoever has asked their device for less motion, and everybody can stop it, or make the days go by faster or slower. How many there are, and how often one leaves, is proposed.
