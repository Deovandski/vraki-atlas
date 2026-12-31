# City and village layouts, format 1

Drafts by Claude from Deovandski's sketches, map and World Lore (2026-12-24). Nothing here is official until Deovandski approves it.

- `<id>.json`: one place. The ids are the ones in `world/world-map.json` (23 cities, 49 villages, 54 markers with no name yet).
- `../unplaced.json`: names the World Lore has and no map does: `{id, name, in, kind, why}`.

## Keys of a place
`format`, `id`, `name` (null when it has none yet), `kind` (city, village, unnamed), `status`, `frame`, `roads`, `ground`, `ways`, `walls`, `districts`, `buildings`, `places`, `exits`, `gates`, `people`, `notes`.

**frame**: what the coordinates are.
- `space`: `world` (pixels of the 4000 x 2000 world map), `picture` (pixels of `frame.picture.path`; Sanbi until 2026-12-26, none now) or `local` (metres from the centre, x east and y south; `frame.at` is the centre on the world map; every village).
- `on_map` (a `picture` only): `[a, b, c, d, e, f]`, from the picture to the world map: `x = a·x + b·y + c`, `y = d·x + e·y + f`. The city view needs it to know what lies around the town.
- `view`: `top`, or `front` for Gandew, drawn as a mountainside.
- `bounds`: `[x0, y0, x1, y1]`. `metres_per_unit` says how many metres one unit is, and `scale_basis` where that comes from, starting with `proposed:` when it is Claude's. Every layout has both (`tools/test-scales.ts`), because Vraki-Wanderer can't open a place without a size.

**ground, ways, walls, districts, buildings**: `id`, `kind`, `name`, `points` `[[x, y], …]`, `closed` (true for an area), `from`, `to`, `basis`, `source`, and sometimes `width` (metres), `surface`, `leads` (ids of the places a road goes to) or `direction`.

- **The roads are the major roads** (Deovandski, 2026-12-24: "all of them are the major roads. so it's actually much bigger city"). The small streets and houses between them are drawn by the city view, never written here.
- **How wide a road is and what it is made of** (asked by Deovandski, 2026-12-30, for whoever walks through a town): `width` in metres, and `surface`, an id of `SURFACES` in `src/atlas/town-roads.ts` (`cobblestone` or `dirt`). `surface_basis` says how sure the surface is, because the road itself can be drawn and its stones a guess. `roads` at the top of the file says where both come from: `{"width": {basis, source}, "surface": {basis, source}}`. A road without them hasn't been told, so a game may choose. The city views don't use them: their streets are drawn wider than life.
- **Street lamps** (asked by Deovandski, 2026-12-30): `lamps` on a way is about how many metres lie between one and the next, down the middle of the road, and `lamps_basis` how sure it is that this road has them. `roads.lamps` at the top names their `model` in [models/](../../models) and the source. `npm run models` works out where each one stands and writes it into `models/made/street-lamps.json`, so nobody writes the spots by hand. There is none where another road crosses or ends, and none in the water of the world map.
- **A road that ends where it began** has `closed` true, and is a road along that line, not an area. `ring-road` is the kind of a road around something.
- **Districts** of a kingdom or a city have the kind `district`, and Gandew's three `level`s are its districts. Neighbours share every corner of their border (`npm test` checks it). A name or border Claude worked out says `proposed`; one that Deovandski named or approved says `stated`. They are never drawn in the city view, so a new one changes no picture.
- **How high a level is** (Deovandski's yes of 2026-12-31): `height` on a district of the kind `level`, in metres above the lowest ground of its town, which is the foot of the mountain in Gandew and the lower city in Waterfall. `height_basis` says how sure it is and `height_source` where it comes from, because the outline can be drawn and its height a guess. Every level has all three (`npm test`), and the city view hands the heights to the games as `levels`.
- Kinds with a drawing of their own: `level` (a district cut into a mountain like a step, Gandew), `palisade`, `barricade` and `barrier` (walls), and `castle`, `gateway`, `watchtower`, `ruin`, `sting-nest` (buildings).
- `"gated": true` on a wall puts a gate wherever a street of the layout crosses it. It is only a drawing: the list `gates` below is where the world's roads arrive.
- **A `business` district** is ground for shops only: the picture paves it and draws no house in it. Tolerideme has one, because it keeps business and housing strictly apart ([shops/README.md](../../shops/README.md)). `npm run shops -- --arrange` draws it round the shops.
- `"crop": "carbey"` on a `field` is Tolerideme's pink Domar Carbey, and the town leaves a field with a crop alone. A `canal` through it is its water valley. An `island` is dry ground, whatever the world map has there.

**places, exits**: the same, with `at` `[x, y]` instead of `points`. A place whose `kind` is an `id` of [shops/shops.json](../../shops/shops.json) is such a shop. `ref` is the landmark's id in `world/world-map.json`, where its name stays. An exit's `kind` says what leaves there (`road`, `lane`, `boat`, or `village` for the way to a village inside the layout); one along the map's blue road circles is a `boat`. It has `leads`, and `km` when the road is some way off.

**places** beyond the landmarks: `market`, `restaurant`, `workshop`, `dock`, `pier`, `camp`, `home`, `lender`, `embassy`, `tailor`, `scientist`, `trader`, `food-stall` and `lighthouse` are the spots a game opens. The ones Claude placed say `proposed`: drag them where they belong. `../../views/` is drawn from all of this (`npm run views`).

**In the water:** a place stands on land, by its own layout and by the world map, and `npm test` says so when it doesn't. One that belongs over the water says what it stands on: `"over_water"` is `posts`, or `roots` for a tree that grows there. Tastyleaf is built like that, over its swamp. A dock needs nothing.

**gates** (cities only; Deovandski approved them on 2026-12-26): where the roads of the world map meet the streets. A road ends at its gate and a boat at its dock, not at the town's marker. The rules are in [white paper 14](../../docs/white-paper/14-where-roads-meet-streets.md).
- `kind`: `road` (by land) or `dock` (by boat). `name`, `at`, `basis` and `source` as above.
- `joins`: the stretches of `world/paths.json` that end here (`sanbi~125` is Sanbi to road circle 125). Several roads may share a gate. An empty list is a gate that only small roads use.
- `way`: the id of the street that starts here, or null when none is drawn.
- `bends`: corners of the painted road between a circle and the gate, by the circle's number, from the circle inwards.
- A gate is not an exit. `exits` say what leaves a town and in which direction, and the games count on their ids, so both lists stay.

**people**: `{year, count, basis, source}`.

- `from`, `to`: years A.G. null means unknown, or still standing.
- `basis`: `drawn` (in one of the author's pictures or the map file), `stated` (in the World Lore or a ruling) or `proposed` (Claude's idea).
