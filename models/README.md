# 3D models

What the things of Vraki look like and where they stand, for a game that is walked through. **What is true lives here:** a game that finds something missing asks for it here, and doesn't keep a fact of its own.

Everything is plain data. A game copies the files and runs nothing of the Atlas.

| File | What it is | Written by |
|---|---|---|
| `shapes/<model>.json` | What a thing looks like, in words and numbers: its parts, their sizes in metres, their colours, and where each fact comes from | Hand |
| `places/<view>.json` | What stands where in one town or on one floor | Hand |
| `houses.json` | How the houses of a town stand, and how tall they are | Hand |
| `kinds.json` | The words for what a thing is, such as `bed`. The kinds of shops, and what each looks like, are in [shops/](../shops) | Hand |
| `by-hand/<model>.glb` | A model somebody made in a 3D program. It comes before what is made from the shape | Hand |
| `made/<model>.glb` | The model to use, whichever way it was made | `npm run models` |
| `made/index.json` | Every model, with its size and its number of triangles | `npm run models` |
| `made/<model>.png` | A picture of it beside somebody of 1.7 metres, with a line on the ground at every metre | `npm run models` |

**A game takes `made/`, `places/`, `houses.json` and `kinds.json`.** `shapes/` is for one that builds its own, or wants the source of a part. Never edit `made/` by hand.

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
| `basis`, `source` | `drawn` (in a picture or a plan), `stated` (in the lore, or by Deovandski) or `proposed`, and where that is |

**`told` lists the rooms that are finished.** In a room that isn't there, a reader may still add furniture of its own. In a room that is, whatever the file doesn't have isn't there.

**From the units of a view to metres:** a second view says how large its unit is, in `metres_per_unit` of `views/sides/<id>.json`. It is worked out from `measures` in `drafts/sides.json`, where a length in metres lies between two spots of the picture. `storey` is the height of the floor, up to the next one. A view without a scale can't have furniture yet: `npm run models` says so.

## `houses.json`, format 1

A game that fills the streets between the named houses needs to know how a town builds. Each line of `facts` is one thing that is true about it.

| Key | What it is |
|---|---|
| `id` | Its own. It never changes once it is out |
| `place` | The town, by its id in `drafts/layouts/` |
| `about`, `is` | `order` is `loose` (a bit out of line, no two rows alike) or `strict` (in line, all alike). `gap` is `none` (wall to wall). `storeys` is [the least, the most], with the ground floor counted |
| `where`, `of` | Only `near` the spot `of`, or `far` from it. Without them it is true of the whole town. Where near ends isn't told, so each game goes from one to the other in its own way |
| `say` | The fact in words. It wins where `is` is too short for it |
| `basis`, `source` | As in `places/` |

It is how a town usually builds, and not a rule for each house. A house with something of its own comes first. How high a storey of a house is in metres isn't told either.

## `shapes/<model>.json`, format 1

`name`, `what` (a sentence), `status` (`draft`, or `official` once Deovandski approves it), `sizes` (how sure the sizes are, as a whole), `sources` (by a short id), `paints` and `parts`. Colours are written `rrggbb`, as the eye sees them. A paint's `material` is `stone`, `wood`, `metal`, `cloth`, `glass`, `leaves`, `paper`, `water` or `fire`, for a reader that has a stone or a water of its own.

Each part has an `id`, a `form`, a `paint`, a `basis` and a `source` (an id of `sources`), and may have `at` and `turn`.

| `form` | What it has | Its own zero |
|---|---|---|
| `box` | `size` [wide, high, deep] | The middle of its foot |
| `ball` | `size`, one number for each axis | Its middle |
| `turned` | `profile`, corners of [away from the middle, up], and `sides`. It goes round, as on a potter's wheel. Outside is on the right as one goes along it, so the outside of a wall is written from its foot up | The middle of the circle |
| `sheet` | `outline`, `thick`, and `plane`: `front` for corners of [x, y], `side` for [z, y], `flat` for [x, z] | The zero of its corners |
| `tube` | `path`, points of [x, y, z, wide, high]. `curve` bends it smoothly through them, in that many pieces each. `closed` joins its ends | The zero of its points |

## What is in a `.glb`

A file made from a shape is as simple as glTF gets: one part of the shape is one node with one mesh, with positions, normals and 16-bit indices. There are no transforms, textures, animations or extensions, and nothing is compressed. Each part has its `basis` in `extras`, and each material the word from the shape. `made/index.json` says `"made": "code"`.

A file made by hand (`"made": "hand"`) may have more, such as textures and transforms. It is always one file that needs no other, with triangles only and no required extension. Both kinds have at most 20,000 triangles.

## Adding one

1. Write `shapes/<model>.json`. A model made in a 3D program goes in `by-hand/` with the same name, and its shape may then leave `parts` empty.
2. Put it somewhere in `places/`.
3. Run `npm run models`, and look at the picture. `npm run models -- --look <file>.png <model>` shows it large, from four sides.

**What a reader does with a word or a key it doesn't know is leave it out.** New ones may come at any time. A change that an older reader would get wrong raises `format`.
