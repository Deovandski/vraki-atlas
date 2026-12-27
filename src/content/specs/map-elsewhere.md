---
title: The map on other websites
order: 165
group: out
summary: The Atlas’s map without its editor, as files that the websites of the project copy, each with its own layers on to begin with.
chart:
  title: A page that has the map
  steps:
    - { kind: start, icon: "🌐", title: "A page asks for the map", code: "<div data-vraki-map>" }
    - { icon: "📦", title: "The script and the official data", text: "from the website’s own copy" }
    - { icon: "🗺️", title: "The Atlas’s map draws it", text: "with the layers that page chose" }
    - { kind: decision, title: "What does the reader do?", branches: [
        { label: "Turns a layer on", steps: [{ title: "Its part is loaded, once" }] },
        { label: "Presses or finds a place", steps: [{ title: "A line says what is there", text: "with the way to its page" }, { title: "The page is told too" }] } ] }
sheet:
  reads: "`map.json`, `map-regions.json` and `map-danger.json`, which hold only what is official, and the pictures"
  writes: "`map/` on this site: the script, its parts, an example page, `words.json` with every word and name in English, and `index.json` with every file to copy"
  keeps: "Nothing, unless a page asks for it: then the layers a reader chose, in that reader’s browser"
  checked: "`tools/test-shared-map.ts` and `tools/test-regions.ts`"
  code: ["src/shared-map/vraki-map.ts", "src/shared-map/options.ts", "src/shared-map/data.ts", "src/shared-map/names.ts", "src/shared-map/at.ts", "src/atlas/layer-groups.ts", "src/atlas/regions.ts", "src/scripts/atlas/map.ts", "src/scripts/atlas/start.ts", "tools/data/steps/map.ts", "tools/shared-map.ts"]
why:
  - { what: "One map, and not three", because: "Deovandski, 2026-12-26: “share the same world map engine, but with different views and options pre selected by default”." }
  - { what: "The map first, and the websites’ own technique later", because: "Deovandski chose “Shared map first, Astro afterwards” on 2026-12-26. A website can use the map whatever it is built with." }
  - { what: "Each website serves its own copy", because: "Their pages load nothing from another site, and they keep working when this one doesn’t." }
  - { what: "It lives in a room of its own on the page", because: "In a shadow root the styles of the page can’t change the map, and the map’s can’t change the page.", guess: true }
  - { what: "Another website gets no drafts", because: "The Atlas shows what waits for Deovandski. A reader of the lore can’t tell that from what is settled.", guess: true }
papers: [one-map-on-every-website]
see: { page: "map/example.html", name: "The example, with two maps" }
---

The editor and the map are two things now. The map draws, moves and says what was pressed. The editor adds what drags, reshapes and places things, and only the Atlas loads that.

A page chooses which layers are on, which ones a reader can switch, the day that is shown, and where a pressed place leads. Everything else is the same map: a change here reaches every website with its next copy.

The waters, the lands, the economic regions and the homes of the creatures have no borders of their own. Each names the zones it is made of, and the map puts those together. So a zone that is reshaped here takes them along.

A website in another language hands over its own words and names, and what it hasn’t translated yet shows in English. A campaign can mark the circles that were traveled and say how much snow there is.

The menu of the layers has the same groups as the Atlas. A page still decides which layers are in it.

Whatever a layer needs is loaded when it is first turned on. So a page that only shows cities and roads doesn’t pay for the weather.

In the middle of an article, the wheel and a finger scroll the page. Once the map is pressed, they move the map.
