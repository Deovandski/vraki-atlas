---
title: Danger and encounters
order: 110
group: world
summary: How dangerous any ground is in any year, and the chance of everything a traveller can meet there.
chart:
  title: The chance of one event on one road circle
  steps:
    - { kind: start, icon: "📍", title: "A road circle, a year and a season" }
    - { icon: "⚠️", title: "Its danger", text: "bandits by the year, nature and Hash always the same" }
    - { icon: "🎲", title: "The chance of any encounter", text: "times the season, times the danger" }
    - { icon: "🐾", title: "What can happen there", text: "only where its faction or its animal is" }
    - { icon: "⚖️", title: "Share it out by weight" }
    - { kind: end, icon: "%", title: "The chance of each event" }
sheet:
  reads: "`danger/`, `drafts/factions.json`, and the levels, roads and habitats of HusbandOutWorld"
  writes: "`danger.json` for the editor, and `danger-years.json` for the games"
  checked: "`npm run danger` and `tools/test-danger.ts`"
  code: ["danger/README.md", "danger/encounters.json", "danger/danger.json", "src/danger/encounters.ts", "src/scripts/atlas/draw-danger.ts", "tools/danger.ts"]
why:
  - { what: "The odds live here, and not in one game", because: "Deovandski, 2026-12-26: “set it at the atlas level and have that game just inherit it”." }
  - { what: "Only the bandits change with the years", because: "Deovandski, 2026-12-26: “Hash bands, nature is basically constant since A.G of 0. Bandit threat level does change over time.”" }
  - { what: "Other years are compared with 1039", because: "The official map gives the levels of 1039 A.G. Nobody has to write a level for every zone and every year by hand." }
papers: [danger-on-the-road]
see: { page: "", name: "The map, with the Danger panel open" }
---

A zone has a level of each danger: bandits, nature and Hash. The official map gives them for 1039 A.G., the year of the novels. In another year, the worst faction on that ground is compared with the worst one there in 1039, and the bandits’ level goes up or down by the difference. A level that Deovandski sets by hand always wins.

The rules started as the ones of Sinoi the Fisherman, and in 1039 they give the same chances as that game did. Now the game takes them from here.

The words of an event, its choices and its dice belong to each game. The Atlas only says how likely it is, and where. Somebody rare can get rarer with every meeting, and each game counts its own.
