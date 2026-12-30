# Day and night over Vraki

Where the sun and the moon are over any spot of the map, on any day and at any time, worked out from the date. Deovandski asked for it on 2026-12-26: "put up an overlay of the day/night cycle on the world map", with "a proposal to have the sun/moon tracking [correctly] on sunrise/sunset instead of a simple mask layer that changes with the night over the entire screen".

**Mostly a draft:** Deovandski chose that the sun crosses the map (2026-12-26), and the green of the moon and the night is the lore's. Everything else is proposed. The Atlas shows it as the **Day and night** layer, and the reasons are in the [white paper](../docs/white-paper/15-day-and-night.md).

| File | What it is |
|---|---|
| [daylight.json](daylight.json) | The numbers, each with where it comes from |
| [../src/atlas/sun.ts](../src/atlas/sun.ts) | The steps, with no screen code |
| [../src/scripts/atlas/daylight.ts](../src/scripts/atlas/daylight.ts) | How the Atlas draws it |

## The two ways

`mode.is` in daylight.json is one word:

- **`sweep`** (Deovandski's choice of 2026-12-26): the sun rises in the east first, and day and night cross the map. The edge of the night leans one way in summer and the other way in winter, because the south has the longer days in summer.
- **`whole`**: the whole map has Forway's light, and darkens and brightens at once. The Atlas doesn't use it. It stays for a game that shows one place at a time.

## The steps

A day is a number, `year × 365 + (day of the year − 1) + the time of day`, the same count as the weather's. The time of day goes from 0 to 1, from midnight to midnight, on Forway's clock. Angles are in degrees.

1. **Where a spot is on the planet.** The map is 1.5 km to a pixel. How far south: `34 + (y − 1000) × 0.0135`. How far east of Forway: `(x − 1760) × 0.0135 ÷ cos 34`.
2. **The season.** `season = (day of the year + time − 139) ÷ 365 × 360`, so it is 0 at midsummer. The sun then stands `asin(sin 23.44 × cos season)` south of the equator.
3. **The hour.** `hour = (time − 0.5) × 360`, plus how far east of Forway the spot is. With `whole`, that last part is left out and every spot counts as Forway.
4. **How high it stands.** `asin(sin south × sin sun + cos south × cos sun × cos hour)`, with `south` for the spot and `sun` for step 2. Above 0 it's up.
5. **How dark it is.** None of the night from 4 degrees up, all of it from 10 below, and smoothly in between. The red of a sunrise is strongest just under 0.
6. **The moon** goes round once in 29.53 days, full on Paulin 72nd, 1039 A.G. It follows the sun by its age: a full moon rises as the sun sets, a new one is up by day. Its light makes the night less dark.
7. **The colour of the night is the moon's,** `#61f878`, as the World Lore says of the night sky (Deovandski, 2026-12-26: "Make sure night uses the moon color from the [world] lore"). `look.night` and `look.moonlight` say how much of it is left: a green that is nearly black without a moon, a brighter one under a full moon. `look.dark` and `look.moonlit` say how much of what lies under it the night hides, and that is nearly all of it (Deovandski, 2026-12-26: "Forests needs to be darker so the light on the city feels more realistic").

**The lamps are white.** `lamps.colour` is the light of a Fost stone (Deovandski, 2026-12-30: "make sure to switch over the light in the houses from yellow to white (fost stone lamps.)"), and there are no candles or oil lamps in Vraki. `lamps.torches` lists the towns whose streets are lit by fire, which stays yellow: Gandew and Sundeath. So do campfires, everywhere. Where the lamps of a town are is `lamps` in its [city view](../views/README.md).

Nothing is saved, and nothing is left to chance.

## Sunrise and sunset, for checking a port

On Forway's clock, with the flat line of the sea as the horizon:

| Place | Midsummer (Paulin 55th) | Midwinter (Adrian 42nd) | Spring (Asa 48th) |
|---|---|---|---|
| Tastyleaf | 3:34 to 17:12 | 5:03 to 15:42 | 4:19 to 16:26 |
| Sanbi | 4:05 to 18:31 | 6:22 to 16:14 | 5:14 to 17:22 |
| Forway | 4:54 to 19:06 | 6:57 to 17:03 | 5:56 to 18:04 |
| Gandew | 6:44 to 20:16 | 8:08 to 18:52 | 7:26 to 19:33 |

## Drawing it

The Atlas draws the light and not the sun and the moon themselves, because its Time Keeper shows them already (Deovandski, 2026-12-26). A town's picture has the light of its own spot, with its lamps and campfires cut out of the dark. Inside a building or a mountain it draws nothing.

## One clock

Every game and the Time Keeper keep Forway's time. Only the light differs from place to place. A game that shows one town at a time can take the light of that town, or keep its own sunrise and sunset; nothing here changes a rule of any game.
