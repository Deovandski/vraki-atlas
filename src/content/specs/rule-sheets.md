---
title: Fact sheets and trade
order: 150
group: world
summary: What is true about a place that changes, or about a market, and the limits that every game keeps.
chart:
  title: Is it still the same castle?
  steps:
    - { kind: store, icon: "📋", title: "The fact sheet", text: "facts, rooms, limits", code: "facts/bahyum.json" }
    - { icon: "🏗️", title: "A game builds its own version", text: "any shape, any engine" }
    - { icon: "📄", title: "It writes down what it made", text: "some 20 days of each mood" }
    - { kind: decision, title: "Does it keep the limits?", branches: [
        { label: "Yes", steps: [{ kind: end, title: "The same castle" }] },
        { label: "No", steps: [{ kind: warn, title: "The check says which one", text: "and which fact it comes from" }] } ] }
sheet:
  reads: "`facts/*.json` and `trade/trade.json`"
  writes: "`facts/examples/`: one version that keeps every limit, and one broken version for each limit"
  keeps: "Changes made on the Facts page, in `vraki-atlas-facts` and `vraki-atlas-facts-<place>`"
  checked: "`npm run facts -- --check`, `tools/test-facts.ts` and `tools/test-trade.ts`"
  code: ["facts/README.md", "src/facts/check.ts", "src/pages/facts.astro", "trade/README.md", "src/trade/trade.ts"]
why:
  - { what: "Facts and limits, and not a shared dungeon", because: "Deovandski, 2026-12-25: “it’s more like helping build the system for other games to tap into”. The games are made in different engines, and a shared one would make them all play alike." }
  - { what: "A broken example for every limit", because: "A check that never complains proves nothing." }
  - { what: "Two kinds of prices", because: "Deovandski, 2026-12-26: “a lot of the basic goods and services barely changes in price. And then you have stuff that can go more dynamic”." }
papers: [places-that-never-stay-the-same, trade-and-two-kinds-of-prices]
see: { page: "facts/", name: "The Facts page" }
---

Bahyum Castle has different rooms every day, so no map can show it. A fact sheet says what is true about it, what changes and how often, and what every version has to keep. The rest is up to each game. A limit that is only usually true may be broken by a game that says why.

Trade works the same way. The Atlas says what is traded, which region has the comparative advantage in it, what a good usually costs, and what the law says. The price of a day, the events and the deals belong to each game. A good is steady or moving, and never both: a steady price changes about once in a hundred years.
