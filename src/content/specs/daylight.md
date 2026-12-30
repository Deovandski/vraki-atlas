---
title: Day and night
order: 135
group: world
summary: How light it is on any spot of the map and in its towns, worked out from the date and the time.
chart:
  title: How dark is it here?
  steps:
    - { kind: start, icon: "📅", title: "A date and a time", text: "on Forway’s clock" }
    - { icon: "🌍", title: "Where is the spot?", text: "how far south, and how far east of Forway" }
    - { icon: "☀️", title: "How high is the sun there?" }
    - { icon: "🌙", title: "And the moon?", text: "a full one makes the night less dark, and a brighter green" }
    - { icon: "🏮", title: "Is there a lamp or a campfire?", text: "it makes a hole in the dark" }
    - { kind: end, icon: "🌗", title: "The light of that spot" }
sheet:
  reads: "`daylight/daylight.json`, and the Time Keeper and the Bahyum-meter of HusbandOutWorld"
  writes: "Nothing. The light is worked out while the map is open"
  keeps: "How fast the days go by, in `vraki-atlas-look`"
  checked: "`tools/test-sun.ts`"
  code: ["daylight/README.md", "src/atlas/sun.ts", "src/atlas/pace.ts", "src/scripts/atlas/daylight.ts", "src/scripts/atlas/scene.ts", "src/scripts/atlas/widgets.ts"]
why:
  - { what: "The sun crosses the map", because: "Deovandski asked for a proposal with the sun and the moon followed “instead of a simple mask layer that changes with the night over the entire screen” (2026-12-26). Shown both ways, Deovandski chose this one over one light for the whole map." }
  - { what: "The night is green", because: "The World Lore gives the night sky the colour of the moon. Deovandski, 2026-12-26: “Make sure night uses the moon color from the [world] lore”." }
  - { what: "The night is very dark", because: "Deovandski, 2026-12-26: “The dark shade for night still feels too day. Forests needs to be darker so the light on the city feels more realistic”." }
  - { what: "The names of the map stay bright", because: "In a night this dark they couldn’t be read. So the night lies between the pictures and the names.", guess: true }
  - { what: "No sun or moon is drawn", because: "Deovandski, 2026-12-26: “don't even bother with that because the timekeeper on the bottom left already shows the moon and day cycle”." }
  - { what: "The Bahyum-meter shows only at the Moody Castle", because: "Deovandski, 2026-12-26: “it will only appear when you are on the detailed view of the Moody Castle”." }
  - { what: "The speed is a meter, and faster is always to the right", because: "Deovandski, 2026-12-27, about the − and + that came before: it “seems backward”, and “a more spectrum based meter that shows the min/max values of the speed up”." }
  - { what: "All of Vraki keeps Forway’s clock", because: "Every game and the Time Keeper then agree on the time.", guess: true }
  - { what: "The Time Keeper and the Bahyum-meter are copied at each build", because: "They are HusbandOutWorld’s own, and Deovandski asked for them to be imported from there." }
papers: [day-and-night]
see: { page: "", name: "The map, with Day and night on in the Layers panel" }
---

The map is wide enough for the sun to rise in the east while it is still night in the west. So the light is not one colour over the whole picture. It is worked out for a coarse grid of spots, and smoothed in between.

The same sum makes the days longer in summer and shorter in winter, and it leans the edge of the night one way or the other. Nobody draws that.

A town has the light of its own spot, and its lamps are lit when it is dark. They are Fost stones, so their light is white. Only campfires, and the streets of Gandew and Sundeath, have the yellow of fire. From far away they run together into one light. Inside a building or a mountain, as in Sundeath, there is no night.

The Time Keeper stands at the bottom left. The Bahyum-meter hangs over the Moody Castle, and shows once its picture is large enough on the screen.

A day on the map takes 60 seconds, which is Deovandski’s number. A meter beside the date makes the days slower to the left and faster to the right, and shows both ends: five minutes and five seconds for a day.

The night has the green of the moon. The numbers only say how much of it is left: nearly black without a moon, a brighter green under a full moon.

That the sun crosses the map, the green and the speed of the days are Deovandski’s. The rest is proposed: the size of the planet, the length of the moon’s month, and one clock for all of Vraki.
