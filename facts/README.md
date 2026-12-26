# Fact sheets

What is true about a place that changes, for any game in any engine. Bahyum Castle is the first, and the Nari Caverns the second.

A fact sheet says what the place is, what its limits are, and what each game may decide. It doesn't make the place: a game builds its own version, in its own engine, and the check says whether it's still the same place.

| File | What it is |
|---|---|
| `<place>.json` | The fact sheet |
| `facts.schema.json` | Its shape, as a JSON Schema |
| `made.schema.json` | The shape of the file a game writes for the check |
| `examples/<place>/good.json` | A made place that keeps every limit |
| `examples/<place>/broken-<limit>.json` | One that breaks that limit, and only that one |

`npm run facts` writes the examples again. Never edit them by hand.

## Using one in a game

1. Copy `<place>.json`. It has only lists, whole numbers and text, so any JSON reader takes it. For ready-made types in C#, C++, TypeScript and more, give `facts.schema.json` to [quicktype](https://quicktype.io): `npx quicktype -s schema facts.schema.json -o Facts.cs`.
2. Build the place your own way: any shape, any size, your own random numbers. Two games don't have to match.
3. Write what you made in the shape of `made.schema.json`, for some 20 days of each state.
4. `npm run facts -- --made <file>` says which limits it breaks. The Facts page of the website does the same.

If the engine has its own version of the check, `examples/` tests it: `good.json` must pass, and each broken file must be caught.

## The fact sheet

| Field | What it holds |
|---|---|
| `format` | The shape of the file, 1. It goes up only when an older reader would misread it. A new field or list may come without that, so skip what you don't know. |
| `revision` | Goes up by one each time Deovandski changes the facts |
| `place`, `name` | The place's id on the map, and its name |
| `status` | `draft` or `official` |
| `step` | What one step of a way is: a `room` for a castle, a `day` or an `hour` for a cavern |
| `facts` | What is true. `layer` is `public`, or `bts` for a Behind The Scenes fact, which is a spoiler |
| `changes` | What doesn't stay the same, and how often: `every` 1, `unit` "day" |
| `states` | The moods or conditions, from the mildest (`level` 1) up. Empty when the place has none |
| `groups` | Kinds that belong together, such as the castle's wings. The group `way` is always there: ways in, passages, stairs |
| `rooms` | The kinds of rooms (or caves, or tunnels), each in a group |
| `beings` | Who lives there. `hostile` is 1 for an enemy |
| `fixed` | Spots that are always there. `room` is its kind; `way_in` is 1 when people come in there; `at` is its point on the world map, or empty |
| `effects` | What the place does outside itself: a `zone`, and a `level` from 1, the weakest |
| `limits` | What every version keeps |
| `free` | What each game decides. Never checked |

- **An id never changes,** even when the name does. Games keep ids, and show names.
- **`basis` says whose word it is:** `written` is in the lore, with its `source`. `ruled` is Deovandski's word, with the day. `proposed` waits for him.
- **`because`** is the id of the fact a change, an effect or a limit comes from.
- **`at` and `zone` use the official map's ids** (HusbandOutWorld, `content/world-map.json` and `content/zones.json`): `places/forway`, `unnamed/unnamed-16`, `circles/12`, and a zone by its id alone. A new point goes on the official map first.
- **Who may go to which floor of an embassy** isn't here. It's on the floors of the inside views, and a fact sheet names a floor by its id.

## The limits

`always` means a version that breaks it isn't this place. `usually` means a game may differ, if its file says why under `reasons`.

| `test` | What it checks | `about`, `number`, `within` |
|---|---|---|
| `known-rooms` | Each room is a kind on the list, in its group, or the game's own kind inside one of the groups | |
| `known-beings` | Everyone is on the list, or marked `own` | |
| `all-reached` | Each room can be reached from a way in | |
| `changes` | The rooms or their ways differ after the time in `changes` | the change |
| `rises-with-state` | On average, each state has more enemies than the one before | |
| `at-most-beings` | Never more of this being at once | the being, how many |
| `at-most-rooms` | Never more of this kind of room at once | the kind, how many |
| `at-least-group` | At least this many rooms of a group | the group, how many |
| `groups-joined` | On each floor, the rooms of a group are joined, straight or through another group and the ways | the group they may be joined through |
| `has-fixed` | Each fixed spot is there once, as its own kind, and is a way in exactly when it should be | |
| `average-way` | From each way in, the shortest way to a fixed spot, on average | the spot, how many steps, how far off it may be |

**Some limits need many versions.** `average-way` and `rises-with-state` compare averages, so they need 20 days (of each state). `changes` needs two days, as far apart as the change says. With fewer, the check says "not enough to tell" instead of passing or failing.

## The file a game writes

`days` holds one version of the place for each day: its `state`, its `starts` (the rooms where people come in), its `rooms`, the `ways` between them with their length in `steps`, and who `lives` there. It has no positions, so any shape fits: tiles, 3D halls, a side view, or a tree of tunnels. A room that is a fixed spot carries its id in `fixed`; the others leave it empty.

## Changing the facts

- **On the website,** the Facts page edits one place at a time and saves a file (`/facts/#nari-caverns` opens the caverns). When Deovandski hands that file over, `npm run facts -- --apply <file>` says what it would change. With `--write --date <the day>` it changes it, marks those rows as his ruling and writes the examples again.
- **A new place** is a new `<place>.json` here, and the Facts page lists it by itself. A sheet with an `average-way` limit gets caverns as its example (`src/facts/caverns.ts`), any other gets floors of rooms (`src/facts/example.ts`).
- **A new test** is a line in `src/facts/check.ts`, in the schema's list, in `src/facts/broken.ts` and in the table above.
