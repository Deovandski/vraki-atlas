# City views

Written by `npm run views` from `drafts/`. **Never edit this folder by hand:** change the layout, [drafts/pixel.json](../drafts/pixel.json) or [drafts/pictures/](../drafts/pictures/README.md), then run it again.

[HusbandOutWorld](https://github.com/Deovandski/HusbandOutWorld) copies this folder and the layouts, and the games take both from there.

- `types.json`: the background types (pixel art, oil painting, …), the default one, and how each is scaled.
- `<type>/<id>.png` or `.webp`: the picture of a place in that type. `<id>` is the place's id in HusbandOutWorld's `content/world-map.json`.
- `<id>.json`: where things are, the same for every type.

## `<id>.json`, format 1

| Key | What it is |
|---|---|
| `status` | `draft`, or `official` once Deovandski approves the layout |
| `size` | The view's units, `[640, 400]`. Every position below is in them, x to the right and y down |
| `frame` | From the layout to the view: `(point - from) x scale`. `space` is the layout's own (`drafts/layouts/README.md`) |
| `pictures` | By type: `file`, `size` in the picture's own pixels, and `made`, `code` or `hand`. A larger picture covers the same 640 x 400 |
| `points` | The layout's places: `id` (stable), `ref` (the landmark's id in `world-map.json`, where its name is), `kind`, `name`, `basis`, `at` (the middle of its foot) and `tall` (how high it is drawn, so a mark can stand on top) |
| `exits` | The ways out, on the picture's border: `id`, `kind`, `leads` (ids of the places it goes to), `at` |
| `lamps` | Where light comes from at night |
| `walk` | What the ground is, for finding a way through the streets: 100 rows of 160 cells, 4 units each. `12s3f` is 12 cells of street and 3 of town ground. `s` street, `f` town ground, `o` open country, `p` pier or bridge, `w` water, `x` blocked |

The pictures are seen from above at a slant, with fronts showing. They are not isometric. A game that draws its own towns uses the layouts instead.
