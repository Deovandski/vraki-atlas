# The people of Vraki

Who lives where from 680 to 1390 A.G., for any game in any engine: names, trades, guilds, homes, traits, vices, secrets and families. Deovandski approved the people of all four regions on 2026-12-25.

Each person is stored once, with the years that something changed. A year's list, the snapshot, is worked out from that in a few milliseconds.

| File | What it is |
|---|---|
| `regions/<region>.json` | The rules of a region: its places, how many people live in each, their races, work, guilds and habits |
| `names/<region>.json`, `names/sundeath.json` | First names that sound like that region, or like Sundeath |
| `trades.json`, `races.json`, `character.json` | What every region shares |
| `moves.json` | How many people move in a year, inside each region and from one to another, with the history behind it |
| `known.json` | People of the lore, written by hand, and every name the program may not use |
| `adventurers.json` | The adventurers among them: ranks, quests, how one disappears, and what every game keeps. A draft |
| `made/<region>.vppl.gz` | The people. Never edited by hand |

`npm run people -- sanbi` makes a region's people again. The same rules always give the same people. `npm run people -- --check` says whether the limits below hold, and CI runs it.

**Once a region is approved** (`"approved": "2026-12-25"` in its rules), its people stay as they are and the program refuses to make them again. Otherwise a borrower in somebody's saved game would turn into a stranger.

## The rules of a region

`places` in `regions/<region>.json` has a line for each place. `people` is how many are alive there at any time, and all of them add up to `alive`. `races` is out of 100. `like` is a line of `kinds`: how much more or less common a trade is there than in `trades.json`, and `trades` does the same for one place. The rest is only there when a place needs it:

| Field | What it does |
|---|---|
| `in` | A village or a part of a town that shares one point on the map, such as Big Gyut in Freeish: that town's id |
| `names` | Whose names people get here, when it isn't only the region's list |
| `has` | What lets a trade in that needs it, such as a lighthouse or a brewery |
| `leans`, `vices` | Traits and vices that are more common here |
| `newNames` | Whoever comes to live here takes a new name (Ganyrami) |
| `families` | How many of the usual guilds families start here, out of 100 |
| `again` | Out of 100 people whose partner died, how many look for somebody new (40 when it isn't said) |
| `throws` | Where a baby grows up that may not live here (Gandew's Goodbye Cliff) |
| `visitors` | Nobody is born here: grown people come for this many years (Rich Island) |

`moves.json` counts moves between points on the map. Villages that share a point move between each other as often again, on top of that.

## Changes to people who are approved

`changes.json` says what is changed in the people of an approved region, and `npm run people -- --change <region>` does it, once. Everybody keeps their number, name, family and home. Only somebody's work and vice change, and in the two Carbeylands somebody's traits:

- **Laying flat and On the street** are in the list of trades with tier 0, because they aren't trades. Most people go back to work after some years.
- **A new trade** takes over some of the people of a trade that is close to it, and their children usually follow.
- **A village with a nature of its own.** Both Carbeylands are Blood and Soil at once, so they hunt as much as they farm, and most people who grow up there are stubborn, proud, ambitious or quick-tempered.

## Limits every game keeps

- Nobody works, marries, or has a vice or a secret before they are grown, and never before 18.
- Sorefaries count as children all their lives, since the lore gives them the mind of a 5-year-old.
- A courtesan is human and at least 21. No game puts a child to work in a courtesans' house.
- A child may be taken to make a family pay, as in Sinoi the Fisherman, and nothing more happens to them.
- Nobody marries a first cousin or anyone closer.
- Known people have only what the lore says. A game may decide more for itself, but it isn't lore. The made-up people aren't lore either.
- Nobody takes a child to the street: only grown people of 21 or more, without a living partner or a child at home, lose their home.
- A baby thrown off the Goodbye Cliff has its parents in the list, but nobody around it knows them (Lore). A game treats that as a secret.

## The adventurers

`adventurers.json` holds what is true about adventurers for every game, and the [Adventurers page](https://deovandski.github.io/vraki-atlas/adventurers/) shows it. It adds nobody: an adventurer is somebody whose trade that year is one of its `ranks`.

- **`written`, `ruled` and `proposed`** mean the same as in the [fact sheets](../facts/README.md): the lore says it, Deovandski said it, or it waits for him.
- **The rank somebody has in a year** isn't in the people's file, which only says how far they get. Everybody starts as a Pearl. Count the years since they took up the work, and they have the highest rank whose `after` they have reached, but never one above their trade. `rankIn()` in `src/people/adventurers.ts` does it. The years are proposed.
- **`quests`** are the kinds of the lore, with the lowest rank that may take one, and `where` it is: in a `town`, on a `road`, in the `wild`, or `anywhere`. `local` are the ones only one embassy has.
- **`notices`** say what it costs to post a quest, before the reward.
- **`vanishing`** is how somebody who owes money disappears with a nari gel, and what gives them away. It goes for ordinary people too.
- **`famous`** are the ones every game knows. `lore` are in the lore already. `made` are some of the made people, picked by hand: `region` and `who` say which person, `badge` their name that year, and `says` what they're known for by `year`. An `event` is the line of `drafts/factions.json` it goes with. `npm test` checks that they are that person, with that rank, that year.
- **Quests, journeys, debts, deaths and disappearances are each game's own.** They are never written here, and never change the people.

## Reading the file

1. Unpack it with gzip.
2. The first four bytes are `VPPL`. The next four are the length of a JSON text, as a whole number. All numbers are little-endian.
3. Read that JSON. It holds the lists of words (`places`, `names`, `guilds`, `trades`, `traits`, `vices`, `secrets`), and `columns`: the name, width and length of each column, in the order they follow. Look columns up by name and skip the ones you don't know.
4. Read the columns. `u8` is one byte, `u16` two, and `i32` four with a sign. There is one number per person, but for the steps below.

| Column | What it holds |
|---|---|
| `born` | The year of birth, counted from `first` in the JSON |
| `years` | How many years they lived. They are alive from the year of birth, up to but not in the year of death |
| `kind` | The race times two, plus one for a woman. Races: 0 human, 1 Darfaries, 2 Wozefaries, 3 Sorefaries |
| `mother`, `father`, `other` | How many people back in the list they are. 0 means not known. `other` is the other person in a secret, and can be further on (below 0) |
| `trait1`, `trait2` | Numbers in `traits`. A trait and its opposite sit beside each other, an even number first |
| `vice`, `secret` | A number in the list plus one. 0 is none. Show them only once the person is grown (`grown` in the JSON, by race) |
| `names.count`, `.year`, `.value` | Steps: how many each person has, then the year (from `first`) and the value (plus one) of all steps in a row. A step holds until the next one |
| `guilds`, `homes`, `trades` | The same. A home past the end of `places` is another region, from `elsewhere`. So every move is in `homes`: who, from where, to where and in which year |
| `partners` | The same, but the value is how many people back they are, as for a mother |

`src/people/file.ts` is a reader in TypeScript, and [read.gd](read.gd) one for Godot.
