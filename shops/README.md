# Shops and markets

The types of shop in Vraki, for every game in any engine: what each one sells, who works there, which towns have one, and what it looks like. Deovandski asked for it on 2026-12-30: "have physical locations for the different type of markets. And you can actually pull the different type of markets from [Sinoi] the game alongside common medieval ones like blacksmith. The idea is so that we establish all those points on the actual map."

[shops.json](shops.json) is the one list. **Where each shop stands is in the layout of its town** (`drafts/layouts/<town>.json`, under `places`), as a spot whose `kind` is the type's `id`. So it comes out in [views/](../views), where the games already read the places of a town. The Atlas shows them on the world map with the layer **Shops and markets**.

| Key | What it says |
|---|---|
| `id` | The type. A spot of this `kind` is such a shop. It never changes |
| `name`, `sells` | Its name, and what it sells |
| `near` | What it stands close to: `market`, `water`, `road` (a way out of town), `inn`, `homes`, `middle` or `edge` |
| `towns` | The towns that have one |
| `people` | Only on a trade that goes by its people: a town has the shop when at least that many of its people have one of the trades in `makers`, in 1039 A.G. The program works out `towns` then, so don't edit those by hand |
| `makers` | Trades of `people/trades.json`, for a game that wants somebody behind the counter |
| `already` | A named place that is this shop already, by town. That town gets no second one |
| `at_market` | The towns with no room for one. There it sells on the market square, so the market's spot is its spot |
| `front` | What it looks like (below). A market has none: it is an open square with stalls |
| `basis`, `source` | Whose word the line is: `written`, `ruled` or `proposed`, as in the [fact sheets](../facts/README.md) |

## What a shop looks like

`front` is the same in every town, so that a player knows a blacksmith again anywhere. A game that only knows houses can use it as well: a house with these colours over the door is no plain house any more.

- `awning`: the two colours of the stripes over the door.
- `board`: the colour of the small sign beside the door.
- `sign`: the picture on that sign, five rows of five dots. A dot `.` is empty, and each letter is a colour of `ink`.
- `chimney`: it smokes.

Colours are written `rrggbb`.

## For a game

- **Go by `kind`, and skip one you don't know.** More types may come.
- **What a shop sells for and what it does belong to each game.** Usual prices are in [trade/](../trade). When it is open is the same in every game (below).
- A town with several shops may open them all from its market, as Sinoi the Fisherman does. `market` is the spot for that.
- `format` goes up only when an older reader would misread the file.

## When they are open

[hours.json](hours.json) is one set of hours for every game, decided by Deovandski on 2026-12-31. `src/shops/hours.ts` reads it (`isOpen`).

| What | Open | On Forrday |
|---|---|---|
| Market stalls and shops | Sunnalow to Monnalow (6:00 to 18:00) | Closed |
| Bakeries | Monnuhigh to Monnalow (4:30 to 18:00) | Closed |
| Taverns and restaurants | Sunnihigh to the end of Monnihigh (10:30 to midnight) | Open |
| Inns | Always | Open |

- `hours` has a line for each of these. `types` are ids of `shops.json`, and `also` are places it has no type for. A type that no line names goes by the one with `rest`, so a new type needs nothing here unless it is open at other hours.
- `open` and `shut` are half timehunks, by the start of each. `from` and `to` are the same as hours.
- `weekend` says whether it is open on Forrday.
- `towns` has the towns that do it differently. Tolerideme is `punctual`, exact to the timehunk, and works on Forrday as on any other day. Sanbi is not as punctual. How late a shop opens there is each game's own.
- Embassies are closed on Forrday everywhere, by the World Lore (`embassies` in [world/calendar.json](../world/calendar.json)).

## What is decided

Deovandski named the markets of Sinoi the Fisherman and the blacksmith, and decided the hours. The other medieval trades, the rule of four people, the looks and where every shop stands are proposals.

## After an edit

`npm run shops` says what is missing or wrong. `npm run shops -- --write` works out the towns of the trades again and gives every shop without a spot one. It never moves a spot that is there. Then run `npm run views`, look at the towns that changed, and commit it all.

**A shop stands on a street among the houses of its own town,** never in the water or alone in a field, as Deovandski asked on 2026-12-30. `npm run shops -- --look` measures every spot that the program chose and lists the ones that could be better, from level 1 (fewer houses around it) to level 4 (against the water, or by itself). `npm run shops -- --move` finds those a better one. After either, a list of towns can follow. How it is measured is in `src/shops/stands.ts`.
