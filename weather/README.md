# Vraki's weather

The weather of any place, on any day of any year, worked out from the date. Deovandski asked for it on 2026-12-26: "I am thinking of using the date itself as a seed value to determine what the weather is... That way the weather is going to be the same for all games on all those days... And we don't have to store so much information".

**The odds are final** (Deovandski, 2026-12-27: "Odds are good."), so any game can use the weather. The wind, the desert's warmth and how long a warm or cool spell lasts are still proposed. The Atlas's Climate/Weather page shows it all in graphs, and the odds of any day on a map. The Lenders of Vraki, where a day lasts one second, shows it [the light way](#the-light-way) (Deovandski, 2026-12-27).

| File | What it is |
|---|---|
| [weather.json](weather.json) | The rules: one fixed number for the whole world, the World Lore's temperature and humidity tables, eleven climates, and which zone has which. Its `_about` explains each part |
| [../src/atlas/weather.ts](../src/atlas/weather.ts) | The steps, for the Atlas and websites |
| [weather.gd](weather.gd) | The same steps for Godot |
| [weather.py](weather.py) | The same steps for Python |
| [../src/atlas/sky.ts](../src/atlas/sky.ts), [../src/scripts/atlas/sky.ts](../src/scripts/atlas/sky.ts) | The clouds and the rain on the Atlas's own map and towns: the whole sky at one moment, and how it is drawn. Their look is Sinoi the Fisherman's |
| [../src/atlas/odds.ts](../src/atlas/odds.ts) | The odds of one day in one place, for the Odds tab of the Climate/Weather page |
| [light.json](light.json) | How the light way looks: the signs, and how little rain and snow there is close by. Its `_about` explains each part |
| [../src/atlas/light-weather.ts](../src/atlas/light-weather.ts), [../src/scripts/atlas/light-weather.ts](../src/scripts/atlas/light-weather.ts) | The light way's steps, and how the Atlas's map draws it |
| [light_weather.gd](light_weather.gd) | The light way for Godot, with its drawing |
| [ground.json](ground.json) | How high the ground is every 50 units of the map, and how the mountains bend the wind there. `npm run weather` writes it from [the map of the heights](../elevation/README.md) and `land` in weather.json, with [../src/atlas/ground.ts](../src/atlas/ground.ts). Only `wind()` needs it |
| [examples.json](examples.json) | 400 worked examples, for checking the steps in any other language. `npm run weather` writes them |
| [story.json](story.json) | The 17 dated moments of Vols 1 to 3 that say what the weather is |

## Asking for the weather

`at(day, hunk, x, y, climate)` gives `kind` (clear, cloudy, rain, storm, fog or snow), `temp` in ºC, `humidity` in %, `wet`, and `fog`: true when there is fog, on its own or with the rain. Around Endlessfog it is always true.

- `day` is year × 365 + (day of the year − 1), the same count as the Bahyum-meter's.
- `hunk` is the half timehunk from midnight: 0 is Monnolow, 8 is Sunnolow. A game with one weather a day uses 8.
- `x` and `y` are on the 4000 × 2000 world map, and the climate comes from `place(id, zone)`.
- A forecast is the same question about a later day.
- To show how likely each weather is, take the climate's `odds` for the time of year. Snow has no odds of its own: it is rain at 2 ºC or less, so `oddsOf()` in odds.ts counts how often that day is cold enough.

`wind(day, hunk, x, y)` gives the wind at one moment: `east` and `south` are the km/h it blows towards (minus is west and north), and `speed` is how hard. A wind with a minus in both comes from the south-east. It never changes which weather it is.

## The light way

Deovandski asked for it on 2026-12-27, for The Lenders of Vraki: "Instead of actual rain etc animation across the world map view, you would get status chip on top of each city/kingdom, and then if you zoomed in, then a "light" non-intrusive version of the rain/snow would appear." It is for any game or website whose days go by fast, or where clouds over the whole map would be in the way.

- **From afar** every city and kingdom has a round sign with its weather, and nothing falls or drifts.
- **Close by,** once a town's picture is 430 units wide (a phone is 360), a little rain or snow falls over that town alone. It fades out at the picture's border. There is no lightning. Fog is a faint haze.
- **A sign stays long enough to be read.** It shows noon of one real day and stays for 1, 5, 25 or 73 days, the fewest that take 4 seconds. At one second a day that is 5 days. The weather itself is the same as everywhere.

To turn it on:

| Where | How |
|---|---|
| On the Atlas | Layers › Weather › *Light: a sign over each city* |
| On a website with the shared map | `weather: 'light'`, or `data-weather="light"`, with the layer `weather` on. Without it nothing changes |
| In a Godot game | Copy `weather.json`, `weather.gd`, `light.json` and `light_weather.gd`. The top of `light_weather.gd` shows the four calls |

The numbers and the signs are proposed. `light.json` has a `format` of its own, and `examples` for checking a copy.

## How it works

1. Three layers of smooth noise over the map and the days say how wet a spot is: big fronts, small showers, and slow wet or dry seasons. The first two drift from the south-east to the north-west, about 500 km a day.
2. The climate turns that into weather, by its odds for the time of year. Those odds are the same on average in every place of that climate.
3. The World Lore's tables set the average temperature and humidity of each month, by height. Rain at 2 ºC or less falls as snow.
4. In Adrian there are cold snaps (Deovandski, 2026-12-26): the coldest spells go deeper, the other days are a little milder, and the month keeps the lore's average. Sanbi sees some snow on about 12 days a year.
5. Over the decades there are slow warm and cool spells (Deovandski, 2026-12-26): a region runs up to about 1 ºC warmer or cooler, and over the centuries they even out. 1038 and 1039, the years of Vols 1 to 3, have none, so the books still match. They only move the temperature; how often it rains stays the same.
6. Two places have a climate of their own, from Deovandski, who made both final on 2026-12-26, measured against Singapore from 1991 to 2020 (25 to 32 ºC all year, rain on 171 days, 82% humidity):
   - **Endlessboil** "is constant warmth. Like Singapore, but 30% hotter": 33 to 40 ºC all year, 1.3 times Singapore on average, and as much rain as Singapore. A boiling lake heats it more than the sun does, so day and night are closer together than in Singapore.
   - **Endlessfog**, its island and the waters around it, "is Singapore weather, plus always foggy, and more rainy": 25 to 29 ºC, fog that never lifts, and rain at noon on about 238 days. The fog keeps most of the sun out by day and the warmth in by night, so the days are cooler than in Singapore, the nights are as warm, and the day warms up and cools down a half timehunk later (`lag`). It rains every day in the Sonnu, as the World Lore says.
7. The wind (Deovandski, 2026-12-26: "add wind direction average and speed for weather") is the usual wind of the place and the season, blended from 18 points in `wind.usual`, plus the air that goes round the rain. It is strongest in the afternoon and in the rain. The numbers are proposed.
8. The mountains (Deovandski, 2026-12-26: "I think for the winds you're not taking into account the mountains and how that affects the terrain") then shape that wind. High ground lets less air through, so the air turns along a range and hurries through its gaps, such as the Flatland pass; what can't go around goes over the top. That part is worked out once, in ground.json. Two things depend on the day's own wind: it is weak behind a mountain, on whichever side that is that day, and on the heights it blows as hard as the free air above.

## Where it comes from

| What | From |
|---|---|
| Temperature and humidity by month and height | The World Lore, *World Map, Name, Vraki Calendar & UOM* › Seasons |
| Endlessfog's rain every afternoon, the clouds under Waterfall, Triangle's storms | The World Lore |
| Endlessboil's and Endlessfog's warmth, rain and fog | Deovandski, and [Singapore's averages](https://currentresults.com/Weather/Singapore/weather-averages.php) |
| The odds of each weather | They started from Sinoi the Fisherman's. Deovandski made Endlessboil's and Endlessfog's final on 2026-12-26, and all the others on 2026-12-27 |
| The wind's usual direction | Proposed, after the Earth's trade winds. The World Lore names no wind, only that the South Pole lies past the Whiteland Sea (Land.md), and on that half of a globe they blow from the south-east |
| Where the mountains and cliffs are, and how high | [The map of the heights](../elevation/README.md), which says whose word each one is |
| How much they change the wind | Proposed |
| Fog makes the days cooler and keeps the nights warm | Research, in the [white paper](../docs/white-paper/11-weather-from-the-date.md); Deovandski made the numbers final on 2026-12-26 |
| The wind, how warm the desert is, how much the days vary, how long a warm or cool spell lasts | Proposed |

## Changing it

- **The fixed number was picked so that the weather is what the books say:** all 17 moments, and more sea storms in 1039 than in 1038 (Vol 2). `npm test` checks it. A change to the drift or the steps can break that too.
- **Neither the number nor the odds change anymore.** They are official since 2026-12-27, and every past and future day in every game would change with them. `npm test` fails when one does.
- **A change to a step goes in all three versions.** They only use whole-number hashing, + − × ÷ and square roots, so every computer gets the same answer. Keep it so.
- **The mountains are the ones of [the map of the heights](../elevation/README.md)** (Deovandski, 2027-01-01). After a change there run `npm run weather` too. `land` in weather.json only says how much the ground holds the wind back. Never edit ground.json.
- After an edit run `npm run weather`, then `npm test`.
