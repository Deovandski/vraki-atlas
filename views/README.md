# City views

Written by `npm run views` from `drafts/`. **Never edit this folder by hand:** change the layout, [drafts/pixel.json](../drafts/pixel.json) or [drafts/pictures/](../drafts/pictures/README.md), then run it again.

[HusbandOutWorld](https://github.com/Deovandski/HusbandOutWorld) copies this folder and the layouts, and the games take both from there.

- `types.json`: the background types, the default one, and how each is scaled. `pixel` is Pixel (AI), which every view has. `pixel-illustrators` is Pixel (Mitsukiven & Feiourm), which a view has once they made it: its `over` says that its pictures replace the ones of `pixel`, so where it has none, show `pixel`.
- `<type>/<id>.png` or `.webp`: the picture of a place in that type. `<id>` is the place's id in `world/world-map.json`.
- `<id>.json`: where things are, the same for every type.
- `sides/<id>.json` and `sides/<type>/<id>.png`: a second view of a place, for whoever wants one (see [Second views](#second-views)).

## `<id>.json`, format 1

| Key | What it is |
|---|---|
| `status` | `draft`, or `official` once Deovandski approves the layout |
| `size` | The view's units, `[640, 400]` (Forway's palace: `[896, 1160]`, taller than it is wide). Every position below is in them, x to the right and y down |
| `frame` | From the layout to the view: `(point - from) x scale`. `space` is the layout's own (`drafts/layouts/README.md`) |
| `pictures` | By type: `file`, `size` in the picture's own pixels, and `made`, `code` or `hand`. A larger picture covers the same units, in the same shape |
| `points` | The layout's places: `id` (stable), `ref` (the landmark's id in `world-map.json`, where its name is), `kind`, `name`, `basis`, `at` (the middle of its foot) and `tall` (how high it is drawn, so a mark can stand on top) |
| `exits` | The ways out, on the picture's border: `id`, `kind`, `leads` (ids of the places it goes to), `at` |
| `lamps` | Where light comes from at night |
| `walk` | What the ground is, for finding a way through the streets: 100 rows of 160 cells, 4 units each. `12s3f` is 12 cells of street and 3 of town ground. `s` street, `f` town ground, `o` open country, `p` pier or bridge, `w` water, `x` blocked |

These are only there when a view has them. A reader that doesn't know one of them, or a word in it, carries on without it:

| Key | What it is |
|---|---|
| `seen` | How it is drawn: `top` (left out), `front`, or `cut` (cut open from the side) |
| `parent` | The view around this one: where Back goes when this one was opened directly |
| `enter` | The view the place opens on, when that isn't the main one. Sundeath opens on `sundeath-outside` |
| `doors` | The ways to its other views (see [Doors](#doors)) |
| `floors` | The levels of a view that is cut open: `id`, `n` (1 at the ground, 0 and less below it), `name`, `y` (where feet stand), `x` (where it starts and ends). A stair or an elevator among the `points` has `floors`, the ids of the ones it joins |
| `rooms` | The named parts of a floor seen from above: `id`, `name`, `kind`, `area` (its outline) |
| `joins` | Which rooms open into each other, and where: `["atrium", "kitchen", [414, 146]]` |
| `n`, `name` | On a view that is one floor of a building: its number and its name |
| `metres_per_unit`, `scale_basis` | How many metres one unit of a second view is, and how sure that is. Worked out from the `measures` in `drafts/sides.json`. A town's own scale is in its layout |
| `storey`, `storey_basis` | How many metres it is from this floor to the next one up |
| `levels` | The parts of a town that lie one above the other, in Gandew and Waterfall: `id`, `name`, `height` (metres above the town's lowest ground), `basis` (how sure that height is) and `area` (its outline). A point that stands on one has its id as `level`. Waterfall's Halfway Inn has none, because it hangs between the two |
| `ways` | The public ways through a town whose other streets are closed to visitors: `id`, `name`, `points`, `width` |
| `access` | On a point, door, floor, room or way, or on the whole view: who it is for. `public` (left out), `badge`, `citizens`, `guests`, `staff`, `danger` or `closed`. It says what is true there; each game decides what its character does about it |

**What is around a town** comes from the world map: `drafts/scenery.json` says what the ground is on every 2 x 2 units of it (`node tools/scenery.ts` traces it again when the map's picture changes). The town keeps its scale; past its border the map draws together towards the picture's edge, so the coast or the mountains it lies by are in sight. A layout point past `frame`'s town can't be placed on the picture with `frame` alone, so use `points` and `exits`.

The pictures are seen from above at a slant, with fronts showing. They are not isometric. Gandew is seen from the front, and Sundeath is cut open, because the town is inside its mountain. A game that draws its own towns uses the layouts instead.

## Doors

A place's views are stacked: the world map, its outside, its inside, and back. A door joins two of them:

`{"id": "low-gate", "point": "low-gandew", "at": [190, 296], "to": "gandew", "arrive": "low-gate", "basis": "proposed"}`

- `at` is its foot in this view, `to` the view it leads to, and `arrive` the door there where one comes out. **That door always leads back here** (`npm test` checks it).
- `point` is the spot of this view it is at, which has its name, `kind` and `tall`. A door that isn't at a listed spot has them itself.
- Ids never change once they are out, because a game's save can point at them.

Gandew has four: one at its foot and one on each terrace, because nothing joins the terraces outside. Sundeath has one, its main door, where both pathways start.

## A building many towns have

The embassy is one view, `sides/embassy.json`, because every embassy has the same floor plan. It has `"shared": true` instead of `of`, and its `side` is `embassy`. A town's door leads to it (`"to": "embassy", "arrive": "front-door"`), and its front door leads `"back"`: out to the town it was entered from. `towns` lists the towns that have one, by their ids, and what is known of the one there (`general`: who runs it, or `null`).

Forway has no embassy building. Its embassy is the lowest seven floors of the palace, so `sides/forway-palace.json` is a view of Forway's own (`of`), also with `side` `embassy`. Floors 1 to 7 have the same ids and names as the embassy's, 8 to 14 are for Sapphire adventurers, 15 to 22 for kingdom and city officials, and 0 is the research under the ground. It is three times as tall as an embassy (Deovandski, 2026-12-26), so its `size` is `[896, 1160]`, an upright picture.

**The stairs are one well in the middle of the building,** square, from the lowest floor to the highest, in the embassy and in the palace (Deovandski, 2026-12-26: "like a spiral shape. But with hard corners"). They are one point, `stairs`, on floor 1, and its `floors` lists every floor, like an elevator's. On every floor they are at the same x, and no spot is less than 50 units from it.

**The spots of floors 1 to 7 are set in stone,** because the games open their own menus at them. The palace's have the same ids as the embassy's. Each keeps its id, its floor and its place in the row, and may only move a little along the floor. `npm test` stops on a change (`SET_IN_STONE` in `tools/test-views.ts`). From the left:

| Floor | Spots |
|---|---|
| 7 | `generals-room` |
| 6 | `winga-rest` |
| 5 | `winga-mail` |
| 4 | `offices` |
| 3 | `administration`, `library`, `contract-room` |
| 2 | `bank`, `loan-desk`, `badges` |
| 1 | `front-door`, `cleanup-desk`, `quest-boards`, `treaty`, `lounge` |

## Sanbi Castle

The castle is fifteen views, all for `guests`. The door is the castle on Sanbi's own view, and leads to the grounds inside its wall. From there one goes in by any of the six doors, or into one of the three towers.

| View | `side` | What it is | `parent` |
|---|---|---|---|
| `sanbi-castle-grounds` | `grounds` | Inside the wall: the gate, the castle and its towers | `sanbi` |
| `sanbi-castle-1` | `floor` | First floor: storage and bathrooms west, the atrium with the spiral stairs in the middle, kitchen and drinking parlor east | `sanbi-castle-grounds` |
| `sanbi-castle-2` | `floor` | Second floor: dining room west, the king-maid's office and the monarchy's east | `sanbi-castle-1` |
| `sanbi-castle-southwest`, `-south`, `-southeast` | `tower` | The main floor of each tower | `sanbi-castle-grounds` |
| `sanbi-castle-southwest-2` to `-4`, `-south-2` to `-4`, `-southeast-2` to `-4` | `tower` | The floors above it, one view each. The lab is on the Southwest Tower's fourth, Eori's room on the South Tower's third and Harry's on the Southeast Tower's fourth | The floor below |

The house is 40 metres long (Deovandski, 2026-12-30), and the views have their scale from that. A tower is 10 metres across (Deovandski, 2026-12-31). What stands in the rooms, in metres, is in [models/places/](../models/README.md), and the pictures are drawn from it.

In a tower one goes from floor to floor by the doors `up` and `down`, where the stairs start and end. Nothing tells what is behind the two doors on six of the floors, or behind one on Harry's. So `models/places/` says that they are `shut`, and the view has no room behind them. The fifth floor of each tower is its top under the roof, and has no view.

## Tolerideme's castle

`sides/tolerideme-castle.json` is the castle cut open from the front (`"seen": "cut"`), all its floors in one picture, the way the embassy is. Its `side` is `floor`, a word every reader knows already, and it has a `name` and no `n`, because it is the whole building. The door is the castle's own spot in the town, `tolerideme-the-tolerideme-castle`.

| Floor | Spots, from the left | `access` |
|---|---|---|
| 7 | `lookout`, at the top of the tower | `staff` |
| 6 | `loft` | `staff` |
| 5 | `guards` | `staff` |
| 4 | `farm-king`, `alcohol-king` | `guests` |
| 3 | `scientist`, `courtroom` | `guests` |
| 2 | `toilets`, `feast-table` | `guests` |
| 1 | `front-door`, `fireplace`, `bar` | anyone |

The hall on floor 1 and the brick outside follow the two pictures in the World Lore (Kingdoms.md › Tolerideme › Points Of Interests). There is no floor plan, so the other floors, and who may go where, are marked `proposed`. `stairs-1` to `stairs-5` and `ladder` each join two floors.

## Second views

`sides/` holds what isn't a place's main view (Deovandski, 2026-12-24):

- **Gandew and Sundeath** are partly inside a mountain, so each has two views. The main one, `<id>.json`, is where all the named places are: Gandew's terraces outside, and Sundeath's streets inside. The other one is `gandew-inside` or `sundeath-outside`.
- **Bahyum's village** has no view of its own: it is the spot `bahyum-village` in `bahyum.json`, in the same picture as the castle.
- **Every lighthouse on the world map** has a view of its own, close by: `<place>-lighthouse`, 19 of them. Six stand by villages that have no name yet (`unnamed-46-lighthouse`).

The format is the same, with two more keys: `of` (the place's id; an `unnamed-` one has a layout in `drafts/layouts/` but no main view) and `side` (`inside`, `outside` or `lighthouse`). The embassy and the castles, above, are here too.

- `frame.space` is `side` for the mountains: their positions are the picture's own, and can't be placed on the map. For a lighthouse it is `map`, the world map's units.
- `points` are few and are not landmarks of the world map (`ref` is always null): the main door, the elevators between the levels, the lighthouse.
- A reader that only knows `<id>.json` can leave out `doors`, `parent` and `enter`: nothing else in there points here.
- They are drawn by `src/atlas/pixel/sides.ts`, `embassy.ts`, `palace.ts`, `castle.ts`, `tolerideme.ts` and `lighthouses.ts` from [drafts/sides.json](../drafts/sides.json).
