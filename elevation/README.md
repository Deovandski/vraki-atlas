# Heights and depths

How high the ground of Vraki is, and how deep its seas and lakes are, everywhere on the world map (Deovandski, 2027-01-01: "stablish a default elevation system across the map on grid system that makes sense that retains just enough info for all the different users of the data to build from", and "Also go ahead and do the ocean/lake too"). Every game and website can build its own ground from it. Why it looks the way it does is in [white paper 22](../docs/white-paper/22-how-high-the-ground-is.md).

| File | What it is |
|---|---|
| [made/elevation.json](made/elevation.json) | **The one to read.** The finished heights. Made by `npm run elevation`, never edited by hand |
| [changes.json](changes.json) | What Deovandski changed in the editor. It always wins |
| [elevation.json](elevation.json) | The rules behind the default heights: zones, mountains, lakes and seas, each with its source |
| [sea-shade.json](sea-shade.json) | How dark the sea is painted, which says how deep it is. Made by `node tools/sea-shade.ts` from the map's picture |

## made/elevation.json

| Key | What it holds |
|---|---|
| `format` | 1. It goes up when an older reader couldn't read the file any more. New keys may come at any time |
| `step` | 10. How far apart two spots of the grid are, in units of the 4000 x 2000 map. A unit is 1.5 km, so 15 km: every second spot is a corner of the 30 km tracking grid |
| `ground` | 201 rows of 401 whole numbers: metres above the sea. `ground[j][i]` is the spot `x = i * 10`, `y = j * 10`. Under water it is the **floor**, so it is below 0 in the sea |
| `water` | 201 texts of 401 letters, for the same spots: `.` no water, `s` the sea, `r` a river or a swamp, and a digit for a lake, counted from 1 in `waters` |
| `waters` | The lakes: `id` and `level`, the metres above the sea of their surface. The sea's surface is 0 |
| `cliffs` | Where the ground breaks off: `id`, `name` and `rings`, each a closed line of `[x, y]`. Inside is the top, outside the foot |
| `places` | How high each place of the map is: `id` and `height`. Use this for a town, and not the grid, because Gandew's pin is near the top of its mountain and its lowest terrace is not. For a town on several levels, Gandew and Waterfall, it is the lowest one, and the `height` of a level in its layout comes on top of it |
| `peaks` | The exact top of the ten named heights: `id`, `at` and `height`. The grid can miss one by a few hundred metres |
| `relief` | For each zone, `metres` is about how much there is between a valley and a hilltop nearby, and `rugged` how sharp the hills are, from 0 (round, with even slopes) to 1 (sharp crests, steep sides and ravines). It is for a game that makes its own hills in between |
| `changed` | The spots that Deovandski changed: `x`, `y` and `usual`, the height before that |
| `examples` | Spots with their height, to check a program that reads the file |

## How high is a spot?

1. Divide `x` and `y` by `step`. The four spots of the grid around it are the corners.
2. Find out whether the spot is inside a ring of `cliffs`, and whether each corner is. **Leave out the corners on the other side.** This is what keeps the cliff of the Buhraies Plains a cliff: without it, 2 km of rock becomes a slope 15 km long.
3. Mix the corners that are left by how near they are, straight in both directions (bilinear), and divide by the sum of their weights.
4. When every corner is on the other side, take the nearest spot of the grid that is on the right side.

`Heights.at()` in [src/atlas/relief.ts](../src/atlas/relief.ts) does this. A reader in another language is right when it gives the `examples` to within a tenth of a metre.

The surface of a lake or the sea is the `level` of the water at the nearest spot. How deep the water is there is that level less the ground.

**What a game adds itself:** anything smaller than 15 km (Deovandski, 2027-01-01: "each games its own"). A hill beside a town, a river's bed and the slope of a street are each game's own, or a town's layout. `relief` says how hilly and how rugged it may be there. Two games may draw a different hill there, and both are right as long as the spots of the grid keep their heights. How high the terraces of Gandew are is in its layout. Waterfall's two halves are in both: the cliff runs between them, because 2 km is too much for a game to add by itself.

**Too fine?** Take every second spot for 30 km, or every fifth for the 75 km of [weather/ground.json](../weather/ground.json).

## Whose word it is

Every line of `elevation.json` has a `basis` and a `source`:

- `drawn`: on Deovandski's world map, such as the height written beside a peak.
- `stated`: in the World Lore, such as the cliff of about 2 km around the Buhraies Plains.
- `ruled`: Deovandski's answer, such as Lukewarm Lake's 1,600 metres (2027-01-01).
- `proposed`: Claude's number, and it waits for Deovandski. That is nearly all of them. Where Deovandski said in words how hilly a place is, the source has those words, and the number is still a proposal.

## Mountains with snow

A ridge with `snow` keeps to the painted snow of the map: all of it lies above that height, and everything else of the range below. `spurs` is how deep the ravines in its slopes are. So when a crest moves, move its `line` along the painted snow, and when the picture of the map changes, trace the scenery again (`tools/scenery.ts`) before `npm run elevation`. `npm test` says where the snow and the heights don't fit.

## Changing the heights

In the Atlas, turn on **Heights and depths** under Colours over the map in the Layers panel, and choose a brush. The saved file goes in with `node tools/apply.ts <file> --write`, as any other. It writes `changes.json` and makes `made/elevation.json` again.

`changes.json` is one item with a line for each spot, `"1760-820": 130`, and for each town, `"forway": 130`.

After an edit of `elevation.json` run `npm run elevation` and then `npm run weather`, because the wind reads the heights, and look at it with `npm run elevation -- --look <file>.png` (`--names` writes the towns on it, `--scale 0.5` makes it half as large). `npm run elevation -- --grid` compares grids of 15, 30 and 75 km. `npm run elevation -- --check` only looks, and CI runs that.

## Who reads it

The Atlas's own map, and the **wind**: `npm run weather` makes [weather/ground.json](../weather/ground.json) from these heights, with one height every 75 km (Deovandski's yes of 2027-01-01). Which weather it is never looks at the ground. Vraki-Wanderer reads `weather/ground.json` too.
