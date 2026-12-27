# The seasons of the world map

How the world map looks on any day of the year: which season it shows, how far the turn to the next one is, and where snow lies. Deovandski asked for it on 2026-12-26: "set up the pipeline for the map to have the four seasons of world map and be able to transition between them".

**Who made what.** The original world map was drawn by Mitsukiven and Feiourm. On top of it, AI (Claude, by Anthropic) only changed the map's own layers: colours, which leaves are there, and snow. The transition from one season into the next is code. No image model drew anything. Deovandski approved the result on 2026-12-26.

The Atlas shows it as the **Seasons** layer. The reasons are in the [white paper](../docs/white-paper/16-four-seasons-on-one-map.md).

| File | What it is |
|---|---|
| [seasons.json](seasons.json) | The days of every turn, and how snow falls and melts, each with where it comes from |
| `generated/` | The pictures made by code: `spring`, `fall`, `winter`, `snow` (a day when everything is white) and `turn` (the order of the trees) |
| `by-hand/` | A season painted by hand, if there ever is one. It comes before the generated one |
| [greens.json](greens.json) | What colour the greens of the map have in each season, square by square, for the towns' pictures |
| [examples.json](examples.json) | 180 worked examples, for checking the first step in any other language |
| [seasons.gd](seasons.gd), [season_map.gdshader](season_map.gdshader) | The same steps, and the same drawing, for Godot |
| [../src/atlas/seasons.ts](../src/atlas/seasons.ts) | The steps, with no screen code |
| [../src/scripts/atlas/seasons.ts](../src/scripts/atlas/seasons.ts) | How the Atlas draws it |

**Summer has no picture here.** It is the official map itself, `World Map (No Names).png` in HusbandOutWorld.

## For a game or another website

HusbandOutWorld copies this folder once a day and publishes it at `https://www.husbandoutworld.com/data/seasons/`, beside the map itself. A game takes it from there, or from `content/seasons/` in that repository, and never from here.

| File | What a game does with it |
|---|---|
| `index.json` | The list: `format`, `size`, and the file of each picture |
| `seasons.json` | The days of the turns. A game refuses a `format` it doesn't know |
| `spring.webp`, `fall.webp`, `winter.webp` | The whole map, 2400 x 1200, without names, as `world_map.webp` in Sinoi the Fisherman |
| `snow.webp` | The whole map on a day when everything is white |
| `turn.webp` | The order of the trees. Keep it lossless, and read it without smoothing: its numbers mean nothing in between |
| `greens.json`, `examples.json` | As above |
| `seasons.gd`, `season_map.gdshader` | For Godot, ready to use: `VrakiSeasons.look(day)` says which two pictures and how far, and the shader mixes them |
| `season-map.js` in HusbandOutWorld's `site/js/` | The same for a website |

- **Summer is the map the game already has.**
- **Snow is up to the game's own weather,** as long as the Atlas's weather is a draft. A game says how white the map is, from 0 to 1, or region by region with a small picture (`lies`). When the weather is official, step 3 below says how snow gathers and melts.
- **A game whose days pass too fast** for a turn, such as The Lenders of Vraki, can show one season for a while, or leave the seasons out. That is the game's choice.
- **Nothing on the map moves with a season,** so places, roads and names stay where they are.
- **The credit goes with the picture:** the map is by Mitsukiven and Feiourm, and its seasons were made with AI from its layers.

## Replacing a season with a painted one

Deovandski sees no need for it (2026-12-26: "I don't think we're going to need additional illustrations"). If one is ever painted:

1. Paint over the whole map without names, 8000 x 4000 like the original, or any size of the same shape that is at least 2400 wide. Nothing may move: a tree, a coast or a cliff has to stay on its spot, or it slides during the turn.
2. `npm run seasons -- winter <picture>` puts it in as `by-hand/winter.webp`, or says why it doesn't fit. One season at a time is fine: the others stay as they are.

The turns need nothing else. The tree by tree order, the snow and the colours of the towns follow the new picture.

`generated/` was made from the layers of the map's own Clip Studio file. That file and its layers are the illustrators' source, so they aren't in this repository, and neither is the code that reads them. A generated picture is never edited by hand.

## The steps

After a change to anything here, run `npm run data` and `npm run seasons`, then `npm test`. A new shape of a file or a picture gets a new `format`, and the games are told first.

A day is a number, `year × 365 + (day of the year − 1) + the time of day`, the same count as the weather's.

1. **Which season.** `turns` lists the first and the last day of every turn. Between two turns the map stays as it is.
2. **How far a tree is.** In `turn.webp`, red is a tree's number and blue says how much a spot belongs to a tree. A tree turns when the part of the turn that is done passes its own moment, `0.08 + 0.84 × fract(number × 7.31)`, within 0.07 before and after. The ground turns slowly, one patch a little before the next.
3. **How much snow lies.** The map is cut in squares of 80, and a day in four quarters. In every quarter the weather of the square ([weather/](../weather/README.md)) adds `falls` when it snows, or takes `melts` for each degree above 0 °C, `rain` times as much in the rain. It starts from nothing `days` days earlier, so a date always looks the same. Between two quarters it goes smoothly from one to the other.
4. **Snow comes last,** over whatever season it is: thin snow in spots, thick snow everywhere.
5. **The towns.** For the games, their pixel art is drawn once, in summer. The build measures what colour the greens around every spot have in each season, and only the greens of a town go to that colour. Roofs, streets and water stay. A picture by Mitsukiven and Feiourm is shown as they painted it. In the Atlas itself the Pixel (AI) towns are drawn for every season, tree by tree ([src/atlas/pixel/seasons.ts](../src/atlas/pixel/seasons.ts)). The games get that once Deovandski says that the map and the towns match.

Nothing is saved, and nothing is left to chance.
