# What moves

Flingas over the map, Wingas with mail between the embassies, traders on the roads, and the people in the towns (Deovandski, 2026-12-26: "introducing more dynamic elements to the map to make the world feel alive"). It is all a draft until Deovandski approves it.

- [life.json](life.json): the rules in words, what each is based on (`written`, `ruled` or `proposed`), and the numbers the code reads.
- [pixel/](pixel): the sprites, drawn by code (`src/atlas/pixel/creatures.ts`). Never edited by hand: `npm run life` writes them, and CI runs `npm run life -- --check`.
- `by-hand/<type>/`: sprites made by hand. There are none yet.

## Who is where comes from the date

Nothing is saved and nothing is left to chance. Where everybody is on the world map is worked out from the Vraki day, so the same day shows the same thing wherever it is opened. [src/atlas/clock.ts](../src/atlas/clock.ts) turns a date into a day: one number that only goes up, with the time behind the point (0.5 is noon). [src/atlas/life.ts](../src/atlas/life.ts) does the rest, with no screen code:

1. **A trip.** For each way (`trader <road's place in the list> <from> <to>`, `winga <from> <to>`) and each day, `dice("<way> <day>")` is rolled three times: whether one leaves (below the chance in life.json), when it leaves, and what it carries.
2. **How far it is.** A trader takes as many days as the road has circles. A Winga takes the days of the Winga mail rule ([src/atlas/winga.ts](../src/atlas/winga.ts)), along the way that rule gives, a little to the right of it, and leaves at Sunnulow.
   - **Nights.** A trader leaves at sunrise, walks by day, and is at the next road circle by sunset: by a campfire, asleep in a bunk, or under the roof of a Sunpathing Tower or an inn. Letters don't stop: they fly day and night at one pace, and at every rest stop and embassy on the way a fresh Winga takes them (`swap` is how long that takes, in days). The one that brought them stays there to rest (`stays`). A storm on the way costs them a day: the Winga waits at the last stop before it, or leaves a day later (`held` in [src/atlas/winga.ts](../src/atlas/winga.ts)). They land on the day that the mail rule says. Sunrise and sunset are those of the spot ([daylight/](../daylight/README.md)).
   - **Where the circle isn't the spot.** A Sunpathing Tower, an inn or a lighthouse stands beside its road circle. The way goes right to it: a Winga's to every rest stop (`line` in [src/atlas/winga.ts](../src/atlas/winga.ts)), a wagon's to the towers and inns. The circles are still what the days are counted by. A boat follows `line` in `world/paths.json`, which stays on the water ([world/README.md](../world/README.md)).
3. **A Flinga** has a list of spots without an end, one for every 14 days, from `dice("flinga <which> <spot>")`, and flies through them in one curve.

`dice` is in [src/atlas/pixel/canvas.ts](../src/atlas/pixel/canvas.ts), and [tools/test-life.ts](../tools/test-life.ts) has numbers a port can check itself with. A game that follows this shows the same Winga over the same forest on the same day. It is only for looks: a quest, a fare or a letter in a game goes by that game's own rules.

The people in a town ([src/atlas/strolls.ts](../src/atlas/strolls.ts)) follow the map's clock too (Deovandski, 2026-12-26: "synch up all elements on screen like winga, flinga, merchants to the time"). By day the streets are full, most people go home at dusk, and the Wingas of an embassy leave at Sunnulow. Who walks where isn't worked out from the date, so two maps of the same day can show other people. They keep to the ground that `walk` in the city view says ([views/README.md](../views/README.md)), and mean nothing more.

**For whoever walks through a town,** `town` has two more numbers, for the day: `person_every` and `wagon_every`, the metres of street for each person, and of wide street for each covered wagon (Deovandski, 2026-12-31: "It's right as it is"). `busier` lists the towns where some streets have more: the `place`, its `ways` by their ids in [drafts/layouts/](../drafts/layouts), and how many `times` as much. So far that is Forway, whose main roads are busier (Deovandski, 2026-12-31). Which streets those are, and the number, are proposed.

## Sprites made by hand

A sheet holds the frames of one animation beside each other, facing right, with nothing behind them. To replace one, put `life/by-hand/<type>/<id>.png` here. It has the same frames as the drawn sheet in `pixel/`, at the same size or a whole number of times larger. `<type>` is a type of the Detailed View (`pixel`, or one in `drafts/pictures/types.json`), and the sheet shows while that type is chosen. A type with no sheet of its own shows the drawn one.

| Sheet | Where it shows |
|---|---|
| `flinga`, `winga`, `wagon`, `boat` | The world map, close by |
| `flinga-small`, `winga-small`, `wagon-small`, `boat-small` | The world map a step farther away. All but the Flinga are in the towns too |
| `guard-small`, `guard` | The guard on a Big Winga over each embassy. The large one isn't shown yet |
| `people` | The streets: six people, two steps each |

Farther away than that, everybody is a black dot.
