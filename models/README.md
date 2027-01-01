# 3D models

What the things of Vraki look like and where they stand, for a game that is walked through. **What is true lives here:** a game that finds something missing asks for it here, and doesn't keep a fact of its own.

Everything is plain data. A game copies the files and runs nothing of the Atlas.

| File | What it is | Written by |
|---|---|---|
| `shapes/<model>.json` | What a thing looks like, in words and numbers: its parts, their sizes in metres, their colours, and where each fact comes from | Hand |
| `places/<view>.json` | What stands where in one town or on one floor | Hand |
| `houses.json` | How the houses of a town stand, and how tall they are | Hand |
| `creatures.json` | How large a creature is and how it moves, and which models show it | Hand |
| `folk.json` | The races of Vraki and the guards of its towns: how tall they are, which models show them, where those bend, and which guard belongs to which place | Hand |
| `people.json` | What humans wear in each region, how many are fat, and everybody of the World Lore with a look and a place | Hand |
| `kinds.json` | The words for what a thing is, such as `bed`. The kinds of shops, and what each looks like, are in [shops/](../shops) | Hand |
| `by-hand/<model>.glb` | A model somebody made in a 3D program. It comes before what is made from the shape | Hand |
| `made/<model>.glb` | The model to use, whichever way it was made | `npm run models` |
| `made/<model>.light.glb` | The same thing with at most 1,000 triangles, for whoever sees it from across a street | `npm run models` |
| `made/index.json` | Every model, with its size, its number of triangles, its light model and what one bumps into | `npm run models` |
| `made/folk.json` | The same facts for each place: who lives there, in which colours, and which guards stand where | `npm run models`, from `folk.json`, [people/](../people) and [drafts/layouts/](../drafts/layouts) |
| `made/roster.json` | Everybody one can meet by name: the people of the World Lore, and some of each town's, with a body, clothes, colours and a place | `npm run models`, from `people.json` and [people/](../people) |
| `made/street-lamps.json` | Where the street lamps of a town stand | `npm run models`, from the roads in [drafts/layouts/](../drafts/layouts) |
| `made/<model>.png` | A picture of it beside somebody of 1.7 metres, with a line on the ground at every metre | `npm run models` |

