---
title: Day and night
order: 135
group: world
summary: Where the sun and the moon stand over any spot of the map, worked out from the date and the time.
chart:
  title: How dark is it here?
  steps:
    - { kind: start, icon: "📅", title: "A date and a time", text: "on Forway’s clock" }
    - { icon: "🌍", title: "Where is the spot?", text: "how far south, and how far east of Forway" }
    - { icon: "☀️", title: "How high is the sun there?" }
    - { icon: "🌙", title: "And the moon?", text: "a full one makes the night less dark, and a brighter green" }
    - { kind: end, icon: "🌗", title: "The light of that spot" }
sheet:
  reads: "`daylight/daylight.json`, and the Time Keeper and the Bahyum-meter of HusbandOutWorld"
  writes: "Nothing. The light is worked out while the map is open"
  keeps: "How fast the days go by, in `vraki-atlas-look`"
  checked: "`tools/test-sun.ts`"
  code: ["daylight/README.md", "src/atlas/sun.ts", "src/atlas/pace.ts", "src/scripts/atlas/daylight.ts", "src/scripts/atlas/widgets.ts"]
why:
  - { what: "The sun crosses the map", because: "Deovandski asked for a proposal with the sun and the moon followed “instead of a simple mask layer that changes with the night over the entire screen” (2026-12-26). Shown both ways, Deovandski chose this one over one light for the whole map." }
  - { what: "The night is green", because: "The World Lore gives the night sky the colour of the moon. Deovandski, 2026-12-26: “Make sure night uses the moon color from the [world] lore”." }
  - { what: "All of Vraki keeps Forway’s clock", because: "Every game and the Time Keeper then agree on the time.", guess: true }
  - { what: "The Time Keeper and the Bahyum-meter are copied at each build", because: "They are HusbandOutWorld’s own, and Deovandski asked for them to be imported from there." }
papers: [day-and-night]
see: { page: "", name: "The map, with Day and night on in the Layers panel" }
---

The map is wide enough for the sun to rise in the east while it is still night in the west. So the light is not one colour over the whole picture. It is worked out for a coarse grid of spots, and smoothed in between.

The same sum makes the days longer in summer and shorter in winter, and it leans the edge of the night one way or the other. Nobody draws that.

A day on the map takes 20 seconds, which is Deovandski’s number, and two buttons beside the date make it faster or slower.

The night has the green of the moon. The numbers only say how much of it is left: a dark green without a moon, a brighter one under a full moon.

That the sun crosses the map, the green and the speed of the days are Deovandski’s. The rest is proposed: the size of the planet, the length of the moon’s month, and one clock for all of Vraki.
