# Danger and encounters

How dangerous every road, zone and city of Vraki is in any year, and what a traveller meets there, for every game in any engine. Deovandski asked for it on 2026-12-26: "set it at the atlas level and have that game just inherit it. And some of that information is static and we should pin it to the timeline as well. Hash bands, nature is basically constant since A.G of 0. Bandit threat level does change over time."

It started as the road events of Sinoi the Fisherman, and in 1039 A.G. it gives the same chances as that game. Both files are drafts, shown in the Danger panel beside the map. **What an event says, its choices and its dice belong to each game.**

## Danger levels: danger.json

| List | What it holds |
|---|---|
| `types` | Bandits, nature and Hash. `changes` says whether a level changes with the years, and `since` is the first year it is known to hold |
| `brings` | The bandit level a faction brings to the ground it is on |
| `set` | Bandit levels Deovandski set by hand. `id` is a zone, or `place:<city id>`. `years` are `[first year, level]` steps. Level 0 goes back to the level that is worked out |

- **Nature and Hash** are the official map's (`world/zones.json` and `"danger"` in `world/world-map.json`), the same in every year. They are never copied here.
- **Bandits in 1039 A.G.** are the official map's too. In any other year a level is worked out:
  1. A faction is on a piece of ground from `drafts/factions.json`, in the years it holds it.
  2. The ground is as bad as the worst faction on it (`brings`). With none of them there, it is Low.
  3. The official level of 1039 goes up or down by as much as that changed since 1039.
  4. A level in `set` wins from its year on.
- **A road circle** goes up and down with its zone. In 1039 it has the level the official map gives it.
- What is worked out is a proposal, until Deovandski sets a level or says it is right.

## Encounters: encounters.json

| List | What it holds |
|---|---|
| `chances` | The chance on one road circle, which is a day on the road: an encounter, a sign, word of a legend, a find |
| `seasons` | How much likelier an encounter is in a season (`rate`), and which kinds are likelier in it |
| `types` | What a danger level does: to the chance of an encounter (`chance`), and to how often its own kind is picked (`weight`), one number for each level |
| `ground` | The numbers for ground: where a faction only reaches in, where the lore has an animal only "also", how near is "near" |
| `kinds` | The kinds of event, and the danger that makes each likelier |
| `events` | What can happen, and where |
| `finds` | What can be found by the road |
| `limits` | What every game keeps |
| `free` | What each game decides |

An event happens on a circle only when all of this is true:

- `tables`: the circle's zone is on one of these encounter tables. Without it, any table that isn't in `off`.
- `faction`: that faction is there in that year. Where the official map has it on ground that `drafts/factions.json` doesn't, it is there while it still has at least half of its ground of 1039.
- `lore`: the animal or plant lives on the circle's land, by `world/habitats.json`.
- The other keys (near a town, on a road, a danger level) are read in `weightOf()`.

**The chance of one event** is the chance of an encounter there, times its weight, divided by the weights of everything that can happen there.

- **The chance of an encounter** is `chances` › `encounter`, times the season's `rate`, times the average of the three danger levels' `chance`.
- **The weight** is the event's `weight` (1 when it isn't written), times the season for its kind, times the danger for its kind, times 0.35 where the faction only reaches in. An event marked `good` is no danger, so the danger never changes it.

**Somebody rare** has a `one_in`: a traveller's first meeting comes on about 1 trip in that many along the event's `road`, over the year. The `weight` is set to give that. Each meeting makes the next one rarer: 1 trip in 10, then 1 in 20, then 1 in 30. So divide the chance on a circle by the meetings so far plus one (`again()`), and when it doesn't happen, nothing else takes its place. Each game counts its own meetings. `npm run danger` prints how many trips it really takes.

`src/danger/encounters.ts` is the exact version, and `npm run danger -- --odds 1039` prints every circle's chances, for a game to compare its own with.

## Whose word it is

`basis` is `written` (in the lore or the campaign, with its source), `ruled` (Deovandski's word, with the day) or `proposed` (it waits for Deovandski), as in the [fact sheets](../facts/README.md). A `weight` that isn't 1 is proposed, whatever the line's basis, unless the line has a `one_in`.

## For a game

- Copy `danger/encounters.json` from this repository.
- Copy `danger-years.json` from the website (https://atlas.husbandoutworld.com/data/danger-years.json). It has every zone's, city's and road circle's levels, with the bandits' year by year. It is made at every build, and never edited.
- **An id never changes:** a saved game may know it.
- `format` goes up only when an older reader would misread the file. Skip a key or a list you don't know.

## After an edit

Run `npm run data`, `npm run danger` (it checks both files against the official map) and `npm test`. A bandit level Deovandski sets in the editor arrives in the saved file, and `tools/apply.ts` writes it into `set`. When it changes 1039, `world/` has to change too, and the tool says so.
