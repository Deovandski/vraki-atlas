# The official map

What is true on the map of Vraki, as data. This folder is its one home (Deovandski, 2026-12-27: "That way the HusbandOutWorld repo has the legacy, the novels, the text, while the atlas holds all the "database" like items"). The words behind it are in [HusbandOutWorld](https://github.com/Deovandski/HusbandOutWorld): the novels, the World Lore, and every ruling in the World Lore Q&A. Where the two disagree, the lore wins.

| File | What it is |
|---|---|
| `calendar.json` | The months and their days, the days of the week, and the Earth year beside a Vraki one |
| `creatures.json` | Everything a fisherman catches: how big it is, when it bites and what it is paid |
| `habitats.json` | Where each creature and plant lives, and the land regions |
| `paths.json` | Every stretch between two road circles, and who can go along it. Made by `npm run world`, never edited by hand |
| `travel.json` | The travel rules as numbers: what each ball is worth, fares, ways to travel, nights, food, crossings (and how Deltacross's ferry runs), where no Shared Boat goes, and Winga mail |
| `water-regions.json` | The lakes, rivers, bays and seas |
| `waypoints.json` | Where each picture of the novels was "taken", so that Vraki-Wanderer can let somebody stand there |
| `world-map.json` | Places, landmarks, road circles, routes, small roads, factions in 1039 A.G., danger, and the map's questions and rulings |
| `zones.json` | The 53 zones: the only borders on the map. Everything else names zones by `id` |

Each file starts with an `_about` that explains its fields. The fields of a path are below.

## Changing something

1. **Places, circles and zones** change in the editor. The file it saves is written here by `node tools/apply.ts` (the [README](../README.md) has the steps). The rest is edited by hand, one item per line.
2. **`npm run world`** makes `paths.json` again and says what doesn't fit together: a border that moved in one zone only, a rule that names a place the map doesn't have, a letter that flies too far without a rest. `npm test` stops on the same.
3. **A number or a name that is in the World Lore too changes there as well,** in a pull request to HusbandOutWorld. These are:

| Here | There |
|---|---|
| `calendar.json` | *World Map, Name, Vraki Calendar & UOM, etc.md* |
| `creatures.json` | *Fauna.md*, in the entry of the creature |
| A number of `travel.json` | *Economy.md*, and how it was settled in the Q&A › Travel |
| How long a letter takes, in days | *Embassies & Guilds.md*, where it names them (from Sanbi to Forway, for example) |
| A water region's name or Hash band | *Land.md* › Water Regions |
| A land region in `habitats.json` | *Land.md* › Land Regions |
| A faction's ground | *Factions.md* |
| A new, moved or renamed place | The entry about it, and the Q&A › World Map |

HusbandOutWorld compares the sentences with the numbers on every pull request, and says where they differ (`tools/lore_numbers.py` there): the calendar, the catches, the balls and the travel rules that are one number. It changes nothing. Deovandski says which of the two is right.

The sentences themselves stay in HusbandOutWorld: what a creature is like, why a price is what it is, and the question behind it.

Never invent a place or a name, and never change an `id`: the games and their saved files point at it.

## Who reads it

| Who | From where |
|---|---|
| This website | `public/data/`, which each build fills from here |
| HusbandOutWorld | A copy in its `content/`, under the same names. Its workflow looks here once a day and keeps one pull request open. Nobody edits that copy |
| The Lenders of Vraki, Sinoi the Fisherman and the Vraki West March campaign | HusbandOutWorld's copy, or its website's `/data/`, for now |

A game that wants it straight from here reads `https://raw.githubusercontent.com/Deovandski/vraki-atlas/main/world/<name>.json`. These are the files as they are written, so a water region or a faction names its zones, and the reader looks up their shapes. The files under `www.husbandoutworld.com/data/` have the shapes filled in.

## A path

One line of `paths.json` is one stretch between two neighbours: a road circle and the next one, or a place and the first circle of its road.

| Field | What it says |
|---|---|
| `id` | Its two ends, joined by `~`. Places come first, then the lower circle, so there is one id both ways |
| `a`, `b` | Its ends. A text is a place's id, a number is a road circle |
| `on` | `land`, `sea`, `lake` (a river too), `swamp` (by boat, all three), or `air` for a flight with no road under it. A stretch that touches a water circle is on that water, but for the ones that `travel.json` lists as `ashore`: there the road runs from the town's gate down to the landing |
| `roads` | The roads it is part of, `from~to`. Two roads can share a stretch. One in the air has none |
| `who` | Who can go along it: the ids of `ways` and `guild_rides` in `travel.json`, and `winga` for a Winga with mail. Whoever isn't in it can't. Where two roads share a stretch, it is open to everybody that one of them is open to |
| `zones` | The zones it lies in, for its danger, its weather and what lives there |
| `points` | In the air only: the spots on the way, each worth one road circle |
| `line` | Only where a straight line would take a boat over land: the corners of its way on the water, for whoever draws it. It goes from `a` to `b`, and from a city it starts after the dock or gate, which is in the city's layout. No circle, day or fare depends on it |
| `dry` | With a `line`: the numbers of its corners, from 0, that are reached over land, because the map has no water there. The Atlas shows a wagon on those pieces |

The roads are counted in circles, and some circles of the waterways are drawn on the shore, on an island or in a forest. No circle moves for a boat. `npm run world` ([src/world/water.ts](../src/world/water.ts)) looks for the water on the map's picture, as [drafts/scenery.json](../drafts/scenery.json) traced it, and inside a city on the city's own picture ([views/](../views)), which lies over the map and has a shore of its own. So run it after `npm run views` changed a city by the water. A boat at such a circle lies on the nearest water. Where that isn't the right one, `world-map.json` says it by hand: `boat` on a circle is where its boats lie, and a line of `boat_ways` has the corners between the two ends of a stretch, for a river that trees or a lighthouse hide (`dry` when all of it goes over land).

Danger isn't in it, because the bandits change with the years: it is the zones' (or a circle's own, `danger` in `world-map.json`), and [danger/](../danger) has every year.

## A waypoint

One line of `waypoints.json` is one picture of the novels, and where somebody stands to see it (asked by Deovandski, 2026-12-27). Deovandski sets each spot. Only the published volumes belong in this file, and every one of their 88 pictures has its line, in the order of the books.

| Field | What it says |
|---|---|
| `id` | `vol-<volume>-<chapter>-<subchapter>`. It is for good, and never comes from the place |
| `picture` | The file in HusbandOutWorld's `Legacy/`, next to the volume. The prologue is chapter 0, and the epilogue is the last number |
| `place` | A place of the world map, or null when the picture shows none, such as the open road |
| `view` | Whose coordinates `at` uses: a layout, a view in `views/sides/`, or `world` for a spot in no place. Null while the Atlas has no view of what the picture shows |
| `room` | The room of that view, or the floor where the view only has floors |
| `near` | The id of a landmark, so that the spot can be found again when its town is redrawn |
| `at` | Where somebody stands, or null until it is set |
| `eye` | How high the eyes are above the ground, in metres |
| `bearing` | Where they look, in degrees: 0 is north, 90 is east |
| `pitch` | How far up or down they look, from -90 (down) to 90 (up) |
| `fov` | The height of the picture, in degrees |
| `basis` | `proposed` is Claude's reading, `stated` is a spot that Deovandski set or approved |
| `source` | Where the place comes from: the volume, the chapter and what the text says |

Setting a spot fills in `at`, `bearing`, `pitch` and `fov` together. The check is [src/world/waypoints.ts](../src/world/waypoints.ts).
