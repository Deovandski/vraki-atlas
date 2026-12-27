---
title: The seasons
order: 137
group: world
summary: How the world map turns from one season into the next, and where snow lies on it.
chart:
  title: What does this spot look like today?
  steps:
    - { kind: start, icon: "📅", title: "A date and a time", text: "on the map’s clock" }
    - { icon: "🍂", title: "Which season is it?", text: "and how far is the turn to the next one?" }
    - { icon: "🌲", title: "Is there a tree?", text: "each one turns on its own day; the ground turns slowly" }
    - { icon: "❄️", title: "Did it snow in the last days?", text: "and was it too cold to melt?" }
    - { icon: "🏘️", title: "Is there a town?", text: "it has the same season, tree by tree" }
    - { kind: end, icon: "🗺️", title: "The map of that day" }
sheet:
  reads: "`seasons/`, the weather, and the official map, which is the summer"
  writes: "`public/data/seasons/`: the pictures, and what colour the greens have in each season"
  keeps: "Nothing but its switch in the Layers panel"
  checked: "`tools/test-seasons.ts` and `tools/test-town-seasons.ts`"
  code: ["seasons/README.md", "tools/seasons.ts", "seasons/seasons.gd", "seasons/season_map.gdshader", "src/atlas/seasons.ts", "src/atlas/pixel/seasons.ts", "src/scripts/atlas/seasons.ts", "src/scripts/atlas/town-year.ts", "src/scripts/atlas/details.ts", "tools/data/steps/seasons.ts"]
why:
  - { what: "The seasons come from the painting’s own layers", because: "Deovandski asked for filters first, and gave the layered file to see how far it goes. A filter can’t show the ground behind a leaf that fell. The layers can." }
  - { what: "Spring is half grown", because: "Deovandski, 2026-12-26: “those trees in the spring will start to grow leaves, but not be at full blown yet, and only be there in the summer”." }
  - { what: "Trees turn one by one", because: "A forest that changes colour all at once looks like a slide show.", guess: true }
  - { what: "Winter isn’t white", because: "A winter day in the lowlands is about 10 °C. Snow comes from the weather of the last days." }
  - { what: "Endlessfog has no snow", because: "Its weather is Singapore’s. Deovandski asked for some trees to turn there all the same." }
  - { what: "There are no four finished pictures to swap", because: "A map that is made from its layers can have many states and turn from one into the next in code, which Deovandski found easier than putting out a picture for each season." }
  - { what: "No new illustration was needed", because: "Deovandski, 2026-12-26, after seeing the layers at work: “I don’t think we’re going to need additional illustrations”. A painted season would still win over a generated one." }
  - { what: "The graphics card draws it", because: "Every dot of the map mixes several pictures, and that has to follow a finger that drags the map. Without it, the map stays in summer.", guess: true }
  - { what: "The towns’ seasons are drawn from their layouts", because: "Deovandski wanted to keep on editing the towns. A street that moves is in every season at once, and no season has to be drawn again." }
  - { what: "Only the Atlas shows the towns’ seasons", because: "Deovandski, 2026-12-27, chose to start in the Atlas only. The games get them once the map and the towns match." }
papers: [four-seasons-on-one-map]
see: { page: "", name: "The map, with Seasons on in the Layers panel" }
---

The original world map was drawn by Mitsukiven and Feiourm. On top of it, AI changed the map’s own layers to add the seasons, and code turns one into the next. No image model was used.

There is a picture of the whole map for spring, fall and winter, and one for a day on which everything is white. Summer is the official map itself. At any moment the map shows one of them, or two of them mixed.

The mixing goes tree by tree. One more picture holds a number for each tree, and the number says when in the turn it is that tree’s day.

Snow lies on top. The map is cut in squares, and for each of them the weather of the last five days is added up: what fell, and what melted since. So the same date always has the same snow. The next hours are worked out ahead of time, a few squares with every frame, so that the map doesn’t stop for them.

The Pixel (AI) towns are drawn by a program, and it draws all their seasons in one go: the same streets and houses, with leaves that turn and fall, fields that are ploughed and harvested, and snow on whatever has a top. A town takes the season and the snow of its spot on the map. When a layout is edited, the new picture has its seasons right away. A picture by Mitsukiven and Feiourm stays as they painted it.

The games still get the towns in summer. For them the build measures how the greens change around every spot of the map, and a town’s own greens go to the same colour.

HusbandOutWorld copies the pictures, the days and the steps, and the games take them from there. The steps exist three times, for this site, for Godot and for other websites, and the same worked examples check them all.
