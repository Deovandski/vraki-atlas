---
title: Travel and Winga mail
order: 140
group: world
summary: The travel rules that every game shares. The World Lore has them in words, and the Atlas in numbers.
chart:
  title: How long a letter takes
  steps:
    - { kind: start, icon: "✉️", title: "A letter" }
    - { kind: decision, title: "Is there an embassy where it goes?", branches: [
        { label: "Yes", steps: [{ title: "It flies there" }] },
        { label: "No", steps: [{ title: "It waits at the nearest one", text: "until the person it is for receives it" }] } ] }
    - { icon: "🧭", title: "Find the way", text: "along the roads and the coast, and a few straight flights" }
    - { icon: "🔢", title: "Count the road circles", text: "two a day, rounded up, at least one day" }
    - { icon: "⛈️", title: "Add the storms", text: "a day for each one on the way, from the date’s own weather" }
    - { kind: end, icon: "📬", title: "Days until it lands", text: "an answer flies back the same way" }
sheet:
  reads: "`world/travel.json`, the roads of `world/world-map.json`, and `weather/weather.json` for the storms"
  writes: "`world/paths.json`: every stretch between two road circles, who can go along it, and the way a boat takes on the water"
  checked: "The rule’s own examples, at every build, `tools/test-winga.ts`, `tools/test-boats.ts` and `tools/test-world.ts`"
  code: ["src/atlas/winga.ts", "src/atlas/travel.ts", "src/world/paths.ts", "src/world/water.ts", "src/pages/mail.astro", "src/scripts/mail-wings.ts", "src/scripts/mail-storms.ts"]
why:
  - { what: "One rule for the mail of every game", because: "Deovandski, 2026-12-26: “so that all games that makes use of it has to deal with the ‘delay’ in communication”." }
  - { what: "One list of paths for travellers and Wingas", because: "Deovandski, 2026-12-26: “an universal pathing system shared by winga and the current pathing system”. Each stretch says who can go along it." }
  - { what: "Places are listed, and not roads", because: "No Shared Boat goes to Aldemeri, Cruro or Hifuna. Every road that starts or ends there follows, so a new one can’t be forgotten." }
  - { what: "A storm costs a day, and never two in a row", because: "Deovandski chose “One day for each storm” on 2026-12-26. At the very worst a letter takes twice its days." }
  - { what: "Boats have a line of their own, and the road circles stay", because: "Deovandski, 2026-12-30, saw a boat near Forway that “went into the land”. 23 circles of the waterways are drawn on land. The circles count days and fares in every game, so only the line that is drawn goes around the land." }
papers: [roads-boats-and-mail]
see: { page: "mail/", name: "The Mail page" }
---

One road circle is one day for a traveller. A traveller pays by the circle, and the price depends on the road and on whether the wagon or boat is shared or private.

A Winga flies two circles a day. It follows the roads and the coast, never crosses the open ocean or the open desert, and hands its letters to a fresh Winga at every rest stop, right at the tower, inn or village, so they fly on through the night. Nobody knows what a letter says before it lands, and it counts only once the person it is for has received it. Forway officials can be paid to deliver one, and the sender is notified.

A storm or snow at noon over the road circles of a day holds the Winga up for that day. The day after, it flies on. The weather comes from the date alone, so the same letter is late in every game. On the big map, the Wingas wait at their stops for the same storms.

The Atlas works out the days with the same steps as HusbandOutWorld, written once in Python there and once in TypeScript here. The rule carries its own worked examples. When this side gets one of them wrong, the build stops. Games don’t have to count at all: HusbandOutWorld publishes the days between every two embassies, without storms, and which spots to ask the weather for.
