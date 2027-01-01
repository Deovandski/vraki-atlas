---
title: Layouts and city views
order: 60
group: towns
summary: How a street plan becomes the pixel picture that the games show, with everything a game has to know about it.
chart:
  title: From a street plan to a picture
  steps:
    - { kind: store, icon: "📐", title: "The layout of a town", text: "major roads, walls, water, places", code: "drafts/layouts/" }
    - { icon: "🏞️", title: "Add the country around it", text: "traced from the world map", code: "drafts/scenery.json" }
    - { icon: "🏘️", title: "Fill the blocks", text: "small streets, houses and trees" }
    - { kind: decision, title: "Is there a picture made by hand?", branches: [
        { label: "Yes", steps: [{ title: "Use that one", text: "it always wins" }] },
        { label: "No", steps: [{ title: "Use the drawn one", text: "Pixel (AI)" }] } ] }
    - { kind: store, icon: "🖼️", title: "A picture and its data", code: "views/" }
sheet:
  reads: "`drafts/layouts/`, `shops/shops.json`, `shops/hours.json`, `drafts/scenery.json`, `drafts/pixel.json` and `drafts/pictures/`"
  writes: "`views/`, which is committed and never edited by hand"
  checked: "`npm run views -- --check`, `npm run shops`, `tools/test-heights.ts`, `tools/test-hours.ts`, `tools/test-shops.ts`, `tools/test-town-roads.ts`, `tools/test-views.ts` and `tools/test-towns.ts`"
  code: ["src/atlas/pixel/", "tools/views.ts", "tools/scenery.ts", "views/README.md", "shops/README.md", "drafts/layouts/README.md"]
why:
  - { what: "The same layout always gives the same picture, pixel for pixel", because: "When a street moves, only that town’s picture changes, so a person can look at the one that did." }
  - { what: "A layout holds only the major roads", because: "Deovandski, 2026-12-24: “all of them are the major roads. so it’s actually much bigger city”." }
  - { what: "A picture has a type", because: "Deovandski wanted the games to use the pixel art now, and “replace it as needed as well, while also supporting different types of background”." }
  - { what: "The pictures are committed, though they could be built", because: "The other repositories copy files and never run this one’s code, and a pull request shows each picture that changed." }
  - { what: "Each region lays out its shops in its own way", because: "Deovandski, 2026-12-31: \"Cities will follow the culture of the region they are in.\"" }
  - { what: "A shop looks the same in every town", because: "So that a player knows a blacksmith again anywhere, and so that a game that only knows houses can still tell one apart.", guess: true }
papers: [every-town-has-a-layout, towns-from-above]
see: { page: "", name: "The map, with a town’s layout open" }
---

A layout is a text file with one item on each line: a street, a canal, a wall, a gate, a building. Each item says whether it was drawn by Deovandski, stated in the lore, or proposed.

A program draws it as pixel art, 640 by 400 pixels. No image model is used, and there is no chance in it. The editor runs the same program in the browser, so a street that is dragged moves in the picture too.

Beside each picture is a data file, the same for every type of picture:

- where the places are, by an id that never changes;
- where the ways out are, and where each one leads;
- where one can walk, as a grid of 160 by 100 squares;
- where light comes from at night;
- how high each level is, in the two towns that lie on several, and which one a place stands on.

A road can also say how wide it is, in metres, and what it is made of. The picture doesn't use that, because its streets are drawn wider than life so that they can be seen. It is for a game where somebody walks through the town. The same goes for its street lamps: a road says how far apart they stand, `npm run models` works out every spot, and the picture shows only a few of them.

The shops of a town are places too. The list of their types says which towns have each, and what its awning and its sign look like. A program finds a free spot for each, on a street among the houses and clear of the water, and never moves a place that was there before. How the shops of a town stand together follows from the market culture of its region: one central market, groups of related shops, all in the middle of town, or each by itself. When they are open is one short list for every game.

There are two pixel types. **Pixel (AI)** is the drawn one. **Pixel (Mitsukiven & Feiourm)** is for the pictures by the illustrators, who go over the drawn ones place by place. Where they have none yet, the drawn one shows.
