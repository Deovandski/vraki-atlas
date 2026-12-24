# Vraki Atlas

The map editor for the world of [#HusbandOutWorld](https://www.husbandoutworld.com). It's an internal tool: you change the world map in the browser, save a JSON file, and hand that file over to be made official.

- **Move and place things:** cities, villages, points of interest, landmarks and road circles.
- **Draw city and village layouts:** streets, canals, walls, districts and buildings, each with its first and last year.
- **Place the names that wait:** every name in the World Lore that no map shows is listed under Add.
- **Rename and reshape the zones:** all 53, with borders their neighbours share.
- **Leave notes** for Claude on a spot or on a change.

How to use it is on the site's Guide page ([src/pages/guide.astro](src/pages/guide.astro)).

## Where the map comes from

| What | Where it lives |
|---|---|
| The official map: places, landmarks, road circles, routes | [HusbandOutWorld](https://github.com/Deovandski/HusbandOutWorld), `content/world-map.json`. Copied at every build, never kept here. |
| The map's pictures | HusbandOutWorld, `Legacy/`. Shrunk for the web at every build. |
| City and village layouts (drafts) | [drafts/layouts/](drafts/layouts), one file per place. The format is in its README. |
| Names waiting for a spot | [drafts/unplaced.json](drafts/unplaced.json) |
| Factions, 680 to 1390 A.G. (approved 2026-12-24, apart from what is marked proposed) | [drafts/factions.json](drafts/factions.json). Its `_about` explains the fields. |
| The game's backers, with their bonuses and catches (approved 2026-12-24; game design, not lore) | [The-Lenders-of-Vraki](https://github.com/Deovandski/The-Lenders-of-Vraki), `data/backers.json`. Copied at every build, never kept here. |
| Zones (approved 2026-12-24) | HusbandOutWorld, `content/zones.json`. Until that file exists, [drafts/zones.json](drafts/zones.json) is used. |

## Making a saved file official

```sh
node tools/apply.ts vraki-atlas-2026-12-24.json --lore ../HusbandOutWorld          # says what would change
node tools/apply.ts vraki-atlas-2026-12-24.json --lore ../HusbandOutWorld --write  # changes it
```

When a backer changed, add `--game ../The-Lenders-of-Vraki`.

It changes only the lines it has to: places, circles and zones in the HusbandOutWorld clone, and layouts, waiting names and factions in `drafts/`, and backers in the game's clone. If the official map changed since the file was saved, it lists what clashes. Review both changes and open a pull request for each.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | The site, live, while editing |
| `npm run data` | Copies the official map from GitHub and the game's backers (`-- --lore <folder>` and `-- --game <folder>` for clones on this computer) |
| `npm run check` | Type check |
| `npm test` | Tests of the editor's model and of `tools/apply.ts` |
| `npm run build` | The site into `_site/` |
| `npm run preview` | Serves `_site/` the way GitHub Pages does |
| `npm run perf` | What each page costs a visitor, against `perf-budget.json` |
| `npm run photos:strip-gps` | Takes the location out of every picture (`-- --check` only looks) |

## Layout

```
src/pages/            index.astro (the editor), guide.astro, debug.astro, 404.astro
src/atlas/            the editor without a screen: the map and its changes, what a change does, its words, applying a file
src/scripts/atlas/    the editor on the screen: drawing, pressing and dragging, the panels
src/styles/editor.css the editor's styles
src/components/       the header's gear, Settings, and the reusable components
drafts/               what isn't official yet: layouts, waiting names, factions, zones
tools/data.ts         copies the official map and the drafts into public/data/ (not committed)
tools/apply.ts        puts a saved file into the official map and the drafts
```

Made from [Deovandski-repo-template](https://github.com/Deovandski/Deovandski-repo-template); why it uses Astro and TypeScript is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Putting it online

**Settings › Pages › Source = GitHub Actions**, then run the Website workflow. It builds after every merge and once a day, so the site follows the official map. The pages ask search engines not to list them, but anyone with the address can open them.

## Disclosure and license

Built with Claude (Anthropic) on Deovandski's map; see [AI-DISCLOSURE.md](AI-DISCLOSURE.md). The code is [MIT](LICENSE). The map, its pictures and the series are not.
