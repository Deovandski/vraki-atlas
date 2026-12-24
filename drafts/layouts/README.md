# City and village layouts, format 1

Drafts by Claude from Deovandski's sketches, map and World Lore (2026-12-24). Nothing here is official until Deovandski approves it.

- `<id>.json`: one place. The ids are the ones in HusbandOutWorld `content/world-map.json` (23 cities, 49 villages, 54 markers with no name yet).
- `../unplaced.json`: names the World Lore has and no map does: `{id, name, in, kind, why}`.

## Keys of a place
`format`, `id`, `name` (null when it has none yet), `kind` (city, village, unnamed), `status`, `frame`, `ground`, `ways`, `walls`, `districts`, `buildings`, `places`, `exits`, `people`, `notes`.

**frame**: what the coordinates are.
- `space`: `world` (pixels of the 4000 x 2000 world map), `picture` (pixels of `frame.picture.path`; only Sanbi) or `local` (metres from the centre, x east and y south; `frame.at` is the centre on the world map; every village).
- `view`: `top`, or `front` for Gandew, drawn as a mountainside.
- `bounds`: `[x0, y0, x1, y1]`. `metres_per_unit` is a proposal (`scale_basis`), null when there is nothing to work it out from.

**ground, ways, walls, districts, buildings**: `id`, `kind`, `name`, `points` `[[x, y], …]`, `closed` (true for an area), `from`, `to`, `basis`, `source`, and sometimes `width` (metres, villages only), `leads` (ids of the places a road goes to) or `direction`.

**places, exits**: the same, with `at` `[x, y]` instead of `points`. `ref` is the landmark's id in `content/world-map.json`, where its name stays. An exit has `leads`, and `km` when the road is some way off.

**places** beyond the landmarks: `market`, `restaurant`, `workshop`, `dock`, `pier`, `camp`, `home`, `lender`, `embassy`, `tailor`, `scientist`, `trader`, `food-stall` and `lighthouse` are the spots a game opens. The ones Claude placed say `proposed`: drag them where they belong. `../../views/` is drawn from all of this (`npm run views`).

**people**: `{year, count, basis, source}`.

- `from`, `to`: years A.G. null means unknown, or still standing.
- `basis`: `drawn` (in one of the author's pictures or the map file), `stated` (in the World Lore or a ruling) or `proposed` (Claude's idea).
