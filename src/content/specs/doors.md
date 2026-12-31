---
title: Views inside views
order: 70
group: towns
summary: How a mountain, an embassy or a castle is opened, floor by floor, and who may go where.
chart:
  title: Going in, and back out
  across: true
  steps:
    - { kind: start, icon: "🗺️", title: "World map", text: "a press on the town’s icon" }
    - { icon: "🏘️", title: "The town", text: "from outside or above" }
    - { icon: "🚪", title: "A door", text: "always with its other side" }
    - { icon: "🏛️", title: "Inside", text: "floors and rooms" }
    - { kind: end, icon: "↩️", title: "The same way back" }
sheet:
  reads: "`drafts/sides.json` and the layouts"
  writes: "`views/sides/`"
  checked: "`tools/test-views.ts`: every door leads somewhere and back, and the embassy’s desks stand where they were settled. `tools/test-enter.ts`: which icon leads where"
  code: ["drafts/sides.json", "src/atlas/pixel/inside.ts", "src/atlas/pixel/sides.ts", "src/atlas/pixel/embassy.ts", "src/atlas/pixel/castle.ts", "src/atlas/pixel/tower.ts", "src/atlas/pixel/tolerideme.ts", "src/atlas/enter.ts"]
why:
  - { what: "The Atlas says who a door is for, and never what happens there", because: "Deovandski, 2026-12-25: “We will build the pipeline to allow travel everywhere, but only certain people can go certain places”. What a guard does about it belongs to each game." }
  - { what: "The embassy’s spots don’t move", because: "Deovandski, 2026-12-26: “make sure this is set in stone as to where things are at”. The games open their own menus at these spots." }
  - { what: "One embassy for every town", because: "The lore says they are built alike, so a new embassy costs one line." }
papers: [going-inside]
see: { page: "", name: "The map: press Gandew or Sundeath" }
---

Some places can’t be shown from above, so they have second views: a mountain from inside or outside, a lighthouse up close, a building cut open to show its floors.

Two views are joined by a door. A door has a spot in each of them and an id that never changes, because a game’s save may point at it. A test makes sure that nobody can walk into a view that has no way out.

In the Atlas, an icon with something behind it opens when it is pressed. The icons that lead nowhere yet are listed in the Add panel, so that Deovandski can say what is inside.

A door, a floor or a room can say who it is for: the public, people with a badge, citizens, guests, staff, whoever dares, or nobody. A game that doesn’t know a kind of view leaves it out, together with the doors that lead to it. So the Atlas can add one before every game is ready.
