# Vraki Atlas

[![Group](https://raw.githubusercontent.com/Deovandski/vraki-atlas/badges/group.svg)](https://github.com/Deovandski/Repo-Badges#who-uses-it) [![Tests](https://raw.githubusercontent.com/Deovandski/vraki-atlas/badges/tests.svg)](https://github.com/Deovandski/vraki-atlas/actions/workflows/ci.yml) [![Coverage](https://raw.githubusercontent.com/Deovandski/vraki-atlas/badges/coverage.svg)](https://github.com/Deovandski/vraki-atlas/actions/workflows/ci.yml)

The map editor for the world of [#HusbandOutWorld](https://www.husbandoutworld.com). It's an internal tool: Deovandski changes the world map in the browser, saves a JSON file, and hands that file over to be made official.

- **Move and place things:** cities, villages, points of interest, landmarks and road circles.
- **Draw city and village layouts:** streets, canals, walls, districts and buildings, each with its first and last year. The districts are a layer of the world map too.
- **Place the names that wait:** every name in the World Lore that no map shows is listed under Add.
- **See a layout as pixel art**, the way the games show it, and change it live. The Detailed View lays every place's picture on the world map, at every zoom or coming into view as in The Lenders of Vraki.
- **Watch the world move:** Flingas, Wingas with mail and traders cross the map as dots, and as pixel art closer by. People walk in the towns.
- **See the seasons turn:** leaves fall and grow back tree by tree, and snow lies where the weather left it.
- **Rename and reshape the zones:** all 54, with borders their neighbours share.
- **Leave notes** for Claude on a spot or on a change.

How to use it is on the site's About page ([src/components/Guide.astro](src/components/Guide.astro)). How it works, part by part and with a flowchart each, is on its Tech Specs pages ([src/content/specs/](src/content/specs)). The About page also has every website of the project ([src/lib/sites.ts](src/lib/sites.ts)).

## Where the map comes from

| What | Where it lives |
|---|---|
| City and village layouts (drafts) | [drafts/layouts/](drafts/layouts), one file per place. The format is in its README. |
| City views: a pixel picture and data for every named place | [views/](views), drawn from the layouts by `npm run views`. Never edited by hand; pictures made by hand go in [drafts/pictures/](drafts/pictures). |
| Factions, 680 to 1390 A.G. (approved 2026-12-24, apart from what is marked proposed) | [drafts/factions.json](drafts/factions.json). Its `_about` explains the fields. |
| How dangerous the ground is in any year, and what a traveller meets on the roads, for every game (a draft) | [danger/](danger), shown in the editor's Danger panel. The format is in its README. |
| How every project is translated, how each name is spelled in fourteen languages, and what isn't settled yet | [translations/](translations), shown on the site's Translations page. The format is in its [README](translations/README.md). |
| How high the ground is and how deep the seas and lakes are, every 15 km of the map, for every game (a draft) | [elevation/](elevation). The finished file is [elevation/made/elevation.json](elevation/made/elevation.json), changed on the map with the layer Heights and depths. The format is in its [README](elevation/README.md). |
| How long Winga mail takes, and what every game keeps about it | [world/travel.json](world/travel.json) (`winga_mail`), shown on the site's Mail page, with a map of the ways, the rest stops, the Wingas and the weather. |
| Names waiting for a spot | [drafts/unplaced.json](drafts/unplaced.json) |
| The game's backers, with their bonuses and catches (approved 2026-12-24; game design, not lore) | [The-Lenders-of-Vraki](https://github.com/Deovandski/The-Lenders-of-Vraki), `data/backers.json`. Copied at every build, never kept here. |
| The map in spring, fall, winter and under snow, and the days on which it turns | [seasons/](seasons). The rules are [seasons/seasons.json](seasons/seasons.json), and its [README](seasons/README.md) says how a game takes them. |
| The map on other websites, with the trip planner and without the editor | [src/shared-map/](src/shared-map). The build writes it to `map/` on the site, with an example page, and the websites copy it from there. |
| The map's pictures | HusbandOutWorld, `Legacy/`. Shrunk for the web at every build. |
| The official map: places, landmarks, road circles, routes | [world/world-map.json](world/world-map.json). What each file of [world/](world) is, and who reads it, is in its [README](world/README.md). |
| The pixel art faces of the people, for every game | [people/faces.json](people/faces.json) (colours, and how common each part is) and [src/people/face-parts.ts](src/people/face-parts.ts) (the drawings), packed by `npm run faces`. Everybody has one, dressed for their trade. Shown on the Adventurers and People pages. |
| The research behind all of it, and every idea with the reason it was kept or cut | [docs/white-paper/](docs/white-paper/README.md), shown on [husbandoutworld.com](https://www.husbandoutworld.com/white-papers/) too. |
| The shops and markets: every type, which towns have it and what it looks like, for every game (a draft) | [shops/shops.json](shops/shops.json). Where each one stands is in the layouts. The format is in its [README](shops/README.md). |
| The sounds of Vraki, whose they are, and which animals, ground and water one hears in each place, for every game (a draft) | [sounds/sounds.json](sounds/sounds.json), [sounds/voices.json](sounds/voices.json), [sounds/ground.json](sounds/ground.json) and [sounds/water.json](sounds/water.json). The format is in its [README](sounds/README.md). |
| The travel rules: what a seat on a wagon or boat costs, where no Shared Boat or Shared Wagon goes, and the Half-Cruro guild's boats | [world/travel.json](world/travel.json) (`fares`, `ways`, `private_only`, `guild_rides`). The rules in words are in HusbandOutWorld's World Lore. |
| The weather of any place on any day, worked out from the date, for every game | [weather/weather.json](weather/weather.json). How to use it, and the same steps for Godot and Python, are in its [README](weather/README.md), and so is the light way to show it, which a game or website can turn on. |
| What every kingdom and city is like through the year, the winds, how each region changes over 50 years, and the odds of any day | [src/atlas/climate.ts](src/atlas/climate.ts) and [src/atlas/odds.ts](src/atlas/odds.ts) add it up from the weather's rules, for the Climate/Weather page. |
| What is traded between the regions, who has the comparative advantage, what the way costs, which prices barely change, and the law, for every game (a draft) | [trade/trade.json](trade/trade.json), shown on the site's Trade page. The format is in its [README](trade/README.md). |
| What is true about a place that changes (Bahyum Castle, the Nari Caverns), and the limits every game keeps | [facts/](facts), edited on the site's Facts page. The format is in its README. |
| What is true about adventurers, their quests and how somebody disappears, for every game (a draft) | [people/adventurers.json](people/adventurers.json), shown on the site's Adventurers page. |
| What moves on the map and in the towns, worked out from the date, and its sprites (a draft) | [life/](life). The rules are [life/life.json](life/life.json), and the format is in its [README](life/README.md). |
| What things look like in 3D, how large they are, what stands where in a town or a room, how a town's houses stand, and which people, races and guards one meets there, for a game that is walked through (a draft) | [models/](models). The shapes are written by hand, and `npm run models` makes the files. They are shown on the site's Models page and in the map's 3D models layer. The format is in its [README](models/README.md). |
| Where the sun and the moon are over the map at any time of any day (a draft) | [daylight/](daylight). The numbers are [daylight/daylight.json](daylight/daylight.json), and the sums are in its [README](daylight/README.md). |
| Who lives where from 680 to 1390 A.G.: names, trades, families, traits, vices and secrets, for every game | [people/](people), shown on the site's People page. The format is in its README. |
| Zones (approved 2026-12-24) | [world/zones.json](world/zones.json) |

## Making a saved file official

```sh
npm ci
node tools/apply.ts vraki-atlas-2026-12-24.json          # says what would change
node tools/apply.ts vraki-atlas-2026-12-24.json --write  # changes it
```

When a backer changed, add `--game ../The-Lenders-of-Vraki`.

It changes only the lines it has to: places, circles and zones in `world/`, layouts, waiting names and factions in `drafts/`, and backers in the game's clone. If the official map changed since the file was saved, it lists what clashes. Review the changes and open a pull request.

## From here to the games

```
drafts/layouts/  ->  views/  ->  HusbandOutWorld content/city-views/  ->  Sinoi the Fisherman, The Lenders of Vraki
```

The official map goes the same way: `world/`, then a copy in HusbandOutWorld's `content/`, then the games.

A merge here is enough. HusbandOutWorld looks for new layouts and views once a day, at 3:39 AM in Chicago, and keeps one pull request open with them; when that is merged, Sinoi the Fisherman does the same from there at the next 3:39 AM, and The Lenders of Vraki reads the newest ones at each build. To have something sooner, start the City views workflow by hand in either repository (Actions › Run workflow). A layout says `"status": "draft"` until Deovandski approves it, and the games show drafts too.

- **Move something:** edit the layout (here in the browser, then `tools/apply.ts`), and `npm run views` draws its picture again.
- **Add a pixel picture by Mitsukiven and Feiourm, or another type of background** (oil painting, for example): [drafts/pictures/README.md](drafts/pictures/README.md).

## Commands

| Command | What it does |
|---|---|
| `node tools/ideas-log.ts` | Prints the white paper's ideas log (`--check` only looks at the paper, and CI runs that) |
| `node tools/scenery.ts --lore <HusbandOutWorld clone>` | Traces the world map's coasts, rivers, forests and mountains again, for the country around each city view. Only after the map's picture changes; then `npm run views` |
| `npm run build` | The site into `_site/` |
| `npm run check` | Type check |
| `npm run data` | Gathers what the site shows: the official map, its pictures from HusbandOutWorld and the game's backers (`-- --lore <folder>` and `-- --game <folder>` for clones on this computer) |
| `npm run dev` | The site, live, while editing |
| `npm run elevation` | Works out the heights and depths of the map again (`-- --check` only looks, and CI runs that; `-- --look out.png` draws the map, and `-- --grid` compares rougher grids) |
| `npm run facts` | Checks the fact sheets and writes their examples again (`-- --check` only looks, and CI runs that; `-- --made <file>` checks what a game made) |
| `npm run format` | Lays the scripts out, one item per line (CI checks it) |
| `npm run life` | Draws the sprites of what moves again (`-- --check` only looks, and CI runs that; `-- --look out.png` puts them all in one picture) |
| `npm run models` | Makes the 3D models again and checks what stands where (`-- --check` only looks, and CI runs that; `-- --look out.png sanbi-fountain` shows one large, from four sides) |
| `npm run people -- sanbi` | Makes the people of a region again from its rules (`-- --check` only looks, and CI runs that) |
| `npm run perf` | What each page costs a visitor, against `perf-budget.json` |
| `npm run photos:strip-gps` | Takes the location out of every picture (`-- --check` only looks) |
| `npm run preview` | Serves `_site/` the way GitHub Pages does |
| `npm run profiles` | Reads the profiles of the World Lore's people again from husbandoutworld.com, in 15 languages (`people/profiles/`) |
| `npm run seasons` | Writes the examples and the greens of the seasons again, for the games (`-- winter <picture>` puts a painted season in) |
| `npm run shared-map` | Makes the map for other websites again, after a build (`dist/map/`) |
| `npm run shops` | Checks the list of shops against the layouts (`-- --write` gives every shop without a spot one; then `npm run views`) |
| `npm run sounds` | Checks the sound library and works out again what each place sounds like (`-- --check` only looks, and CI runs that; `-- --of sanbi` says what one hears in a place) |
| `npm run test:report` | The same tests as `npm test`, and how much of the code they run (`tests.xml`, `coverage.lcov`) |
| `npm run translations` | Checks the translation rules and the glossaries, and puts them from A to Z (`-- --check` only looks, and CI runs that; `-- --add <file>` adds new names; `-- --of "Soul Wood"` says how a name is spelled everywhere) |
| `npm run views` | Draws the city views again after a layout, `drafts/pixel.json` or a picture changed (`-- --check` only looks, and CI runs that) |
| `npm run world` | Makes `world/paths.json` again after a road, a zone's border or a travel rule changed, and says what doesn't fit together (`-- --check` only looks, and `npm test` does that too; `-- --mail sanbi forway` says how long a letter takes) |
| `npm test` | Tests of the editor's model, of `tools/apply.ts` and of the city views |

## Layout

```
src/pages/            index.astro (the editor), about.astro, tech-specs/, guide/ (sends old links to the guide on About), debug.astro, 404.astro
src/content/specs/    the Tech Specs, one file per part
src/lib/sites.ts      the websites of the project, for the About page and the links to HusbandOutWorld
src/atlas/            the editor without a screen: the map and its changes, what a change does, its words, applying a file
src/scripts/atlas/    the editor on the screen: drawing, pressing and dragging, the panels
src/styles/editor.css the editor's styles
src/components/       the header's gear, Settings, and the reusable components
src/atlas/layer-groups.ts   the groups the layers fold into, and the ready-made choices
src/atlas/layers.ts   the layers of the map and the tabs of the panel, one line each
src/atlas/pixel/      draws a layout as a pixel city view
world/                the official map and the travel rules
src/world/            makes the list of paths, and checks that the files in world/ fit together
drafts/               what isn't official yet: layouts, waiting names, factions, and how the city views look
views/                the city views the games show (written by tools/views.ts)
danger/               how dangerous the ground is in any year, and what happens on the roads
src/danger/           works out a level and the odds, the same way for every game
facts/                what is true about places that change, for any game in any engine
src/facts/            the check every engine shares, and the example it draws
seasons/              the map in its other seasons, and when it turns
life/                 what moves on the map: its rules and its sprites
models/               3D models, and what stands where, in metres
src/models/           makes the model files and checks them
sounds/               the sound library, and who and what is heard where
src/sounds/           checks the library, and works out what each place sounds like
translations/         the rules for translating every project, and a glossary for each language
src/translations/     checks them, and says what the page may show
people/               the rules for the people of Vraki, their names, and the people made from them
src/people/           makes the people, reads their file and checks their limits
tools/data.ts         gathers the official map and the drafts into public/data/ (not committed), one kind of data per file in tools/data/steps/
tools/apply.ts        puts a saved file into the official map and the drafts
```

Made from [Deovandski-repo-template](https://github.com/Deovandski/Deovandski-repo-template); why it uses Astro and TypeScript is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Putting it online

**Settings › Pages › Source = GitHub Actions**, then run the Website workflow. It builds after every merge and once a day, so the site follows the pictures of the map and the backers of the game. The pages ask search engines not to list them, but anyone with the address can open them.

## Disclosure and license

Built with Claude (Anthropic) on Deovandski's map; see [AI-DISCLOSURE.md](AI-DISCLOSURE.md). The code is [MIT](LICENSE). The map, its pictures and the series are not.
