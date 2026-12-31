# Sounds

The sound library of Vraki, and what each place in it sounds like, for every game and website of the project. Deovandski asked for it on 2026-12-31: "sounds of footsteps, wingas flying about (parrots, Brazilian Amazon birds chirps like Bentivi, etc) Trots of éguas, water, etc.", and "bring over the fx it generates to atlas too so other places uses it", about Sinoi the Fisherman.

| File | What it says |
|---|---|
| [sounds.json](sounds.json) | The library: every sound, with its source, its author and its licence |
| [files/](files) | The sounds themselves, in a folder for each source |
| [voices.json](voices.json) | Who is heard: each creature's calls, the real animal they are like, and when and how far they are heard |
| [ground.json](ground.json) | What is under somebody's feet, and the gaits of an egua |
| [water.json](water.json) | Where water is heard, and what kind |
| [made/heard.json](made/heard.json) | All of it put together for each kingdom, zone, town and road. Never edited by hand: `npm run sounds` makes it |

On the web they are at `https://atlas.husbandoutworld.com/data/sounds/`, under the same names.

`basis` is `written` (the World Lore or a published volume says it), `ruled` (Deovandski said it) or `proposed` (Claude's idea, which waits for Deovandski), and `source` says where. On a line that isn't proposed, `guessed` lists the parts of it that are.

## The library

One line for each sound, A to Z.

| Key | What it says |
|---|---|
| `id` | The sound. It never changes, and neither does `file` |
| `name`, `what` | Its name, and what one hears |
| `kind` | One of `kinds` |
| `file`, `seconds` | Where it is, from this folder, and how long it lasts |
| `loop` | It can go round and round without a seam |
| `plays` | What in Vraki it was made for: `voices/<voice>/<call>`, `ground/<material>` or `water/<kind>` |
| `source`, `author`, `licence` | Where it came from (`sources`), whose it is, and what one may do with it (`licences`) |
| `sha256` | The fingerprint of the file |

**Whoever plays a sound keeps to its licence.** Sinoi's sounds are CC BY-NC-SA 4.0, © Deovandski Skibinski Junior.

### Adding a sound

1. Its licence has to be free for everything (`for_all`: CC0 or CC BY), unless a project of Deovandski's own made the sound (`own` on its source). Deovandski ruled that on 2026-12-31, and the check refuses anything else. Never add a sound whose author or licence isn't known.
2. Put it in `files/<source>/` as Ogg Vorbis, or as WAV when that is what its project makes, so that no copy is made of a copy. A new source is a line in `sources`, with a link to where the sound was found or to the program that made it.
3. `npm run sounds -- --measure` prints its length and its `sha256` for the new line.
4. `npm run sounds` says what is missing.

Music isn't kept here. It is Deovandski's, and each game has its own.

## Who is heard

`voices` in [voices.json](voices.json) are creatures of [world/habitats.json](../world/habitats.json), by their `name`. Where they live is written there and nowhere else. `others` are the few with no entry there, so they name their areas themselves. The Benti is one of them until Deovandski says where it lives, and keeps its id when it moves to `voices`. A voice's id is its name in small letters with dashes (`white-roundies`).

| Key | What it says |
|---|---|
| `in_towns` | It is heard inside a town as well |
| `seasons` | On a voice or a call: the seasons in which it is heard. All year without it |
| `also_in` | The only seasons in which it is at the places it only visits |
| `id`, `says` | The call, and what it sounds like |
| `like` | The real animal to listen to |
| `when` | What brings it about: `startled`, `close` (somebody comes near), `attacked` or `birth-or-death`. A call without it comes by itself |
| `hours` | `dawn`, `day`, `dusk` and `night` |
| `often`, `metres` | `often`, `sometimes` or `rarely`, and from about how far away it is heard |
| `every_minutes` | It comes back after this many minutes |
| `only` | It is heard only in the `forests`, or only at the `embassies` |

`silent` make no sound. About the `untold`, nobody has said anything yet. A fish that isn't listed makes no sound.

## The ground

What a road in a town is made of is looked up in this order:

1. the `surface` of the way itself, in its [layout](../drafts/layouts/README.md);
2. `ways`, for a kind of way that is the same in every town, such as a dock;
3. `towns`, for a town of its own kind;
4. `streets`, for a city or a village.

Outside the towns a main road is `roads_main` all the way: those are the roads between the kingdoms and Forway, `main_roads` in [world/travel.json](../world/travel.json), and they are paved. Any other road is `roads`, unless its zone is in `roads_in`. Beside the road it is `lands`, by the id of the zone, or else by its kind. `wet` is what rain turns a material into.

A hoof falls `km_h / 3.6 / stride_m x beats` times a second.

## What each place sounds like

[made/heard.json](made/heard.json) has the `kingdoms` (the economic regions), the 53 `zones`, the `towns` (the villages without a name too) and the `paths` over land of [world/paths.json](../world/paths.json).

| Key | What it says |
|---|---|
| `dawn`, `day`, `dusk`, `night` | The calls one hears, as `<voice>/<call>` |
| `less` | The voices that are there, but fewer of them |
| `seasons` | The calls that aren't heard all year in this place, with their seasons |
| `water` | The kinds of water one hears there |
| `ground` | What the land, the streets or the road is made of. A road through several zones can have several |
| `zone` | The land around a town |

A city hears only the voices that are `in_towns`, and the ones that live in that city. A village also hears what carries 150 metres or more from the land around it. Where a layout has no water, but a twentieth or more of the town's picture is water, one hears the nearest water of the map. These rules are proposed.

`npm run sounds -- --of sanbi` says it in words.

## For a game

- **Go by the ids, and skip one you don't know.** More voices, calls, materials and sounds may come.
- **A call without a sound in the library is still a fact.** Look for the animal in `like`, or make the sound, and then it can come here for the others.
- How loud a sound is, how it fades with distance and what is on at the same time belong to each game.
- `format` goes up only when an older reader would misread a file.
