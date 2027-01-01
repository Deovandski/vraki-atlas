---
title: Weather from the date
order: 120
group: world
summary: The weather of any spot on any day of any year, worked out from the date, with nothing stored.
chart:
  title: What is the weather?
  steps:
    - { kind: start, icon: "📅", title: "A day, a time and a spot on the map" }
    - { icon: "🌊", title: "How wet is the sky there?", text: "layers of smooth noise that drift to the north-west" }
    - { icon: "🏔️", title: "What does its climate make of that?", text: "the same sky is a shower in a forest and a cloud in the desert" }
    - { icon: "🌡️", title: "Temperature and humidity", text: "from the World Lore, by month and height" }
    - { kind: decision, title: "Rain at 2 ºC or less?", branches: [
        { label: "Yes", steps: [{ title: "Snow" }] },
        { label: "No", steps: [{ title: "Rain" }] } ] }
    - { kind: end, icon: "🌦️", title: "The same answer for everybody" }
sheet:
  reads: "`weather/weather.json`, and `weather/ground.json` for the wind, which is made from the map of the heights"
  writes: "`weather/examples.json`, worked examples for checking another version"
  checked: "`tools/test-weather.ts`, `tools/test-climate.ts`, `tools/test-odds.ts`, `tools/test-sky.ts` and `tools/test-light-weather.ts`, also against the 17 dated moments of Vols 1 to 3"
  code: ["weather/README.md", "src/atlas/weather.ts", "weather/weather.gd", "weather/weather.py", "src/atlas/climate.ts", "src/atlas/odds.ts", "src/atlas/sky.ts", "weather/light.json", "src/atlas/light-weather.ts", "weather/light_weather.gd"]
why:
  - { what: "The date is the seed", because: "Deovandski, 2026-12-26: “the weather is going to be the same for all games on all those days... And we don’t have to store so much information”." }
  - { what: "Only whole-number hashing, + − × ÷ and square roots", because: "Computers can disagree in the last digits of a sine, and one wrong digit could turn rain into sun." }
  - { what: "One fixed number moves the whole sky", because: "It was picked so that it rains on the days when it rains in the books." }
  - { what: "The light way", because: "Deovandski, 2026-12-27, for The Lenders of Vraki: “Instead of actual rain etc animation across the world map view, you would get status chip on top of each city/kingdom”." }
papers: [weather-from-the-date]
see: { page: "climate/", name: "The Climate/Weather page" }
---

The steps exist three times, for websites, for Godot and for Python. A test compares the answers, so a change to a step goes in all three.

- **Climates:** eleven of them, given to zones. Each has its own odds for the time of year.
- **Slow spells:** over the decades a region gets a little warmer or cooler, and over the centuries it evens out. 1038 and 1039 have none, so the books still match.
- **Wind:** the usual wind of the place and season, plus the air that goes round the rain, shaped by the mountains. It reads the weather and never changes it.
- **A forecast** is the same question about a later day.
- **The odds of a day** are the climate's own for that time of the year. Snow is rain on a cold enough day, so its odds are counted from how cold that day is over many years. The Odds tab of the Climate/Weather page shows them on the map.
- **Two ways to show it:** clouds, rain and snow over the whole map, or the light way: a sign over each city, and a little rain or snow over a town only close by. The choice is under Weather in the Layers panel, beside a way to the next day with rain, a storm, fog or snow, and a game or website can turn the light way on.

The odds are final since 2026-12-27, and a test fails when one of them changes. The wind is still proposed. The Lenders of Vraki is the first game to use the weather, the light way, because a day there lasts one second.
