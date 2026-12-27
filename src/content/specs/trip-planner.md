---
title: The trip planner
order: 166
group: out
summary: From anywhere to anywhere on the world map, with the days and the cost, beside the map on any website of the project.
chart:
  title: Somebody plans a trip
  steps:
    - { kind: start, icon: "🎒", title: "Two places are chosen", text: "by name, or by a press on the map" }
    - { icon: "🛣️", title: "The way with the fewest days is found", text: "along the roads, and across the country where there are none" }
    - { kind: decision, title: "Does a shared wagon or boat go there?", branches: [
        { label: "Yes", steps: [{ icon: "🧮", title: "The days, nights and Pearls are counted" }] },
        { label: "No", steps: [{ title: "It says so, and what else to try" }] } ] }
    - { icon: "🗺️", title: "The way is drawn on the map", text: "and kept in the page’s address, to share" }
sheet:
  reads: "`map.json`, and `map-travel.json`, which holds the travel rules, the road inns and the danger of each circle"
  writes: "`map/vraki-travel.js` on this site"
  keeps: "Nothing. A trip is only in the address of the page"
  checked: "`tools/test-trip.ts`"
  code: ["src/shared-map/vraki-travel.ts", "src/atlas/trip.ts", "src/shared-map/trip-text.ts", "src/shared-map/travel-data.ts", "src/shared-map/draw-trip.ts"]
why:
  - { what: "Every number comes from the lore’s travel rules", because: "Deovandski rules on them once, and every game and website counts the same.", guess: true }
  - { what: "It gives the answers the lore’s own planner gave", because: "It replaces that one. Both planned the same 4,000 random trips before it was published, and links that people shared go on working." }
  - { what: "It is not part of the map’s script", because: "A page that only shows a map doesn’t have to load it.", guess: true }
papers: [one-map-on-every-website]
see: { page: "map/example.html", name: "The example, with two planners" }
---

A circle on a road is a day’s stage. So the way with the fewest circles is the fastest, and of two that are as fast the one with fewer changes from road to road wins, and then the cheaper one.

Where a trip starts away from the roads, it walks to one first, and those kilometers count as days too. A fee at a place on the way, such as a ferry, is paid only when the trip goes through from one side to the other.

A campaign can have a pace of its own: how many days a circle takes. What a rule still leaves open stands under the answer as a proposal.
