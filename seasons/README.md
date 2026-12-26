# The seasons of the world map

How the world map looks on any day of the year: which season it shows, how far the turn to the next one is, and where snow lies. Deovandski asked for it on 2026-12-26: "set up the pipeline for the map to have the four seasons of world map and be able to transition between them".

The Atlas shows it as the **Seasons** layer. The reasons are in the [white paper](../docs/white-paper/16-four-seasons-on-one-map.md).

| File | What it is |
|---|---|
| [seasons.json](seasons.json) | The days of every turn, and how snow falls and melts, each with where it comes from |
| `generated/` | The pictures made by code: `spring`, `fall`, `winter`, `snow` (a day when everything is white) and `turn` (the order of the trees) |
| `by-hand/` | A season painted by Mitsukiven and Feiourm. It comes before the generated one |
| [../src/atlas/seasons.ts](../src/atlas/seasons.ts) | The steps, with no screen code |
| [../src/scripts/atlas/seasons.ts](../src/scripts/atlas/seasons.ts) | How the Atlas draws it |

**Summer has no picture here.** It is the official map itself, `World Map (No Names).png` in HusbandOutWorld.

## Replacing a season with a painted one

1. Paint over the whole map without names, 8000 x 4000 like the original, or any size of the same shape that is at least 2400 wide. Nothing may move: a tree, a coast or a cliff has to stay on its spot, or it slides during the turn.
2. Save it as `by-hand/spring.png`, `fall.png`, `winter.png` or `snow.png`. One at a time is fine: the others stay as they are.
3. `npm run data`. It says what is wrong with a picture that doesn't fit.

The turns need nothing else. The tree by tree order, the snow and the colours of the towns follow the new picture.

`generated/` was made from the layers of the map's own Clip Studio file. That file and its layers are the illustrators' source, so they aren't in this repository, and neither is the code that reads them. A generated picture is never edited by hand.

## The steps

A day is a number, `year × 365 + (day of the year − 1) + the time of day`, the same count as the weather's.

1. **Which season.** `turns` lists the first and the last day of every turn. Between two turns the map stays as it is.
2. **How far a tree is.** In `turn.webp`, red is a tree's number and blue says how much a spot belongs to a tree. A tree turns when the part of the turn that is done passes its own moment, `0.08 + 0.84 × fract(number × 7.31)`, within 0.07 before and after. The ground turns slowly, one patch a little before the next.
3. **How much snow lies.** The map is cut in squares of 80, and a day in four quarters. In every quarter the weather of the square ([weather/](../weather/README.md)) adds `falls` when it snows, or takes `melts` for each degree above 0 °C, `rain` times as much in the rain. It starts from nothing `days` days earlier, so a date always looks the same. Between two quarters it goes smoothly from one to the other.
4. **Snow comes last,** over whatever season it is: thin snow in spots, thick snow everywhere.
5. **The towns.** Their pixel art is drawn once, in summer. The build measures what colour the greens around every spot have in each season, and only the greens of a town go to that colour. Roofs, streets and water stay. A picture by Mitsukiven and Feiourm is shown as they painted it.

Nothing is saved, and nothing is left to chance.