**A game takes `made/`, `places/`, `houses.json`, `creatures.json` and `kinds.json`.** What it needs of `folk.json` and `people.json` is in `made/folk.json` and `made/roster.json`. What there is to read about somebody is in [people/profiles/](../people#the-profiles). `shapes/` is for one that builds its own, or wants the source of a part. Never edit `made/` by hand.

## Which way is which

- **Metres.** One unit is one metre in every file, apart from `at` in `places/`, which is in the units of its view.
- **x is east, y is up, z is south.** It is the system of glTF, so a file opens the right way up anywhere. A town's or a floor's y (down on the picture) is z here.
- **A model's own zero** is the middle of its foot. **Its front looks along z,** which is south while nobody turns it.
- **`faces`** says where the front of a thing looks: 0 north, 90 east, 180 south, 270 west. To put a model down, turn it `faces - 180` degrees clockwise, seen from above. In a program that turns the other way round the y axis, as most do, that is `180 - faces`.
- **`turn`** on a part of a shape is degrees clockwise, seen from above, round the part's own `at`.

## `places/<view>.json`, format 1

`view` is the id of a town (`drafts/layouts/`) or of a second view (`drafts/sides.json`), and the file has its name.

```json
{"id": "bed", "kind": "bed", "room": "bedroom", "at": [318, 270], "size": [1.6, 0.6, 2], "faces": 90, "basis": "drawn", "source": "…"}
```

| Key | What it is |
|---|---|
| `id` | Its own in this file. It never changes once it is out |
| `kind` | What it is, a word of `kinds.json`. A reader that doesn't know the word leaves the thing out, or draws a box of its `size` |
| `model` | What it looks like, a model of `made/`. Left out, the reader draws its own for the kind |
| `point` | It stands at this spot of the view, and takes the place of whatever a reader would draw there |
| `room`, `at` | Or it stands in this room, with the middle of its foot at `at`, in the units of the view |
| `up` | How many metres over the floor its foot is, for a lamp or a picture on a wall |
| `size` | Wide, high and deep in metres, seen from its front. With a `model` too, the model is stretched to it |
| `faces` | Where its front looks |
| `colour` | The colour it mostly has, `rrggbb`. Left out, the reader chooses |
| `basis`, `source` | `drawn` (in a picture or a plan), `stated` (in the lore, or by Deovandski) or `proposed`, and where that is |

**`told` lists the rooms that are finished.** In a room that isn't there, a reader may still add furniture of its own. In a room that is, whatever the file doesn't have isn't there.

The pictures of Sanbi Castle's two floors and of its towers are drawn from these lists too (`castle.ts` and `tower.ts` in `src/atlas/pixel/`), so a bed that moves here moves there. People, food and papers are only in the picture.

### How the rooms look: `surfaces`, `openings`, `posts` and `holes`

Four more lists, for a view that is seen from above and has rooms. A file can do without them, and then the reader chooses. Each line has an `id`, a `basis` and a `source`, as the things have.

```json
{"id": "kitchen-floor", "room": "kitchen", "part": "floor", "look": "stone", "colour": "e6e0d2", "basis": "drawn", "source": "…"}
{"id": "window-kitchen", "kind": "window", "model": "castle-window", "rooms": ["kitchen"], "at": [600, 125], "up": 0.3, "size": [1.3, 2.8, 0.12], "arch": 0.65, "faces": 270, "basis": "drawn", "source": "…"}
{"id": "monarchy-guard-1", "guard": "sanbi", "room": "monarchy-office", "at": [432, 257], "faces": 90, "basis": "stated", "source": "…"}
{"id": "stairwell", "room": "gallery", "area": [[257.5, 157.7], …], "below": {"view": "sanbi-castle-1", "room": "atrium"}, "basis": "drawn", "source": "…"}
```

**`surfaces`** is what the walls, the floor and the ceiling are like. A line without a `room` holds for every room of the view, and a line that names a room comes before it.

| Key | What it is |
|---|---|
| `part` | `walls`, `skirting` (the strip at the foot of the walls), `floor` or `ceiling` |
| `look` | `plaster`, `planks`, `tiles`, `stone`, `wood` or `painted` |
| `colour` | `rrggbb` |
| `pattern` | What is on it everywhere, and in which colour: `{"what": "flowers", "colour": "8a6a4a"}`. `what` is `flowers` or `fish` |
| `high` | Metres. For a skirting, how high it is. For a ceiling, how far it is over the floor |

**`openings`** is every window and every door. Where there is no line, the wall is closed.

| Key | What it is |
|---|---|
| `kind` | `window` or `door` |
| `model` | What it looks like. The part of a door that opens has an id that starts with `leaf` |
| `rooms` | One room, when it is in an outside wall. The two rooms that it joins, when it is between them |
| `at` | In an outside wall, the middle of it on the inside of the wall. Between two rooms, the middle of the wall |
| `up` | How many metres over the floor it starts. Left out, it starts on the floor |
| `size`, `arch` | Wide, high and deep in metres, as large as its model, and how much of the height is a round top. So a game knows what to cut out of the wall |
| `faces` | It looks into its room, or into the first of its two rooms |
| `door` | The door of `drafts/sides.json` that it is, when one leaves the view through it |
| `shut` | `true` on a door that nobody opens, because nothing tells what is behind it. It has one room and no `door` |

**`posts`** is who stands guard in a room: `guard` is one of the guards in `folk.json`, which has their models. The guards outside are in `made/folk.json`.

**`holes`** is where a room has no floor, such as over a staircase. `area` is its corners, in the units of the view, and `below` is the room under it, whose ceiling is open in the same place. The two views have the same frame, so a spot is at the same x and y in both.

**A staircase** is a thing of the kind `stairs` on the floor where it starts, and its model reaches up to the next floor. In Sanbi Castle its last step up is the floor of the gallery, 4 metres higher. The railing round the opening belongs to the model too, so the floor above has no line for it. The stairs of a tower wind along its round wall, so the box of their `size` reaches out of the room. Only the middle of such a thing has to be in it.

`npm run models` checks all of it: that a window is in an outside wall, that rooms that meet have a door between them, that every way out has one, that nothing stands in front of a door, and that a hole lies over the room under it, with nothing standing on it.

**From the units of a view to metres:** a second view says how large its unit is, in `metres_per_unit` of `views/sides/<id>.json`. It is worked out from `measures` in `drafts/sides.json`, where a length in metres lies between two spots of the picture. `storey` is the height of the floor, up to the next one. A view without a scale can't have furniture yet: `npm run models` says so.

## `made/street-lamps.json`, format 1

Street lamps stand in rows, so they are told by the road, and every spot is worked out from it. Each line of `roads` is one road of one town: `place` and `way` are its ids in `drafts/layouts/`, `model` is what every lamp on it looks like, and `at` is a list of `[x, y, faces]`, in the units of the layout and in degrees as in `places/`. How sure a road's lamps are is its `lamps_basis` in the layout. None stands where another road crosses, or in the water of the world map (`drafts/scenery.json`). A game whose shore runs a little differently leaves out the ones that end up in its water. A town that isn't in the file hasn't been told, so a game may choose.

## What one walks under, over and into

- **A thing in `places/`** is as solid as its `size`, turned by `faces`. Three kinds of it are different: one with an `up` of 2 metres or more is walked under, a kind with `"walk": "over"` in `kinds.json` is walked over, such as a rug, and a kind with `"walk": "up"` is walked up, such as a staircase. Of that one, only the bodies of its model count, never its `size`: each step is a body, and one stands on its top.
- **A model** says it by itself, in `solid` of `made/index.json`: a few simple bodies, in the model's own metres. Whatever isn't inside one of them is free. So an arch has two bodies, one for each pillar, and one walks through the middle.

| Key of a body | What it is |
|---|---|
| `form` | `box`, or `round` for an upright drum |
| `at` | The middle of its foot, [x, z] |
| `size` | [wide, high, deep] |
| `up` | How many metres over the ground it starts, such as a step with room under it. Left out, on the ground |
| `turn` | Degrees clockwise, seen from above. Left out, 0 |

An empty list means that nothing is in the way. The check looks at the height of a body, from 0.3 to 2 metres: a part of the model there has to be inside of `solid`.

## `houses.json`, format 1

A game that fills the streets between the named houses needs to know how a town builds. Each line of `facts` is one thing that is true about it.

| Key | What it is |
|---|---|
| `id` | Its own. It never changes once it is out |
| `place` or `kingdom` | The town, by its id in `drafts/layouts/`, or a kingdom of `kingdoms` below. With neither, it is true everywhere |
| `about`, `is` | `order` is `loose` (a bit out of line, no two rows alike) or `strict` (in line, all alike). `gap` is `none` (wall to wall). `storeys` is [the least, the most], with the ground floor counted. `storey` (the height of one, up to the next), `wide` (along the street) and `deep` are [the least, the most] in metres. Two numbers that are the same mean that every house has it. `walls`, `roofs`, `doors`, `windows`, `light` (in a house and on it) and `street-light` are a list of colours, each written `rrggbb`, and a house has one of them. `lamp` is the model that hangs on the front wall |
| `where`, `of` | Only `near` the spot `of`, or `far` from it. Without them it is true of the whole town. Where near ends isn't told, so each game goes from one to the other in its own way |
| `say` | The fact in words. It wins where `is` is too short for it |
| `basis`, `source` | As in `places/` |

**`kingdoms`** lists the towns and villages that build as one: an `id` and its `places`. A fact of a kingdom is true in each of them. A place may be in more than one, such as `sanbi` and `sanbi-villages`, and then only one of them says a thing.

**Where a layout draws the houses one by one,** as in the villages, they have these sizes too. The first two corners of a house lie along its road, so their distance is its width. `npm test` compares them.

**What comes first:** a house with something of its own, then the rule of its town, then the one of its kingdom, and last what is true everywhere. It is how they usually build, and not a rule for each house. Deovandski confirmed the widths in the two cities and the height of a storey (2026-12-30). How deep a house is, and every size in Tolerideme's villages, is `proposed`.

**`styles`** says how the named buildings at some spots of a town are built, where they have something in common. It holds for those spots and for nothing else in the town: the schools of Forway are black, and nobody has said that the houses there are.

| Key | What it is |
|---|---|
| `id` | Its own. It never changes once it is out |
| `place`, `spots` | The town, and the ids of its spots that are built so |
| `say`, `basis`, `source` | What they are, and how sure it is that they are built so |
| `facts` | One line for each thing that is true of them: `id`, `about`, `is`, `say`, `basis` and `source` |

| `about` of a style | What `is` says |
|---|---|
| `style` | `gothic` |
| `edges` | `hard`: no corner is round |
| `walls`, `corners`, `bands` | Colours, each written `rrggbb`: of the walls, of the corners from the ground to the top, and of the band at each floor |
| `shape` | `steps`: the upper part stands back from the lower one |
| `top` | `battlements`, on a flat roof |
| `storeys` | [the least, the most] |

The city view draws the same spots in the same style (`gothic` in `drafts/pixel.json`), and `npm test` compares the two.

## `creatures.json`, format 1

A creature that a game shows in 3D has a line of numbers beside its models. The first one is the Big Winga.

| Key | What it is |
|---|---|
| `id`, `name` | Its own id, and what it is called |
| `models` | What it looks like while it `stands` and while it `flies` (`does`). `model` is the creature, with nothing on its back, and `rider` is what a rider needs on it, such as a seat with its reins. Both have the same zero, so they are put down at one spot and turned alike |
| `wings` | Where a wing turns, in the model that flies: all parts whose id starts with `parts`, around the spot `at` [x, y, z]. The zero of that model is on the ground under the creature, so a game lifts the whole of it |
| `facts` | Numbers, each with an `id`, `about`, `is`, `say` (in words), `basis` and `source` |
| `looks` | What it looks like in words, each with an `id`, `say`, `basis` and `source`. Left out where the model shows it |

The Benti has `looks` and nothing else so far: no model, and no size, because nobody has said how small it is. The White Roundies have `looks` and their sizes, and no model yet. So a game asks whether `models` and `facts` have something in them.

| `about` | What `is` says |
|---|---|
| `tall`, `crest` | Metres from the ground to the top of the head, and to the top of the crest, while it stands |
| `wings` | Metres from tip to tip, spread |
| `eyes` | Metres from the ground to the eyes of its rider, while it stands |
| `speed`, `fast` | Metres a second, flying as usual and in a hurry |
| `climb`, `climb-fast` | Metres a second, up or down |
| `highest` | Metres over the ground |
| `tall-male`, `tall-female` | Metres from the tips of the tail to the top of the head, of a swimmer that its picture shows upright |

`npm run models` compares the sizes with the models, so the two never say different things. How it is steered, how its wings beat and what it does by itself belong to each game.

## `made/folk.json`, format 1

Who a game meets in the streets: the races, the guards, and for each place how many of whom. A game reads this one file. It is made from `folk.json`, which has the same facts in words with their sources, and from what the Atlas already knew: the people of [people/](../people), who are counted for `year`, and the colours of their faces.

| List | What a line has |
|---|---|
| `races` | A race that lives in towns: `id`, `name`, `tall` (the shortest and the tallest grown one, in metres) and `models` for `female` and `male`. `hair` and `eyes` are lists of [colour, how common]. Humans dress by where they grew up, so the two models here are Forway's, and the rest are in `made/roster.json`. A race without `hair` keeps the colours of its model |
| `folks` | How people look and dress in a part of the world: `skins` as [colour, how common], and `clothes` as [clothes, trim] |
| `guards` | A kind of guard: `id`, `name`, `model`, `race`, whether one `walks` `alone` or in a `group`, how `many` go together [the least, the most], what they carry (`carries`), `quiet` for those who don't speak, and `rides`: a creature of `creatures.json` that one of them flies around an embassy on. `patrol` is about the roads, below |
| `bodies` | For each of these models, its `paints` that may get another colour, its `joints`, and what it `holds` (humans only, below) |
| `places` | A town or a village by its id, with `in` for one that is part of another's layout |

**`proposed`** in a race or a guard lists which of its facts are guesses.

| Key of a place | What it is |
|---|---|
| `people`, `city_guards` | How many people `people/` has there, and how many of them are guards by trade. It is a sample of about 40,000 people, not a census |
| `races` | How many in 100 are of each race |
| `folk` | Which line of `folks` they look like |
| `guards` | Who is on duty: the `id` of a line in `guards`, how sure that is (`basis`), and `posts`. A post is a spot or a gate of the layout (`at`), what it is (`kind`: `road` and `dock` for a gate, `embassy` or `castle` for a door), where it is (`xy`, in the units of the layout) and its own `basis`. No posts means that nobody has told where they stand, so they walk the streets. An empty list means that nobody is on duty there all the time |
| `patrols` | Whose patrols come by now and then: ids of `guards`. No `patrols` means none |

**Patrols.** The cities have Forway's guards, and a kingdom's guards are sometimes seen outside their city too, in the region of the kingdom, usually a group on patrol, as Forway's do on the roads (Deovandski, 2026-12-30). `patrol` of a guard says how `many` go together, and `zones` where: ids of [world/zones.json](../world), which are also on every stretch of road in `world/paths.json`. `every` is how rare they are: on a day about one road circle in so many has a patrol. That number and how many go together are guesses. A game takes the day and the circle for its dice, so that the same day has the same patrols everywhere.

**How large to make somebody.** Every model is one grown person of its race, and `made/index.json` has its height. A game stretches the whole model evenly to any height within `tall`. The two Darfaries are at the short end of theirs, so most have to grow. A guard has the size of its model.

**How a model bends.** A joint is all parts whose id starts with `parts`, turning around the spot `at` [x, y, z] of the model. A longer start goes along with a shorter one: when `arm-west` turns, `arm-west-lower` turns with it, and then bends by itself. West is the side of a small x: that is the right hand of somebody who looks along z. The light model has the same ids. A robe doesn't bend, so the Darfaries and Gandew's guard need short steps, or their legs come through it. How somebody walks is up to the game.

**What is true and what is a guess.** How the races and the guards look comes from the illustrations by Mitsukiven and Feiourm, and what a picture doesn't show, such as most backs, is `proposed` in the shape. That Forway's guards are at every embassy, that Tolerideme's go in large packs and that Gandew's go alone is in the World Lore. That Forway's guard the cities is Deovandski's word. Where anybody stands exactly is a guess.

## `made/roster.json`, format 1

Who a game shows by name (Deovandski, 2026-12-30: a roster of humans "dressed according to the region, plus taking into account who they are"). It is made from `people.json` and from the people of [people/](../people), for `year`.

| List | What a line has |
|---|---|
| `outfits` | A model for humans: `who` wears it, and `folk` (where they grew up) or `trade`. `fat` is the same clothes on a fat body. For a game that dresses more people than the ones listed here |
| `wears` | A hat, hair, a beard, an apron (never over a uniform) or a tool: its `model` and where it goes, `on` the `head`, the `body` or in the `hand`. `hides` are the parts of the body it takes the place of, by the start of their ids |
| `named` | Everybody of the World Lore's Characters, below |
| `places` | A town: its `folk`, how many of 100 humans are `fat`, and some of its `people` |

| Key of somebody | What it is |
|---|---|
| `id` | Only in `named`: their entry in [people/profiles/](../people#the-profiles), and on husbandoutworld.com |
| `region`, `who` | Only in `places`: which person of `people/` they are. That pair never changes, so a game can remember somebody by it |
| `name` | The full name in that year |
| `sex` or `female`, `race`, `born`, `trade`, `traits`, `child` | As they are called |
| `model` | What they look like. `null` when there is none, and `note` says why. It may differ from the race: Ryo is human and Wozefaries, and looks like a Wozefaries |
| `tall`, `size` | How tall they are in metres, and how much [wider, higher] than its file the model has to be for it |
| `build` | `slim`, `usual` or `fat` |
| `colours` | One colour for each of the `paints` of that body in `made/folk.json`. The rest stays as it is |
| `bald` | Leave out the parts of the body's own hair (`hides` of any hair) |
| `wears` | What they have on, with the colours of its paints |
| `where` | Only in `named`: where one finds them, below. Nothing means that they travel, or that the lore doesn't say |
| `guess` | What the lore doesn't say about them: `sex`, `model`, `tall`, `build`, `colours` (some of them), `clothes`, `wears` or `where` |

**A line of `where`** has the town (`place`), and may have a `view` of it with a `room` or a `point` ([drafts/sides.json](../drafts/sides.json), or the layout). `hours` is the part of the day, by the clock of the Atlas: 0 is midnight, 0.25 sunrise and 0.5 noon, and [0.75, 0.25] is the night. Without hours it is wherever they are the rest of the time. `from` and `until` are a [year, month, date], with the months from 0. Each line has its own `basis`: a home is `stated`, and nearly every spot is `proposed`.

**Putting a hat on somebody.** `holds` of a body in `made/folk.json` has the spot on the `head` (`at`, and how many times as `wide`) and the one in the `hand`. The zero of the hat comes to that spot. From then on it belongs to the head, and a tool to the part `arm-east-lower`. An apron has the same zero as the body. A long tool looks better when a game keeps it upright while its owner walks. Do all of this before the body is made larger by `size`.

**Who isn't in `places`.** Only grown humans, Darfaries and Wozefaries are, up to 30 for a town. Guards have their posts in `made/folk.json`. Nobody is there with a vice or a secret, and no courtesans. Everybody else of a town is in `people/`, and a game that wants them all works out a look as in `src/models/roster.ts`.

## `people.json`, format 1

`outfits`, `wears`, `fat` and `named`, written by hand, each with a `basis` and a `source`. Its own `_about` explains the fields. `npm run models` stops when somebody with a profile isn't in `named`, when a room or a spot isn't there, or when a colour has no paint.

**How many are fat** is a guess in numbers. The World Lore only has it in words: "fairly common" in Tolerideme, and "a decent number" in Waterfall, which is close by.

## `folk.json`, format 1

`races`, `guards` and `bodies`, written by hand. Its own `_about` explains the fields, and every fact has a `basis` and a `source`. A race that nobody meets in a town (`"lives": false`) is only there. `npm run models` compares the heights with the models, the places with the layouts, the regions with the map, and the joints with the parts.

## `shapes/<model>.json`, format 1

`name`, `what` (a sentence), `status` (`draft`, or `official` once Deovandski approves it), `sizes` (how sure the sizes are, as a whole), `sources` (by a short id), `paints`, `solid` (above, under what one walks into) and `parts`. Colours are written `rrggbb`, as the eye sees them. A paint's `material` is `stone`, `wood`, `metal`, `cloth`, `glass`, `leaves`, `paper`, `feathers`, `horn`, `skin`, `hair`, `fur`, `leather`, `water` or `fire`, for a reader that has a stone or a water of its own. **`"glows": true`** is for one that gives light, such as the glass of a lamp. In the `.glb` it is the material's `emissiveFactor`, in the same colour.

Each part has an `id`, a `form`, a `paint`, a `basis` and a `source` (an id of `sources`), and may have `at` and `turn`. **`"near": true`** is for a part that nobody misses from across the street, such as the joints between stones: the light model leaves it out.

**A door that opens** has its frame, and its leaves as parts of their own: every part of a leaf starts with `leaf` (`leaf-west` and `leaf-east` where there are two). A game that opens it turns those parts around the outer edge of the leaf, and the swinging door of Sanbi Castle's kitchen turns both ways.

| `form` | What it has | Its own zero |
|---|---|---|
| `box` | `size` [wide, high, deep] | The middle of its foot |
| `ball` | `size`, one number for each axis | Its middle |
| `turned` | `profile`, corners of [away from the middle, up], and `sides`. It goes round, as on a potter's wheel. Outside is on the right as one goes along it, so the outside of a wall is written from its foot up | The middle of the circle |
| `sheet` | `outline`, `thick`, and `plane`: `front` for corners of [x, y], `side` for [z, y], `flat` for [x, z] | The zero of its corners |
| `tube` | `path`, points of [x, y, z, wide, high]. `curve` bends it smoothly through them, in that many pieces each. `closed` joins its ends | The zero of its points |

**`like`** takes parts over from another shape, so that they are described once: `{"model": "big-winga", "only": ["head-"], "move": [0, -1.2, 1.36]}` is every part of the Big Winga whose id starts with `head-`, moved by [x, y, z]. The Winga that flies has the head of the one that stands. The model file has all of its parts either way.

## What is in a `.glb`

A file made from a shape is as simple as glTF gets: one part of the shape is one node with one mesh, with positions, normals and 16-bit indices. There are no transforms, textures, animations or extensions, and nothing is compressed. Each part has its `basis` in `extras`, and each material the word from the shape. `made/index.json` says `"made": "code"`.

A file made by hand (`"made": "hand"`) may have more, such as textures and transforms. It is always one file that needs no other, with triangles only and no required extension. Both kinds have at most 20,000 triangles.

**The light model** is the same thing in the same place, so a game can change from one to the other. It is made from the shape without the `near` parts, round things have fewer sides, and a sheet with a fine edge, such as a row of feathers, has a plainer one. It may have at most 1,000 triangles. From how far away a game uses it is the game's own choice. A file made by hand with more than that needs a light one beside it, `by-hand/<model>.light.glb`.

## Seeing them

The site's [Models page](https://atlas.husbandoutworld.com/models/) shows every model to turn round, in groups, and the map's 3D models layer shows where each one is used. Both read the files here at the build, so a new model or a new line in `places/` needs nothing else.

## Adding one

1. Write `shapes/<model>.json`. A model made in a 3D program goes in `by-hand/` with the same name, and its shape may then leave `parts` empty.
2. Put it somewhere in `places/`.
3. Run `npm run models`, and look at the picture. `npm run models -- --look <file>.png <model>` shows it large, from four sides.

**What a reader does with a word or a key it doesn't know is leave it out.** New ones may come at any time. A change that an older reader would get wrong raises `format`.
